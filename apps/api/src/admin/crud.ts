/**
 * List / create / update / delete endpoints for the simple content tables, so each table needs
 * only a Zod schema (see schemas.ts) instead of its own router. Every query is scoped to the
 * admin's hospital, every write is validated and audit-logged.
 */
import { Router } from 'express';
import type { z } from 'zod';
import { prisma } from '../db.js';
import { HttpError } from '../errors.js';
import { admin } from './auth.js';
import { writeAudit } from './audit.js';

type Model =
  | 'building'
  | 'floor'
  | 'location'
  | 'route'
  | 'department'
  | 'facility'
  | 'doctorLeave'
  | 'notice';

/** The Prisma delegate for a model name (the generated types are too specific to share here). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const table = (model: Model | 'doctor' | 'journeyFlow'): any => (prisma as any)[model];

/** Foreign keys that must point at rows of the same hospital. */
const REFS: Record<string, Model | 'doctor'> = {
  buildingId: 'building',
  floorId: 'floor',
  locationId: 'location',
  fromLocationId: 'location',
  toLocationId: 'location',
  departmentId: 'department',
  doctorId: 'doctor',
};

export async function checkRefs(data: Record<string, unknown>, hospitalId: string): Promise<void> {
  for (const [field, model] of Object.entries(REFS)) {
    const id = data[field];
    if (typeof id !== 'string') continue;
    const found = await table(model).count({ where: { id, hospitalId } });
    if (!found) throw new HttpError(400, `${field} does not exist`, 'bad_reference');
  }
}

export interface CrudOptions<S extends z.ZodType> {
  model: Model;
  /** Name used in the audit log, e.g. "Department". */
  entity: string;
  schema: S;
  /** Turn validated input into Prisma data (e.g. date strings → Date). */
  toData?: (input: z.infer<S>) => Record<string, unknown>;
  orderBy?: unknown;
  include?: unknown;
}

export function crud<S extends z.ZodType>(opts: CrudOptions<S>): Router {
  const router = Router();
  const toData = (body: unknown) => {
    const input = opts.schema.parse(body);
    return (opts.toData ? opts.toData(input) : input) as Record<string, unknown>;
  };
  const find = async (id: string, hospitalId: string) => {
    const row = await table(opts.model).findFirst({ where: { id, hospitalId } });
    if (!row) throw new HttpError(404, `${opts.entity} not found`, 'not_found');
    return row;
  };

  router.get('/', async (_req, res) => {
    res.json(
      await table(opts.model).findMany({
        where: { hospitalId: admin(res).hospitalId },
        orderBy: opts.orderBy ?? { createdAt: 'asc' },
        ...(opts.include ? { include: opts.include } : {}),
      }),
    );
  });

  router.post('/', async (req, res) => {
    const who = { hospitalId: admin(res).hospitalId, userId: admin(res).id };
    const data = toData(req.body);
    await checkRefs(data, who.hospitalId);
    const row = await table(opts.model).create({ data: { ...data, hospitalId: who.hospitalId } });
    await writeAudit(who, 'create', opts.entity, row.id, undefined, row);
    res.status(201).json(row);
  });

  router.put('/:id', async (req, res) => {
    const who = { hospitalId: admin(res).hospitalId, userId: admin(res).id };
    const before = await find(req.params.id, who.hospitalId);
    const data = toData(req.body);
    await checkRefs(data, who.hospitalId);
    const row = await table(opts.model).update({ where: { id: before.id }, data });
    await writeAudit(who, 'update', opts.entity, row.id, before, row);
    res.json(row);
  });

  router.delete('/:id', async (req, res) => {
    const who = { hospitalId: admin(res).hospitalId, userId: admin(res).id };
    const before = await find(req.params.id, who.hospitalId);
    await table(opts.model).delete({ where: { id: before.id } });
    await writeAudit(who, 'delete', opts.entity, before.id, before, undefined);
    res.status(204).end();
  });

  return router;
}
