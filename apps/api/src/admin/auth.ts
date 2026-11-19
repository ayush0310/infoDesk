/**
 * Admin authentication: email + password (bcrypt) → JWT in an httpOnly, SameSite=Strict cookie.
 * Mutating requests must also send `X-Requested-With: infodesk-admin`, which a cross-site form
 * or image tag cannot do (simple CSRF protection on top of SameSite).
 */
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../db.js';
import { env } from '../env.js';
import { HttpError } from '../errors.js';
import { logger } from '../logger.js';
import { hospitalId } from '../services/hospital.js';
import { writeAudit } from './audit.js';

export const COOKIE = 'infodesk_admin';
const SESSION_HOURS = 12;

const secret = env.JWT_SECRET || randomBytes(32).toString('hex');
if (!env.JWT_SECRET && env.NODE_ENV !== 'test') {
  logger.warn(
    'JWT_SECRET is not set: using a random secret, admins must log in again after restarts.',
  );
}

export interface AdminSession {
  id: string;
  role: 'super_admin' | 'editor';
  hospitalId: string;
}

/** The logged-in admin (set by requireAuth). */
export function admin(res: { locals: Record<string, unknown> }): AdminSession {
  return res.locals.admin as AdminSession;
}

export const requireAuth: RequestHandler = async (req, res, next) => {
  const token = (req.cookies as Record<string, string> | undefined)?.[COOKIE];
  if (!token) return next(new HttpError(401, 'Please log in', 'unauthenticated'));
  try {
    const { sub } = jwt.verify(token, secret) as { sub: string };
    const user = await prisma.adminUser.findUnique({ where: { id: sub } });
    if (!user || !user.active || user.hospitalId !== (await hospitalId())) {
      return next(new HttpError(401, 'Please log in', 'unauthenticated'));
    }
    res.locals.admin = { id: user.id, role: user.role, hospitalId: user.hospitalId };
    if (req.method !== 'GET' && req.get('x-requested-with') !== 'infodesk-admin') {
      return next(new HttpError(403, 'Missing X-Requested-With header', 'csrf'));
    }
    next();
  } catch {
    next(new HttpError(401, 'Please log in', 'unauthenticated'));
  }
};

export const requireSuperAdmin: RequestHandler = (_req, res, next) => {
  if (admin(res).role !== 'super_admin') {
    return next(new HttpError(403, 'Only a super admin can do this', 'forbidden'));
  }
  next();
};

export const authRouter = Router();

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1).max(200) });

authRouter.post(
  '/login',
  rateLimit({ windowMs: 15 * 60_000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false }),
  async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    const user = await prisma.adminUser.findUnique({
      where: { hospitalId_email: { hospitalId: await hospitalId(), email: email.toLowerCase() } },
    });
    if (!user || !user.active || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new HttpError(401, 'Wrong email or password', 'bad_credentials');
    }
    await prisma.adminUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await writeAudit(
      { hospitalId: user.hospitalId, userId: user.id },
      'login',
      'AdminUser',
      user.id,
    );
    const token = jwt.sign({ sub: user.id }, secret, { expiresIn: `${SESSION_HOURS}h` });
    res.cookie(COOKIE, token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: req.secure,
      path: '/api/admin',
      maxAge: SESSION_HOURS * 3600_000,
    });
    res.json({ id: user.id, email: user.email, name: user.name, role: user.role });
  },
);

authRouter.post('/logout', (_req, res) => {
  res.clearCookie(COOKIE, { path: '/api/admin' });
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, async (_req, res) => {
  const user = await prisma.adminUser.findUniqueOrThrow({ where: { id: admin(res).id } });
  res.json({ id: user.id, email: user.email, name: user.name, role: user.role });
});

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}
