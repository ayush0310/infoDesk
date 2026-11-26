import {
  flowLinksSchema,
  hi,
  localizedTextSchema,
  routeSegmentsSchema,
  zonedToday,
  type LocalizedText,
} from '@infodesk/shared';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Prisma, PrismaClient } from '../generated/prisma/client.js';
import type { Storage } from '../storage/index.js';
import { hashPassword } from '../admin/auth.js';
import { FLOWS } from './data/flows.js';
import { GROUND_PLAN, PLACES, ROOM_PINS, ROUTES } from './data/ground-floor.js';
import { BUILDING_NAME, FLOORS, HOSPITAL, NOTICES } from './data/hospital.js';
import { DEPARTMENTS, FACILITIES, ROOMS, roomKey } from './data/rooms.js';
import { SAMPLE_DOCTORS } from './data/sample-doctors.js';

/** apps/api/seed-assets (same depth from src/seed and dist/seed). */
export const SEED_ASSETS = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../seed-assets',
);

const MEDIA_TYPES: Record<string, string> = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

export interface SeedOptions {
  /** Where to upload seed media (logo). Without it, media is skipped. */
  storage?: Storage;
  /** Delete and recreate the hospital if it already exists. */
  reset?: boolean;
  /** Also create placeholder "Sample Doctor" entries (development/tests only — never production). */
  sampleDoctors?: boolean;
  /** Clock for "today" (sample leave dates). */
  now?: Date;
}

export type SeedResult = 'created' | 'skipped';

/** Validated LocalizedText in the default language. */
function txt(s: string): LocalizedText {
  return localizedTextSchema.parse(hi(s));
}

function addDays(dateKey: string, days: number): Date {
  const d = new Date(`${dateKey}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

export async function seedHospital(db: PrismaClient, opts: SeedOptions = {}): Promise<SeedResult> {
  const now = opts.now ?? new Date();

  // Media first (outside the transaction — idempotent file writes). Returns the media key.
  // Written even when the hospital already exists, so hosts that wipe the disk on restart (free
  // hosting tiers) get the logo and floor plan back. Safe: these keys are fixed, while admin
  // uploads always get new random keys, so this never overwrites an admin's file.
  const upload = async (file: string, key: string): Promise<string | null> => {
    if (!opts.storage) return null;
    const ext = path.extname(file);
    const body = await readFile(path.join(SEED_ASSETS, file));
    await opts.storage.put(`${key}${ext}`, body, MEDIA_TYPES[ext] ?? 'application/octet-stream');
    return `${key}${ext}`;
  };
  const base = `hospitals/${HOSPITAL.slug}`;
  const logoKey = await upload(HOSPITAL.logoFile, `${base}/branding/logo`);
  const groundPlanKey = await upload(GROUND_PLAN.file, `${base}/floors/ground`);

  const existing = await db.hospital.findUnique({ where: { slug: HOSPITAL.slug } });
  if (existing && !opts.reset) return 'skipped';

  await db.$transaction(
    async (tx) => {
      if (existing) await tx.hospital.delete({ where: { id: existing.id } });

      const hospital = await tx.hospital.create({
        data: {
          slug: HOSPITAL.slug,
          name: txt(HOSPITAL.name),
          tagline: HOSPITAL.tagline ? txt(HOSPITAL.tagline) : undefined,
          logo: logoKey,
          primaryColor: HOSPITAL.primaryColor,
          emergencyNumber: HOSPITAL.emergencyNumber,
          contactNumbers: HOSPITAL.contactNumbers.map((c) => ({
            label: txt(c.label),
            number: c.number,
          })),
          address: txt(HOSPITAL.address),
          mapsUrl: HOSPITAL.mapsUrl,
          opdTimings: HOSPITAL.opdTimings ? txt(HOSPITAL.opdTimings) : undefined,
          visitingHours: HOSPITAL.visitingHours ? txt(HOSPITAL.visitingHours) : undefined,
          timezone: HOSPITAL.timezone,
          enabledModules: HOSPITAL.enabledModules,
          supportedApps: HOSPITAL.supportedApps,
          uiStrings: {},
        },
      });
      const hospitalId = hospital.id;

      const building = await tx.building.create({
        data: { hospitalId, name: txt(BUILDING_NAME) },
      });

      const floorIds = new Map<string, string>();
      for (const f of FLOORS) {
        const floor = await tx.floor.create({
          data: {
            hospitalId,
            buildingId: building.id,
            level: f.level,
            label: txt(f.label),
            shortLabel: f.key,
            // Only the ground floor plan has been provided so far.
            ...(f.key === 'G' && groundPlanKey
              ? { mapImage: groundPlanKey, width: GROUND_PLAN.width, height: GROUND_PLAN.height }
              : {}),
          },
        });
        floorIds.set(f.key, floor.id);
      }

      // Rooms → locations. Pins only where the room clearly appears on a floor plan.
      const locIds = new Map<string, string>();
      for (const r of ROOMS) {
        const pin = r.floor === 'G' ? ROOM_PINS[Number(r.number)] : undefined;
        const loc = await tx.location.create({
          data: {
            hospitalId,
            floorId: floorIds.get(r.floor)!,
            name: txt(r.name),
            description: r.description ? txt(r.description) : undefined,
            type: r.type,
            roomNumber: r.number,
            isPublic: r.isPublic,
            pictogram: r.pictogram,
            x: pin?.[0] ?? null,
            y: pin?.[1] ?? null,
            // Printed "you are here" QR codes only make sense for rooms patients visit.
            qrSlug: r.isPublic ? roomKey(r.number) : null,
          },
        });
        locIds.set(roomKey(r.number), loc.id);
      }

      // Places from the floor plan without a room number (entrances, toilets, stairs…).
      for (const pl of PLACES) {
        const loc = await tx.location.create({
          data: {
            hospitalId,
            floorId: floorIds.get('G')!,
            name: txt(pl.name),
            type: pl.type,
            pictogram: pl.pictogram,
            x: pl.pin[0],
            y: pl.pin[1],
            qrSlug: pl.key,
          },
        });
        locIds.set(pl.key, loc.id);
      }
      // Finds a location id from a room number (e.g. 1 → Registration) or a place key
      // (e.g. 'vitals-room'). Used for routes and for journey steps' destinations.
      const place = (end: number | string): string => {
        const id = locIds.get(typeof end === 'number' ? roomKey(end) : end);
        if (!id) throw new Error(`Unknown route end ${end}`);
        return id;
      };

      for (const r of ROUTES) {
        await tx.route.create({
          data: {
            hospitalId,
            fromLocationId: place(r.from),
            toLocationId: place(r.to),
            segments: routeSegmentsSchema.parse([
              { floorId: floorIds.get('G')!, points: r.points },
            ]),
            directions: txt(r.directions),
            accessible: true,
          },
        });
      }
      const room = (n: number): string => {
        const id = locIds.get(roomKey(n));
        if (!id) throw new Error(`Unknown room ${n}`);
        return id;
      };
      const roomName = (n: number) => ROOMS.find((r) => r.number === String(n))!;

      const deptIds = new Map<string, string>();
      for (const [i, d] of DEPARTMENTS.entries()) {
        const dept = await tx.department.create({
          data: {
            hospitalId,
            key: d.key,
            name: txt(d.name),
            pictogram: d.pictogram,
            locationId: room(d.room),
            order: i,
          },
        });
        deptIds.set(d.key, dept.id);
      }

      for (const [i, f] of FACILITIES.entries()) {
        const r = roomName(f.room);
        await tx.facility.create({
          data: {
            hospitalId,
            category: f.category,
            name: txt(f.name ?? r.name),
            description: r.description ? txt(r.description) : undefined,
            pictogram: r.pictogram,
            locationId: room(f.room),
            order: i,
          },
        });
      }

      for (const n of NOTICES) {
        await tx.notice.create({ data: { hospitalId, text: txt(n.text), priority: n.priority } });
      }

      if (opts.sampleDoctors) {
        const today = zonedToday(now, HOSPITAL.timezone);
        for (const [i, d] of SAMPLE_DOCTORS.entries()) {
          await tx.doctor.create({
            data: {
              hospitalId,
              name: txt(d.name),
              specialization: txt(d.specialization),
              departmentId: deptIds.get(d.department)!,
              locationId: room(d.room),
              order: i,
              schedules: {
                create: d.weekdays.map((weekday) => ({
                  hospitalId,
                  weekday,
                  startTime: d.start,
                  endTime: d.end,
                })),
              },
              leaves: d.leaveDaysFromToday
                ? {
                    create: {
                      hospitalId,
                      dateFrom: addDays(today.date, 0),
                      dateTo: addDays(today.date, d.leaveDaysFromToday - 1),
                      note: 'Sample leave',
                    },
                  }
                : undefined,
            },
          });
        }
      }

      // `place` (not `room`) so journey steps can point at places without a room number too.
      await createDefaultFlows(tx, hospitalId, place);
    },
    { timeout: 120_000 },
  );

  return 'created';
}

/**
 * Create the first super admin if no user with this email exists yet (never changes an existing
 * user's password — change passwords in the admin app). Returns true when a user was created.
 */
export async function ensureAdminUser(
  db: PrismaClient,
  email: string,
  password: string,
  slug: string = HOSPITAL.slug,
): Promise<boolean> {
  const hospital = await db.hospital.findUniqueOrThrow({ where: { slug } });
  const normalised = email.toLowerCase();
  const existing = await db.adminUser.findUnique({
    where: { hospitalId_email: { hospitalId: hospital.id, email: normalised } },
  });
  if (existing) return false;
  await db.adminUser.create({
    data: {
      hospitalId: hospital.id,
      email: normalised,
      name: 'Admin',
      role: 'super_admin',
      passwordHash: await hashPassword(password),
    },
  });
  return true;
}

/**
 * The default journey and its modules (ABHA creation, Scan & Share, Payment) from flows.ts.
 * `room` maps a room number or place key to a location id; pass a function returning null for a hospital
 * whose rooms aren't set up yet (editors then pick places in the journey editor).
 */
export async function createDefaultFlows(
  tx: Prisma.TransactionClient,
  hospitalId: string,
  room: (end: number | string) => string | null,
): Promise<void> {
  // Modules are listed first so module_ref nodes can point at them.
  const flowIds = new Map<string, string>();
  for (const f of FLOWS) {
    const flow = await tx.journeyFlow.create({
      data: {
        hospitalId,
        key: f.key,
        kind: f.kind,
        name: txt(f.name),
        description: f.description ? txt(f.description) : undefined,
        isDefault: f.isDefault ?? false,
      },
    });
    flowIds.set(f.key, flow.id);

    const nodeIds = new Map<string, string>();
    for (const [i, n] of f.nodes.entries()) {
      const moduleFlowId = n.module ? flowIds.get(n.module) : undefined;
      if (n.module && !moduleFlowId) throw new Error(`Module "${n.module}" must be seeded first`);
      const node = await tx.flowNode.create({
        data: {
          hospitalId,
          flowId: flow.id,
          key: n.key,
          type: n.type,
          title: txt(n.title),
          body: n.body ? txt(n.body) : undefined,
          pictogram: n.pictogram ?? null,
          locationId: n.room !== undefined ? room(n.room) : null,
          links: flowLinksSchema.parse(
            (n.links ?? []).map((l) => ({ label: txt(l.label), url: l.url })),
          ),
          moduleFlowId: moduleFlowId ?? null,
          order: i,
        },
      });
      nodeIds.set(n.key, node.id);
    }
    const node = (key: string): string => {
      const id = nodeIds.get(key);
      if (!id) throw new Error(`Flow "${f.key}": unknown node "${key}"`);
      return id;
    };

    for (const [i, e] of f.edges.entries()) {
      await tx.flowEdge.create({
        data: {
          hospitalId,
          flowId: flow.id,
          fromNodeId: node(e.from),
          toNodeId: node(e.to),
          label: e.label ? txt(e.label) : undefined,
          pictogram: e.pictogram ?? null,
          tone: e.tone ?? 'neutral',
          order: i,
        },
      });
    }
    await tx.journeyFlow.update({
      where: { id: flow.id },
      data: { startNodeId: node(f.start) },
    });
  }
}
