import type {
  DoctorsResponse,
  FacilityDto,
  FlowDto,
  LocationDto,
  RouteDto,
} from '@infodesk/shared';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app.js';
import { setNow } from '../../clock.js';
import { prisma } from '../../db.js';
import { PLACES, ROUTES } from '../../seed/data/ground-floor.js';
import { ROOMS } from '../../seed/data/rooms.js';
import { seedHospital } from '../../seed/seed.js';
import { invalidateHospitalCache } from '../../services/hospital.js';
import { storage } from '../../storage/index.js';

// Monday 16 Nov 2026, 10:30 IST
const MONDAY = new Date('2026-11-16T05:00:00Z');
// Sunday 22 Nov 2026, 10:30 IST
const SUNDAY = new Date('2026-11-22T05:00:00Z');

const app = createApp();
let hospitalId: string;

describe('public API (integration)', () => {
  beforeAll(async () => {
    await seedHospital(prisma, { reset: true, sampleDoctors: true, now: MONDAY, storage });
    invalidateHospitalCache();
    hospitalId = (await prisma.hospital.findUniqueOrThrow({ where: { slug: 'sadar-ramgarh' } })).id;
    setNow(() => MONDAY);
  });

  afterAll(async () => {
    setNow(null);
    await prisma.$disconnect();
  });

  describe('GET /api/doctors', () => {
    it('lists all active doctors with today’s status', async () => {
      const res = await request(app).get('/api/doctors');
      expect(res.status).toBe(200);
      const body = res.body as DoctorsResponse;
      expect(body.today).toEqual({ date: '2026-11-16', weekday: 1 });
      expect(body.doctors).toHaveLength(9);

      const byName = (n: string) => body.doctors.find((d) => d.name['hi-Latn']?.includes(n))!;
      expect(byName('Doctor A').status).toBe('available');
      expect(byName('Doctor A').todaySlots).toEqual([
        expect.objectContaining({ startTime: '09:00', endTime: '14:00' }),
      ]);
      expect(byName('Doctor B').status).toBe('on_leave'); // sample leave starts today
      expect(byName('Doctor F').status).toBe('not_scheduled'); // Tue/Thu/Sat only
      expect(byName('Doctor A').location?.roomNumber).toBe('8');
      expect(byName('Doctor A').location?.floor.shortLabel).toBe('G');
      expect(byName('Doctor A').weeklySchedule).toHaveLength(6);
    });

    it('filters to doctors available today', async () => {
      const res = await request(app).get('/api/doctors?availableToday=true');
      const body = res.body as DoctorsResponse;
      expect(body.doctors.map((d) => d.name['hi-Latn']?.match(/Doctor (\w)/)?.[1]).sort()).toEqual([
        'A',
        'C',
        'D',
        'E',
        'G',
        'H',
      ]);
      expect(body.doctors.every((d) => d.availableToday)).toBe(true);
    });

    it('filters by department', async () => {
      const res = await request(app).get('/api/doctors?department=medicine');
      expect((res.body as DoctorsResponse).doctors).toHaveLength(2);
    });

    it('uses the hospital timezone for "today" (Sunday → nobody)', async () => {
      setNow(() => SUNDAY);
      try {
        const res = await request(app).get('/api/doctors?availableToday=true');
        expect((res.body as DoctorsResponse).today.weekday).toBe(7);
        expect((res.body as DoctorsResponse).doctors).toEqual([]);
      } finally {
        setNow(() => MONDAY);
      }
    });

    it('hides inactive doctors', async () => {
      const doc = await prisma.doctor.findFirstOrThrow({ where: { hospitalId } });
      await prisma.doctor.update({ where: { id: doc.id }, data: { active: false } });
      try {
        const res = await request(app).get('/api/doctors');
        expect((res.body as DoctorsResponse).doctors).toHaveLength(8);
      } finally {
        await prisma.doctor.update({ where: { id: doc.id }, data: { active: true } });
      }
    });

    it('rejects invalid query values', async () => {
      const res = await request(app).get('/api/doctors?availableToday=yes');
      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/locations', () => {
    it('returns only public rooms', async () => {
      const res = await request(app).get('/api/locations');
      expect(res.status).toBe(200);
      const locs = res.body as LocationDto[];
      expect(locs).toHaveLength(ROOMS.filter((r) => r.isPublic).length + PLACES.length);
      expect(locs.some((l) => l.name['hi-Latn'] === 'Store Room')).toBe(false);
      expect(locs.some((l) => l.name['hi-Latn'] === 'Server Room')).toBe(false);
    });

    it('filters by type and validates it', async () => {
      const res = await request(app).get('/api/locations?type=pharmacy');
      expect((res.body as LocationDto[]).map((l) => l.roomNumber)).toEqual(['22']);
      expect((await request(app).get('/api/locations?type=spaceship')).status).toBe(400);
    });
  });

  describe('GET /api/facilities', () => {
    it('returns facilities with their public room', async () => {
      const res = await request(app).get('/api/facilities');
      const facilities = res.body as FacilityDto[];
      expect(facilities.length).toBeGreaterThan(10);
      const pharmacy = facilities.find((f) => f.category === 'medicines')!;
      expect(pharmacy.location?.roomNumber).toBe('22');
    });

    it('never exposes a staff-only room, even if a facility points at one', async () => {
      const store = await prisma.location.findFirstOrThrow({
        where: { hospitalId, isPublic: false },
      });
      const f = await prisma.facility.create({
        data: {
          hospitalId,
          category: 'help',
          name: { 'hi-Latn': 'Test facility' },
          pictogram: 'help_desk',
          locationId: store.id,
        },
      });
      try {
        const res = await request(app).get('/api/facilities');
        const found = (res.body as FacilityDto[]).find((x) => x.id === f.id)!;
        expect(found.location).toBeNull();
      } finally {
        await prisma.facility.delete({ where: { id: f.id } });
      }
    });
  });

  describe('GET /api/departments and /api/floors', () => {
    it('returns departments with their OPD room', async () => {
      const res = await request(app).get('/api/departments');
      expect(res.body).toHaveLength(12);
      const medicine = res.body.find((d: { key: string }) => d.key === 'medicine');
      expect(medicine.location.roomNumber).toBe('8');
    });

    it('returns floors in level order with the ground floor plan', async () => {
      const res = await request(app).get('/api/floors');
      expect(res.body.map((f: { shortLabel: string }) => f.shortLabel)).toEqual(['G', '1']);
      expect(res.body[0].mapImageUrl).toBe('/media/hospitals/sadar-ramgarh/floors/ground.webp');
      expect(res.body[0].width).toBe(2400);
      expect(res.body[1].mapImageUrl).toBeNull(); // first floor plan not provided yet
    });
  });

  describe('GET /api/notices', () => {
    it('returns only active notices inside their date window, by priority', async () => {
      const day = 24 * 3600 * 1000;
      const created = await prisma.notice.createManyAndReturn({
        data: [
          { hospitalId, text: { 'hi-Latn': 'Urgent' }, priority: 99 },
          { hospitalId, text: { 'hi-Latn': 'Normal' }, priority: 1 },
          { hospitalId, text: { 'hi-Latn': 'Inactive' }, active: false },
          { hospitalId, text: { 'hi-Latn': 'Future' }, startsAt: new Date(+MONDAY + day) },
          { hospitalId, text: { 'hi-Latn': 'Expired' }, endsAt: new Date(+MONDAY - day) },
        ],
      });
      try {
        const res = await request(app).get('/api/notices');
        const texts = res.body.map((n: { text: Record<string, string> }) => n.text['hi-Latn']);
        expect(texts).toEqual(['Urgent', 'Normal']);
        expect(texts).not.toContain('Inactive');
        expect(texts).not.toContain('Future');
        expect(texts).not.toContain('Expired');
      } finally {
        await prisma.notice.deleteMany({ where: { id: { in: created.map((n) => n.id) } } });
      }
    });
  });

  describe('GET /api/routes', () => {
    it('returns the drawn routes with per-floor segments', async () => {
      const res = await request(app).get('/api/routes');
      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(ROUTES.length);
      const [first] = res.body as RouteDto[];
      expect(first!.segments[0]!.points.length).toBeGreaterThan(1);
      expect(first!.directions['hi-Latn']).toBeTruthy();
    });
  });

  describe('GET /api/flows', () => {
    it('returns the journey and modules with keys instead of ids', async () => {
      const res = await request(app).get('/api/flows');
      expect(res.status).toBe(200);
      const flows = res.body as FlowDto[];
      expect(flows.map((f) => f.key).sort()).toEqual([
        'abha-creation',
        'new-patient',
        'payment',
        'scan-share',
      ]);
      const journey = flows.find((f) => f.isDefault)!;
      expect(journey.key).toBe('new-patient');
      expect(journey.startKey).toBe('has-abha');
      const abha = journey.nodes.find((n) => n.key === 'abha')!;
      expect(abha.type).toBe('module_ref');
      expect(abha.moduleKey).toBe('abha-creation');
      expect(journey.edges).toContainEqual(
        expect.objectContaining({ from: 'has-abha', to: 'abha', tone: 'no' }),
      );
      const pharmacy = journey.nodes.find((n) => n.key === 'pharmacy')!;
      expect(pharmacy.location?.roomNumber).toBe('22');
    });
  });

  it('returns 404 (not 500) for missing media files', async () => {
    const res = await request(app).get('/media/does-not-exist.png');
    expect(res.status).toBe(404);
  });

  it('sends cache headers and ETags on public content', async () => {
    const res = await request(app).get('/api/facilities');
    expect(res.headers['cache-control']).toMatch(/public, max-age=\d+/);
    const again = await request(app).get('/api/facilities').set('If-None-Match', res.headers.etag!);
    expect(again.status).toBe(304);
  });
});
