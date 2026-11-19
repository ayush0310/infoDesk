import { locationTypeSchema } from '@infodesk/shared';
import { Router } from 'express';
import { z } from 'zod';
import { now } from '../../clock.js';
import { prisma } from '../../db.js';
import { publicCache } from '../../middleware/cache.js';
import { listDoctors } from '../../services/doctors.js';
import {
  toDepartmentDto,
  toFacilityDto,
  toFloorDto,
  toFlowDto,
  toLocationDto,
  toNoticeDto,
  toRouteDto,
  withFloor,
} from '../../services/dto.js';
import { getHospital, toPublicConfig } from '../../services/hospital.js';

/**
 * Public, read-only endpoints. Everything is scoped to the configured hospital and only
 * patient-visible (isPublic) locations are returned.
 */
export const publicRouter = Router();

publicRouter.get('/health', async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'db_unavailable' });
  }
});

publicRouter.get('/config', publicCache(), async (_req, res) => {
  res.json(toPublicConfig(await getHospital(), now()));
});

publicRouter.get('/floors', publicCache(), async (_req, res) => {
  const { id: hospitalId } = await getHospital();
  const floors = await prisma.floor.findMany({ where: { hospitalId }, orderBy: { level: 'asc' } });
  res.json(floors.map(toFloorDto));
});

const locationQuery = z.object({
  floorId: z.string().optional(),
  type: locationTypeSchema.optional(),
});

publicRouter.get('/locations', publicCache(), async (req, res) => {
  const q = locationQuery.parse(req.query);
  const { id: hospitalId } = await getHospital();
  const rows = await prisma.location.findMany({
    where: {
      hospitalId,
      isPublic: true,
      ...(q.floorId ? { floorId: q.floorId } : {}),
      ...(q.type ? { type: q.type } : {}),
    },
    include: withFloor,
    orderBy: [{ floor: { level: 'asc' } }, { createdAt: 'asc' }],
  });
  res.json(rows.map(toLocationDto));
});

publicRouter.get('/departments', publicCache(), async (_req, res) => {
  const { id: hospitalId } = await getHospital();
  const rows = await prisma.department.findMany({
    where: { hospitalId },
    include: { location: { include: withFloor } },
    orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
  });
  res.json(rows.map(toDepartmentDto));
});

publicRouter.get('/facilities', publicCache(), async (_req, res) => {
  const { id: hospitalId } = await getHospital();
  const rows = await prisma.facility.findMany({
    where: { hospitalId },
    include: { location: { include: withFloor } },
    orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
  });
  res.json(rows.map(toFacilityDto));
});

publicRouter.get('/notices', publicCache(), async (_req, res) => {
  const { id: hospitalId } = await getHospital();
  const t = now();
  const rows = await prisma.notice.findMany({
    where: {
      hospitalId,
      active: true,
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: t } }] },
        { OR: [{ endsAt: null }, { endsAt: { gte: t } }] },
      ],
    },
    orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
  });
  res.json(rows.map(toNoticeDto));
});

const doctorQuery = z.object({
  availableToday: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  department: z.string().optional(),
});

publicRouter.get('/doctors', publicCache(), async (req, res) => {
  const q = doctorQuery.parse(req.query);
  const hospital = await getHospital();
  res.json(
    await listDoctors(hospital, {
      availableToday: q.availableToday,
      ...(q.department ? { departmentKey: q.department } : {}),
    }),
  );
});

/** All journeys and modules in one response, so the journey works offline after one load. */
publicRouter.get('/flows', publicCache(), async (_req, res) => {
  const { id: hospitalId } = await getHospital();
  const flows = await prisma.journeyFlow.findMany({
    where: { hospitalId },
    include: {
      startNode: true,
      nodes: { include: { location: { include: withFloor } } },
      edges: true,
    },
    orderBy: { createdAt: 'asc' },
  });
  const flowKeyById = new Map(flows.map((f) => [f.id, f.key]));
  res.json(flows.map((f) => toFlowDto(f, flowKeyById)));
});

/** Pre-drawn routes between locations (segments per floor, % coordinates). */
publicRouter.get('/routes', publicCache(), async (_req, res) => {
  const { id: hospitalId } = await getHospital();
  const routes = await prisma.route.findMany({
    where: { hospitalId, fromLocation: { isPublic: true }, toLocation: { isPublic: true } },
    orderBy: { createdAt: 'asc' },
  });
  res.json(routes.map(toRouteDto));
});
