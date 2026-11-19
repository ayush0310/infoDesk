import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { prisma } from '../db.js';
import { invalidateHospitalCache } from '../services/hospital.js';
import { PLACES, ROUTES } from './data/ground-floor.js';
import { ROOMS } from './data/rooms.js';
import { seedHospital } from './seed.js';

const SLUG = 'sadar-ramgarh';

describe('seed + config (integration)', () => {
  beforeAll(async () => {
    const result = await seedHospital(prisma, {
      reset: true,
      sampleDoctors: true,
      now: new Date('2026-11-16T05:00:00Z'), // Monday 10:30 IST
    });
    expect(result).toBe('created');
    invalidateHospitalCache();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('creates the hospital with all rooms and the default journey', async () => {
    const h = await prisma.hospital.findUniqueOrThrow({ where: { slug: SLUG } });
    const where = { hospitalId: h.id };
    expect(await prisma.floor.count({ where })).toBe(2);
    expect(await prisma.location.count({ where })).toBe(ROOMS.length + PLACES.length);
    expect(await prisma.location.count({ where: { ...where, isPublic: false } })).toBe(
      ROOMS.filter((r) => !r.isPublic).length,
    );
    expect(await prisma.route.count({ where })).toBe(ROUTES.length);
    expect(await prisma.doctor.count({ where })).toBe(9);
    expect(await prisma.doctorLeave.count({ where })).toBe(1);
    expect(await prisma.journeyFlow.count({ where })).toBe(4);

    const pharmacy = await prisma.location.findFirstOrThrow({
      where: { ...where, roomNumber: '22' },
    });
    expect(pharmacy.name).toEqual({ 'hi-Latn': 'Pharmacy' });
    expect(pharmacy.x).toBeGreaterThan(0); // pinned on the ground floor plan
    const sampleCentre = await prisma.location.findFirstOrThrow({
      where: { ...where, roomNumber: '21' },
    });
    expect(sampleCentre.x).toBeNull(); // not on the plan → no guessed pin
    expect(pharmacy.qrSlug).toBe('room-22');

    const journey = await prisma.journeyFlow.findFirstOrThrow({
      where: { ...where, isDefault: true },
      include: { startNode: true },
    });
    expect(journey.key).toBe('new-patient');
    expect(journey.startNode?.key).toBe('has-abha');
  });

  it('does not create doctors unless asked', async () => {
    await seedHospital(prisma, { reset: true });
    const h = await prisma.hospital.findUniqueOrThrow({ where: { slug: SLUG } });
    expect(await prisma.doctor.count({ where: { hospitalId: h.id } })).toBe(0);
    invalidateHospitalCache();
  });

  it('is skipped when the hospital exists and reset is not requested', async () => {
    expect(await seedHospital(prisma)).toBe('skipped');
  });

  it('GET /api/health reports ok', async () => {
    const res = await request(createApp()).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('GET /api/config returns the public hospital config with an ETag', async () => {
    const app = createApp();
    const res = await request(app).get('/api/config');
    expect(res.status).toBe(200);
    expect(res.body.name).toEqual({ 'hi-Latn': 'Sadar Hospital, Ramgarh' });
    expect(res.body.emergencyNumber).toBe('108');
    expect(res.body.timezone).toBe('Asia/Kolkata');
    expect(res.body.opdTimings).toBeNull();
    expect(res.body.supportedApps.scanShare).toContain('Aarogya Setu');
    expect(res.body).not.toHaveProperty('id');
    expect(res.headers['cache-control']).toContain('public');

    const etag = res.headers.etag as string;
    expect(etag).toBeTruthy();
    const again = await request(app).get('/api/config').set('If-None-Match', etag);
    expect(again.status).toBe(304);
  });

  it('returns 404 JSON for unknown API routes', async () => {
    const res = await request(createApp()).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('not_found');
  });
});
