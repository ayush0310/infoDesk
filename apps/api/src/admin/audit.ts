import { prisma, type Prisma } from '../db.js';

/** Remove secrets before anything is written to the audit log. */
function clean(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value ?? null;
  const { passwordHash: _omit, ...rest } = value as Record<string, unknown>;
  return rest;
}

/** Record who changed what. `before`/`after` are stored as a JSON diff snapshot. */
export async function writeAudit(
  who: { hospitalId: string; userId: string },
  action: string,
  entity: string,
  entityId: string | null,
  before?: unknown,
  after?: unknown,
): Promise<void> {
  await prisma.auditLog.create({
    data: {
      hospitalId: who.hospitalId,
      userId: who.userId,
      action,
      entity,
      entityId,
      diff:
        before === undefined && after === undefined
          ? undefined
          : (JSON.parse(
              JSON.stringify({ before: clean(before), after: clean(after) }),
            ) as Prisma.InputJsonValue),
    },
  });
}
