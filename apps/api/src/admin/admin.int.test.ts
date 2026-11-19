import type { DoctorsResponse, FlowDto } from '@infodesk/shared';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { prisma } from '../db.js';
import { ensureAdminUser, seedHospital } from '../seed/seed.js';
import { invalidateHospitalCache } from '../services/hospital.js';
import { storage } from '../storage/index.js';
import { hashPassword } from './auth.js';

const app = createApp();
const SUPER = { email: 'super@example.org', password: 'correct-horse-battery' };
const EDITOR = { email: 'editor@example.org', password: 'editor-password-1' };
const H = { 'X-Requested-With': 'infodesk-admin' };
let hospitalId: string;

async function login(user: { email: string; password: string }) {
  const agent = request.agent(app);
  const res = await agent.post('/api/admin/auth/login').send(user);
  expect(res.status).toBe(200);
  return agent;
}

describe('admin API (integration)', () => {
  beforeAll(async () => {
    await seedHospital(prisma, { reset: true, sampleDoctors: true, storage });
    invalidateHospitalCache();
    await ensureAdminUser(prisma, SUPER.email, SUPER.password);
    hospitalId = (await prisma.hospital.findUniqueOrThrow({ where: { slug: 'sadar-ramgarh' } })).id;
    await prisma.adminUser.create({
      data: {
        hospitalId,
        email: EDITOR.email,
        role: 'editor',
        passwordHash: await hashPassword(EDITOR.password),
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('authentication', () => {
    it('rejects a wrong password and unknown users the same way', async () => {
      const wrong = await request(app)
        .post('/api/admin/auth/login')
        .send({ ...SUPER, password: 'nope' });
      const unknown = await request(app)
        .post('/api/admin/auth/login')
        .send({ email: 'x@example.org', password: 'whatever' });
      expect(wrong.status).toBe(401);
      expect(unknown.status).toBe(401);
      expect(wrong.body).toEqual(unknown.body);
    });

    it('logs in with an httpOnly cookie and returns the user', async () => {
      const res = await request(app).post('/api/admin/auth/login').send(SUPER);
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ email: SUPER.email, role: 'super_admin' });
      expect(res.body).not.toHaveProperty('passwordHash');
      const cookie = String(res.headers['set-cookie']);
      expect(cookie).toMatch(/infodesk_admin=/);
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/SameSite=Strict/i);
    });

    it('requires login for admin endpoints', async () => {
      expect((await request(app).get('/api/admin/departments')).status).toBe(401);
      expect((await request(app).get('/api/admin/auth/me')).status).toBe(401);
    });

    it('requires the X-Requested-With header on changes (CSRF protection)', async () => {
      const agent = await login(SUPER);
      const res = await agent.post('/api/admin/notices').send({ text: { 'hi-Latn': 'x' } });
      expect(res.status).toBe(403);
    });

    it('logs out', async () => {
      const agent = await login(SUPER);
      await agent.post('/api/admin/auth/logout');
      expect((await agent.get('/api/admin/auth/me')).status).toBe(401);
    });
  });

  describe('roles', () => {
    it('editors manage content but not hospital settings or users', async () => {
      const agent = await login(EDITOR);
      expect((await agent.get('/api/admin/departments')).status).toBe(200);
      expect((await agent.get('/api/admin/hospital')).status).toBe(403);
      expect((await agent.get('/api/admin/users')).status).toBe(403);
    });

    it('super admins can change hospital settings, visible publicly right away', async () => {
      const agent = await login(SUPER);
      const current = (await agent.get('/api/admin/hospital')).body;
      const res = await agent
        .put('/api/admin/hospital')
        .set(H)
        .send({ ...current, opdTimings: { 'hi-Latn': 'Subah 9 se 2 baje' } });
      expect(res.status).toBe(200);
      const config = await request(app).get('/api/config');
      expect(config.body.opdTimings).toEqual({ 'hi-Latn': 'Subah 9 se 2 baje' });
    });

    it('a super admin cannot lock themselves out', async () => {
      const agent = await login(SUPER);
      const me = (await agent.get('/api/admin/auth/me')).body;
      const res = await agent
        .put(`/api/admin/users/${me.id}`)
        .set(H)
        .send({ email: SUPER.email, role: 'editor', active: true });
      expect(res.status).toBe(400);
    });
  });

  describe('content editing', () => {
    it('validates input, writes the row and an audit log entry', async () => {
      const agent = await login(EDITOR);
      const bad = await agent.post('/api/admin/departments').set(H).send({ key: 'Bad Key' });
      expect(bad.status).toBe(400);

      const res = await agent
        .post('/api/admin/departments')
        .set(H)
        .send({ key: 'psychiatry', name: { 'hi-Latn': 'Mansik rog' }, pictogram: 'doctor' });
      expect(res.status).toBe(201);
      const log = await prisma.auditLog.findFirst({
        where: { hospitalId, entity: 'Department', entityId: res.body.id, action: 'create' },
        include: { user: true },
      });
      expect(log?.user?.email).toBe(EDITOR.email);

      const dup = await agent
        .post('/api/admin/departments')
        .set(H)
        .send({ key: 'psychiatry', name: { 'hi-Latn': 'Again' }, pictogram: 'doctor' });
      expect(dup.status).toBe(409);
    });

    it('rejects references to another hospital’s rows', async () => {
      const other = await prisma.hospital.create({
        data: {
          slug: 'other',
          name: { 'hi-Latn': 'Other' },
          emergencyNumber: '108',
          address: { 'hi-Latn': 'x' },
        },
      });
      const building = await prisma.building.create({
        data: { hospitalId: other.id, name: { 'hi-Latn': 'B' } },
      });
      const floor = await prisma.floor.create({
        data: {
          hospitalId: other.id,
          buildingId: building.id,
          level: 0,
          label: { 'hi-Latn': 'G' },
          shortLabel: 'G',
        },
      });
      try {
        const agent = await login(EDITOR);
        const res = await agent
          .post('/api/admin/locations')
          .set(H)
          .send({
            floorId: floor.id,
            name: { 'hi-Latn': 'Sneaky' },
            type: 'room',
            pictogram: 'opd',
          });
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('bad_reference');
      } finally {
        await prisma.hospital.delete({ where: { id: other.id } });
      }
    });

    it('"mark on leave today" makes the doctor unavailable on the patient app', async () => {
      const agent = await login(EDITOR);
      const doctors = (await agent.get('/api/admin/doctors')).body as {
        id: string;
        name: Record<string, string>;
      }[];
      const doctor = doctors.find((d) => d.name['hi-Latn']?.includes('Doctor A'))!;
      const res = await agent.post(`/api/admin/doctors/${doctor.id}/leave-today`).set(H);
      expect(res.status).toBe(201);
      const pub = (await request(app).get('/api/doctors')).body as DoctorsResponse;
      expect(pub.doctors.find((d) => d.id === doctor.id)?.status).toBe('on_leave');
    });

    it('saves a doctor with a weekly schedule', async () => {
      const agent = await login(EDITOR);
      const res = await agent
        .post('/api/admin/doctors')
        .set(H)
        .send({
          name: { 'hi-Latn': 'Dr. Test' },
          specialization: { 'hi-Latn': 'Medicine' },
          schedules: [{ weekday: 1, startTime: '09:00', endTime: '13:00' }],
        });
      expect(res.status).toBe(201);
      expect(res.body.schedules).toHaveLength(1);
      const bad = await agent
        .put(`/api/admin/doctors/${res.body.id}`)
        .set(H)
        .send({
          name: { 'hi-Latn': 'Dr. Test' },
          specialization: { 'hi-Latn': 'Medicine' },
          schedules: [{ weekday: 1, startTime: '13:00', endTime: '09:00' }],
        });
      expect(bad.status).toBe(400);
    });
  });

  describe('flow editor', () => {
    async function graphOf(agent: Awaited<ReturnType<typeof login>>, key: string) {
      const flows = (await agent.get('/api/admin/flows')).body as {
        id: string;
        key: string;
        startNode: { key: string };
        nodes: {
          id: string;
          key: string;
          type: string;
          title: Record<string, string>;
          moduleFlowId: string | null;
        }[];
        edges: { fromNodeId: string; toNodeId: string; tone: string; label: unknown }[];
      }[];
      const flow = flows.find((f) => f.key === key)!;
      const keyOf = new Map(flow.nodes.map((n) => [n.id, n.key]));
      const flowKey = new Map(flows.map((f) => [f.id, f.key]));
      return {
        id: flow.id,
        graph: {
          startKey: flow.startNode.key,
          nodes: flow.nodes.map((n) => ({
            key: n.key,
            type: n.type,
            title: n.title,
            moduleKey: n.moduleFlowId ? flowKey.get(n.moduleFlowId) : null,
          })),
          edges: flow.edges.map((e) => ({
            from: keyOf.get(e.fromNodeId),
            to: keyOf.get(e.toNodeId),
            tone: e.tone,
            label: e.label,
          })),
        },
      };
    }

    it('rejects a graph that would break the journey, with readable problems', async () => {
      const agent = await login(EDITOR);
      const { id, graph } = await graphOf(agent, 'new-patient');
      const broken = { ...graph, edges: graph.edges.filter((e) => e.from !== 'registration') };
      const res = await agent.put(`/api/admin/flows/${id}/graph`).set(H).send(broken);
      expect(res.status).toBe(400);
      expect(res.body.error.problems.join('\n')).toMatch(
        /"registration": needs exactly 1 next step/,
      );
    });

    it('saves an edited step and the patient app sees it', async () => {
      const agent = await login(EDITOR);
      const { id, graph } = await graphOf(agent, 'new-patient');
      graph.nodes = graph.nodes.map((n) =>
        n.key === 'vitals' ? { ...n, title: { 'hi-Latn': 'BP aur wajan check karayein' } } : n,
      );
      const res = await agent.put(`/api/admin/flows/${id}/graph`).set(H).send(graph);
      expect(res.status).toBe(200);
      const flows = (await request(app).get('/api/flows')).body as FlowDto[];
      const vitals = flows
        .find((f) => f.key === 'new-patient')!
        .nodes.find((n) => n.key === 'vitals')!;
      expect(vitals.title).toEqual({ 'hi-Latn': 'BP aur wajan check karayein' });
    });

    it('will not delete a module that a journey still uses', async () => {
      const agent = await login(EDITOR);
      const { id } = await graphOf(agent, 'payment');
      expect((await agent.delete(`/api/admin/flows/${id}`).set(H)).status).toBe(409);
    });
  });

  describe('media uploads', () => {
    it('converts images to WebP and rejects non-images', async () => {
      const agent = await login(EDITOR);
      const png = await sharp({
        create: { width: 2000, height: 1000, channels: 3, background: '#336699' },
      })
        .png()
        .toBuffer();
      const ok = await agent
        .post('/api/admin/media')
        .set(H)
        .field('kind', 'image')
        .attach('file', png, 'photo.png');
      expect(ok.status).toBe(201);
      expect(ok.body.key).toMatch(/\/images\/.+\.webp$/);
      expect(ok.body.width).toBe(1200); // resized to fit 1200 px

      const notImage = await agent
        .post('/api/admin/media')
        .set(H)
        .field('kind', 'image')
        .attach('file', Buffer.from('hello'), 'evil.png');
      expect(notImage.status).toBe(400);

      const badAudio = await agent
        .post('/api/admin/media')
        .set(H)
        .field('kind', 'audio')
        .attach('file', Buffer.from('MZ'), 'virus.exe');
      expect(badAudio.status).toBe(400);
    });
  });

  it('lists the audit log, newest first, without password hashes', async () => {
    const agent = await login(SUPER);
    const res = await agent.get('/api/admin/audit?limit=50');
    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(3);
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$2[aby]\$/);
  });
});
