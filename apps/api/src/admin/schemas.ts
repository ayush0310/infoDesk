/** Admin input validation. Every write goes through one of these Zod schemas. */
import {
  APP_MODULES,
  contactNumbersSchema,
  dateKeySchema,
  edgeToneSchema,
  facilityCategorySchema,
  flowLinksSchema,
  hexColorSchema,
  localizedTextSchema,
  locationTypeSchema,
  nodeTypeSchema,
  optionalLocalizedTextSchema,
  percentSchema,
  pictogramSchema,
  routeSegmentsSchema,
  supportedAppsSchema,
  timeSchema,
  uiStringsSchema,
} from '@infodesk/shared';
import { z } from 'zod';
import { Prisma } from '../generated/prisma/client.js';

const id = z.string().min(1).max(64);
const optId = id.nullable().optional();
/** Optional language-keyed text; null clears the column (Prisma needs DbNull for JSON). */
const optText = optionalLocalizedTextSchema
  .nullable()
  .optional()
  .transform((v) => (v === null ? Prisma.DbNull : v));
const mediaKey = z.string().max(300).nullable().optional();
const slug = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and dashes');
const order = z.number().int().default(0);

export const buildingSchema = z.object({ name: localizedTextSchema, order });

export const floorSchema = z.object({
  buildingId: id,
  level: z.number().int().min(-5).max(50),
  label: localizedTextSchema,
  shortLabel: z.string().min(1).max(10),
  mapImage: mediaKey,
  width: z.number().int().positive().nullable().optional(),
  height: z.number().int().positive().nullable().optional(),
});

export const locationSchema = z.object({
  floorId: id,
  name: localizedTextSchema,
  description: optText,
  type: locationTypeSchema,
  roomNumber: z.string().max(20).nullable().optional(),
  isPublic: z.boolean().default(true),
  x: percentSchema.nullable().optional(),
  y: percentSchema.nullable().optional(),
  pictogram: pictogramSchema,
  photo: mediaKey,
  qrSlug: slug.nullable().optional(),
});

export const routeSchema = z.object({
  fromLocationId: id,
  toLocationId: id,
  segments: routeSegmentsSchema,
  directions: localizedTextSchema,
  accessible: z.boolean().default(true),
});

export const departmentSchema = z.object({
  key: slug,
  name: localizedTextSchema,
  description: optText,
  pictogram: pictogramSchema,
  locationId: optId,
  order,
});

export const facilitySchema = z.object({
  category: facilityCategorySchema,
  name: localizedTextSchema,
  description: optText,
  timings: optText,
  contact: z.string().max(30).nullable().optional(),
  pictogram: pictogramSchema,
  locationId: optId,
  order,
});

export const doctorSchema = z.object({
  name: localizedTextSchema,
  photo: mediaKey,
  specialization: localizedTextSchema,
  qualifications: z.string().max(200).nullable().optional(),
  departmentId: optId,
  fee: z.number().int().min(0).nullable().optional(),
  locationId: optId,
  active: z.boolean().default(true),
  order,
  schedules: z
    .array(
      z
        .object({
          weekday: z.number().int().min(1).max(7),
          startTime: timeSchema,
          endTime: timeSchema,
          locationId: optId,
        })
        .refine((s) => s.startTime < s.endTime, { message: 'Start time must be before end time' }),
    )
    .default([]),
});

export const leaveSchema = z
  .object({
    doctorId: id,
    dateFrom: dateKeySchema,
    dateTo: dateKeySchema,
    note: z.string().max(200).nullable().optional(),
  })
  .refine((l) => l.dateFrom <= l.dateTo, { message: 'Leave must end on or after its start date' });

export const noticeSchema = z.object({
  text: localizedTextSchema,
  startsAt: z.iso.datetime().nullable().optional(),
  endsAt: z.iso.datetime().nullable().optional(),
  priority: z.number().int().default(0),
  active: z.boolean().default(true),
});

export const flowSchema = z.object({
  key: slug,
  kind: z.enum(['journey', 'module']),
  name: localizedTextSchema,
  description: optText,
  isDefault: z.boolean().default(false),
});

export const flowGraphSchema = z.object({
  startKey: slug,
  nodes: z
    .array(
      z.object({
        key: slug,
        type: nodeTypeSchema,
        title: localizedTextSchema,
        body: optText,
        pictogram: pictogramSchema.nullable().optional(),
        locationId: optId,
        routeId: optId,
        photo: mediaKey,
        audio: z.record(z.string(), z.string()).nullable().optional(),
        links: flowLinksSchema.default([]),
        moduleKey: slug.nullable().optional(),
      }),
    )
    .min(1),
  edges: z.array(
    z.object({
      from: slug,
      to: slug,
      label: optText,
      pictogram: pictogramSchema.nullable().optional(),
      tone: edgeToneSchema.default('neutral'),
    }),
  ),
});

export const hospitalSchema = z.object({
  name: localizedTextSchema,
  tagline: optText,
  logo: mediaKey,
  primaryColor: hexColorSchema,
  contactNumbers: contactNumbersSchema,
  emergencyNumber: z.string().regex(/^[0-9+\-\s()]{3,20}$/),
  address: localizedTextSchema,
  mapsUrl: z
    .url({ protocol: /^https?$/ })
    .nullable()
    .optional(),
  opdTimings: optText,
  visitingHours: optText,
  timezone: z.string().refine((tz) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, 'Unknown timezone'),
  defaultLang: z.string().min(2).max(20),
  enabledModules: z.partialRecord(z.enum(APP_MODULES), z.boolean()),
  uiStrings: uiStringsSchema,
  supportedApps: supportedAppsSchema,
});

export const userSchema = z.object({
  email: z
    .string()
    .email()
    .transform((e) => e.toLowerCase()),
  name: z.string().max(100).nullable().optional(),
  role: z.enum(['super_admin', 'editor']),
  active: z.boolean().default(true),
  /** Required when creating; leave empty to keep the current password. */
  password: z.string().min(10, 'Use at least 10 characters').max(200).optional(),
});
