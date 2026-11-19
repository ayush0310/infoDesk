import { Router } from 'express';
import { prisma } from '../../db.js';
import { publicCache } from '../../middleware/cache.js';
import { getHospital, toPublicConfig } from '../../services/hospital.js';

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
  res.json(toPublicConfig(await getHospital()));
});
