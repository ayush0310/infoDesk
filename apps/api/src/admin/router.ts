import { validateFlows, zonedToday, type Graph } from '@infodesk/shared';
import cookieParser from 'cookie-parser';
import { Router } from 'express';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import sharp, { type OutputInfo } from 'sharp';
import { z } from 'zod';
import { now } from '../clock.js';
import { prisma } from '../db.js';
import { env } from '../env.js';
import { HttpError } from '../errors.js';
import { getHospital, invalidateHospitalCache } from '../services/hospital.js';
import { mediaUrl, storage } from '../storage/index.js';
import { admin, authRouter, hashPassword, requireAuth, requireSuperAdmin } from './auth.js';
import { writeAudit } from './audit.js';
import { checkRefs, crud } from './crud.js';
import * as s from './schemas.js';

export const adminRouter = Router();
adminRouter.use(cookieParser());
adminRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
adminRouter.use('/auth', authRouter);
adminRouter.use(requireAuth);

const who = (res: Parameters<typeof admin>[0]) => ({
  hospitalId: admin(res).hospitalId,
  userId: admin(res).id,
});
const dateOnly = (d: string) => new Date(`${d}T00:00:00Z`);

// ---- Simple tables --------------------------------------------------------------------------

adminRouter.use(
  '/buildings',
  crud({ model: 'building', entity: 'Building', schema: s.buildingSchema }),
);
adminRouter.use(
  '/floors',
  crud({ model: 'floor', entity: 'Floor', schema: s.floorSchema, orderBy: { level: 'asc' } }),
);
adminRouter.use(
  '/locations',
  crud({ model: 'location', entity: 'Location', schema: s.locationSchema }),
);
adminRouter.use('/routes', crud({ model: 'route', entity: 'Route', schema: s.routeSchema }));
adminRouter.use(
  '/departments',
  crud({
    model: 'department',
    entity: 'Department',
    schema: s.departmentSchema,
    orderBy: { order: 'asc' },
  }),
);
adminRouter.use(
  '/facilities',
  crud({
    model: 'facility',
    entity: 'Facility',
    schema: s.facilitySchema,
    orderBy: { order: 'asc' },
  }),
);
adminRouter.use(
  '/notices',
  crud({
    model: 'notice',
    entity: 'Notice',
    schema: s.noticeSchema,
    orderBy: { priority: 'desc' },
  }),
);
adminRouter.use(
  '/leaves',
  crud({
    model: 'doctorLeave',
    entity: 'DoctorLeave',
    schema: s.leaveSchema,
    orderBy: { dateFrom: 'desc' },
    toData: (l) => ({ ...l, dateFrom: dateOnly(l.dateFrom), dateTo: dateOnly(l.dateTo) }),
  }),
);

// ---- Doctors (with weekly schedule) ---------------------------------------------------------

const doctorInclude = {
  schedules: { orderBy: [{ weekday: 'asc' as const }, { startTime: 'asc' as const }] },
};

adminRouter.get('/doctors', async (_req, res) => {
  res.json(
    await prisma.doctor.findMany({
      where: { hospitalId: admin(res).hospitalId },
      include: doctorInclude,
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    }),
  );
});

async function saveDoctor(body: unknown, hospitalId: string, id?: string) {
  const { schedules, ...doctor } = s.doctorSchema.parse(body);
  await checkRefs(doctor, hospitalId);
  for (const slot of schedules) await checkRefs(slot, hospitalId);
  const rows = schedules.map((slot) => ({ ...slot, hospitalId }));
  return prisma.$transaction(async (tx) => {
    if (!id) {
      return tx.doctor.create({
        data: { ...doctor, hospitalId, schedules: { create: rows } },
        include: doctorInclude,
      });
    }
    await tx.doctorSchedule.deleteMany({ where: { doctorId: id } });
    return tx.doctor.update({
      where: { id },
      data: { ...doctor, schedules: { create: rows } },
      include: doctorInclude,
    });
  });
}

async function findDoctor(id: string, hospitalId: string) {
  const doctor = await prisma.doctor.findFirst({
    where: { id, hospitalId },
    include: doctorInclude,
  });
  if (!doctor) throw new HttpError(404, 'Doctor not found', 'not_found');
  return doctor;
}

adminRouter.post('/doctors', async (req, res) => {
  const doctor = await saveDoctor(req.body, admin(res).hospitalId);
  await writeAudit(who(res), 'create', 'Doctor', doctor.id, undefined, doctor);
  res.status(201).json(doctor);
});

adminRouter.put('/doctors/:id', async (req, res) => {
  const before = await findDoctor(req.params.id, admin(res).hospitalId);
  const doctor = await saveDoctor(req.body, admin(res).hospitalId, before.id);
  await writeAudit(who(res), 'update', 'Doctor', doctor.id, before, doctor);
  res.json(doctor);
});

adminRouter.delete('/doctors/:id', async (req, res) => {
  const before = await findDoctor(req.params.id, admin(res).hospitalId);
  await prisma.doctor.delete({ where: { id: before.id } });
  await writeAudit(who(res), 'delete', 'Doctor', before.id, before, undefined);
  res.status(204).end();
});

/** Quick action: mark a doctor on leave for today (hospital timezone). */
adminRouter.post('/doctors/:id/leave-today', async (req, res) => {
  const doctor = await findDoctor(req.params.id, admin(res).hospitalId);
  const today = zonedToday(now(), (await getHospital()).timezone).date;
  const leave = await prisma.doctorLeave.create({
    data: {
      hospitalId: doctor.hospitalId,
      doctorId: doctor.id,
      dateFrom: dateOnly(today),
      dateTo: dateOnly(today),
      note: 'Marked on leave today',
    },
  });
  await writeAudit(who(res), 'create', 'DoctorLeave', leave.id, undefined, leave);
  res.status(201).json(leave);
});

// ---- Journeys and modules -------------------------------------------------------------------

async function loadGraphs(hospitalId: string): Promise<(Graph & { id: string })[]> {
  const flows = await prisma.journeyFlow.findMany({
    where: { hospitalId },
    include: { nodes: true, edges: true, startNode: true },
  });
  const keyOfFlow = new Map(flows.map((f) => [f.id, f.key]));
  return flows.map((f) => {
    const keyOfNode = new Map(f.nodes.map((n) => [n.id, n.key]));
    return {
      id: f.id,
      key: f.key,
      startKey: f.startNode?.key ?? '',
      nodes: f.nodes.map((n) => ({
        key: n.key,
        type: n.type,
        moduleKey: n.moduleFlowId ? keyOfFlow.get(n.moduleFlowId) : null,
      })),
      edges: f.edges.map((e) => ({
        from: keyOfNode.get(e.fromNodeId)!,
        to: keyOfNode.get(e.toNodeId)!,
      })),
    };
  });
}

adminRouter.get('/flows', async (_req, res) => {
  res.json(
    await prisma.journeyFlow.findMany({
      where: { hospitalId: admin(res).hospitalId },
      include: {
        nodes: { orderBy: { order: 'asc' } },
        edges: { orderBy: { order: 'asc' } },
        startNode: { select: { key: true } },
      },
      orderBy: { createdAt: 'asc' },
    }),
  );
});

adminRouter.post('/flows', async (req, res) => {
  const input = s.flowSchema.parse(req.body);
  const hospitalId = admin(res).hospitalId;
  const flow = await prisma.$transaction(async (tx) => {
    if (input.isDefault)
      await tx.journeyFlow.updateMany({ where: { hospitalId }, data: { isDefault: false } });
    const created = await tx.journeyFlow.create({ data: { ...input, hospitalId } });
    // A new flow starts with a single end node so it is always valid.
    const end = await tx.flowNode.create({
      data: {
        hospitalId,
        flowId: created.id,
        key: 'done',
        type: 'end',
        title: { 'hi-Latn': 'Ho gaya' },
      },
    });
    return tx.journeyFlow.update({ where: { id: created.id }, data: { startNodeId: end.id } });
  });
  await writeAudit(who(res), 'create', 'JourneyFlow', flow.id, undefined, flow);
  res.status(201).json(flow);
});

async function findFlow(id: string, hospitalId: string) {
  const flow = await prisma.journeyFlow.findFirst({
    where: { id, hospitalId },
    include: { nodes: true, edges: true },
  });
  if (!flow) throw new HttpError(404, 'Flow not found', 'not_found');
  return flow;
}

adminRouter.put('/flows/:id', async (req, res) => {
  const before = await findFlow(req.params.id, admin(res).hospitalId);
  const input = s.flowSchema.parse(req.body);
  const flow = await prisma.$transaction(async (tx) => {
    if (input.isDefault) {
      await tx.journeyFlow.updateMany({
        where: { hospitalId: before.hospitalId },
        data: { isDefault: false },
      });
    }
    return tx.journeyFlow.update({ where: { id: before.id }, data: input });
  });
  await writeAudit(
    who(res),
    'update',
    'JourneyFlow',
    flow.id,
    { ...before, nodes: undefined, edges: undefined },
    flow,
  );
  res.json(flow);
});

adminRouter.delete('/flows/:id', async (req, res) => {
  const before = await findFlow(req.params.id, admin(res).hospitalId);
  await prisma.$transaction([
    prisma.journeyFlow.update({ where: { id: before.id }, data: { startNodeId: null } }),
    prisma.journeyFlow.delete({ where: { id: before.id } }),
  ]);
  await writeAudit(who(res), 'delete', 'JourneyFlow', before.id, before, undefined);
  res.status(204).end();
});

/** Replace a flow's nodes and edges in one go (the flow editor saves the whole flow). */
adminRouter.put('/flows/:id/graph', async (req, res) => {
  const hospitalId = admin(res).hospitalId;
  const before = await findFlow(req.params.id, hospitalId);
  const graph = s.flowGraphSchema.parse(req.body);

  const all = await loadGraphs(hospitalId);
  const next = all.map((g) =>
    g.id === before.id
      ? {
          ...g,
          startKey: graph.startKey,
          nodes: graph.nodes.map((n) => ({
            key: n.key,
            type: n.type,
            moduleKey: n.moduleKey ?? null,
          })),
          edges: graph.edges.map((e) => ({ from: e.from, to: e.to })),
        }
      : g,
  );
  const problems = validateFlows(next);
  if (problems.length) {
    res
      .status(400)
      .json({ error: { code: 'invalid_flow', message: 'The flow has problems', problems } });
    return;
  }
  const flowIdByKey = new Map(all.map((g) => [g.key, g.id]));
  for (const n of graph.nodes) await checkRefs(n, hospitalId);
  for (const n of graph.nodes) {
    if (n.routeId && !(await prisma.route.count({ where: { id: n.routeId, hospitalId } }))) {
      throw new HttpError(400, 'routeId does not exist', 'bad_reference');
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.journeyFlow.update({ where: { id: before.id }, data: { startNodeId: null } });
    await tx.flowEdge.deleteMany({ where: { flowId: before.id } });
    await tx.flowNode.deleteMany({ where: { flowId: before.id } });
    const ids = new Map<string, string>();
    for (const [order, n] of graph.nodes.entries()) {
      const node = await tx.flowNode.create({
        data: {
          hospitalId,
          flowId: before.id,
          order,
          key: n.key,
          type: n.type,
          title: n.title,
          body: n.body ?? undefined,
          pictogram: n.pictogram ?? null,
          locationId: n.locationId ?? null,
          routeId: n.routeId ?? null,
          photo: n.photo ?? null,
          audio: n.audio ?? undefined,
          links: n.links,
          moduleFlowId: n.moduleKey ? flowIdByKey.get(n.moduleKey)! : null,
        },
      });
      ids.set(n.key, node.id);
    }
    for (const [order, e] of graph.edges.entries()) {
      await tx.flowEdge.create({
        data: {
          hospitalId,
          flowId: before.id,
          order,
          fromNodeId: ids.get(e.from)!,
          toNodeId: ids.get(e.to)!,
          label: e.label ?? undefined,
          pictogram: e.pictogram ?? null,
          tone: e.tone,
        },
      });
    }
    await tx.journeyFlow.update({
      where: { id: before.id },
      data: { startNodeId: ids.get(graph.startKey)! },
    });
  });
  await writeAudit(
    who(res),
    'update',
    'FlowGraph',
    before.id,
    { nodes: before.nodes, edges: before.edges },
    graph,
  );
  res.json({ ok: true });
});

// ---- Media uploads --------------------------------------------------------------------------

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024 },
});
const AUDIO_TYPES: Record<string, string> = {
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.ogg': 'audio/ogg',
};

/**
 * kind=image → resized WebP (max 1200 px); kind=floor → WebP floor plan (max 2000 px, returns
 * width/height); kind=audio → mp3/m4a/aac/ogg stored as-is (max 5 MB).
 */
adminRouter.post('/media', upload.single('file'), async (req, res) => {
  const kind = z.enum(['image', 'floor', 'audio']).parse(req.body?.kind);
  const file = req.file;
  if (!file) throw new HttpError(400, 'No file uploaded', 'no_file');
  const base = `hospitals/${(await getHospital()).slug}`;

  if (kind === 'audio') {
    const ext = path.extname(file.originalname).toLowerCase();
    const type = AUDIO_TYPES[ext];
    if (!type) throw new HttpError(400, 'Audio must be mp3, m4a, aac or ogg', 'bad_file');
    if (file.size > 5 * 1024 * 1024)
      throw new HttpError(400, 'Audio must be under 5 MB', 'bad_file');
    const key = `${base}/audio/${randomUUID()}${ext}`;
    await storage.put(key, file.buffer, type);
    res.status(201).json({ key, url: mediaUrl(key) });
    return;
  }

  // Floor plans: 2000 px keeps labels readable while staying small on slow mobile data.
  const max = kind === 'floor' ? 2000 : 1200;
  let output: { data: Buffer; info: OutputInfo };
  try {
    output = await sharp(file.buffer)
      .rotate()
      .resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .webp({ quality: 80 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new HttpError(400, 'Upload a JPG, PNG or WebP image', 'bad_file');
  }
  const key = `${base}/${kind === 'floor' ? 'floors' : 'images'}/${randomUUID()}.webp`;
  await storage.put(key, output.data, 'image/webp');
  res
    .status(201)
    .json({ key, url: mediaUrl(key), width: output.info.width, height: output.info.height });
});

// ---- Audit log ------------------------------------------------------------------------------

adminRouter.get('/audit', async (req, res) => {
  const q = z
    .object({
      entity: z.string().optional(),
      limit: z.coerce.number().int().min(1).max(500).default(200),
    })
    .parse(req.query);
  res.json(
    await prisma.auditLog.findMany({
      where: { hospitalId: admin(res).hospitalId, ...(q.entity ? { entity: q.entity } : {}) },
      include: { user: { select: { email: true, name: true } } },
      orderBy: { createdAt: 'desc' },
      take: q.limit,
    }),
  );
});

// ---- Super admin only: hospital settings and users -----------------------------------------

adminRouter.get('/hospital', requireSuperAdmin, async (_req, res) => {
  res.json(await prisma.hospital.findUniqueOrThrow({ where: { id: admin(res).hospitalId } }));
});

adminRouter.put('/hospital', requireSuperAdmin, async (req, res) => {
  const before = await prisma.hospital.findUniqueOrThrow({ where: { id: admin(res).hospitalId } });
  const data = s.hospitalSchema.parse(req.body);
  const hospital = await prisma.hospital.update({ where: { id: before.id }, data });
  invalidateHospitalCache();
  await writeAudit(who(res), 'update', 'Hospital', hospital.id, before, hospital);
  res.json(hospital);
});

const publicUser = {
  id: true,
  email: true,
  name: true,
  role: true,
  active: true,
  lastLoginAt: true,
} as const;

adminRouter.get('/users', requireSuperAdmin, async (_req, res) => {
  res.json(
    await prisma.adminUser.findMany({
      where: { hospitalId: admin(res).hospitalId },
      select: publicUser,
      orderBy: { email: 'asc' },
    }),
  );
});

adminRouter.post('/users', requireSuperAdmin, async (req, res) => {
  const { password, ...input } = s.userSchema.parse(req.body);
  if (!password) throw new HttpError(400, 'A password is required for new users', 'validation');
  const user = await prisma.adminUser.create({
    data: {
      ...input,
      hospitalId: admin(res).hospitalId,
      passwordHash: await hashPassword(password),
    },
    select: publicUser,
  });
  await writeAudit(who(res), 'create', 'AdminUser', user.id, undefined, user);
  res.status(201).json(user);
});

adminRouter.put('/users/:id', requireSuperAdmin, async (req, res) => {
  const { password, ...input } = s.userSchema.parse(req.body);
  const before = await prisma.adminUser.findFirst({
    where: { id: String(req.params.id), hospitalId: admin(res).hospitalId },
    select: publicUser,
  });
  if (!before) throw new HttpError(404, 'User not found', 'not_found');
  if (before.id === admin(res).id && (input.role !== 'super_admin' || !input.active)) {
    throw new HttpError(400, 'You cannot remove your own super admin access', 'validation');
  }
  const user = await prisma.adminUser.update({
    where: { id: before.id },
    data: { ...input, ...(password ? { passwordHash: await hashPassword(password) } : {}) },
    select: publicUser,
  });
  await writeAudit(who(res), 'update', 'AdminUser', user.id, before, user);
  res.json(user);
});

adminRouter.delete('/users/:id', requireSuperAdmin, async (req, res) => {
  if (String(req.params.id) === admin(res).id)
    throw new HttpError(400, 'You cannot delete yourself', 'validation');
  const before = await prisma.adminUser.findFirst({
    where: { id: String(req.params.id), hospitalId: admin(res).hospitalId },
    select: publicUser,
  });
  if (!before) throw new HttpError(404, 'User not found', 'not_found');
  await prisma.adminUser.delete({ where: { id: before.id } });
  await writeAudit(who(res), 'delete', 'AdminUser', before.id, before, undefined);
  res.status(204).end();
});
