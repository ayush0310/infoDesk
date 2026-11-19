import {
  zonedToday,
  type ContactNumber,
  type LocalizedText,
  type PublicConfig,
} from '@infodesk/shared';
import { prisma } from '../db.js';
import { env } from '../env.js';
import { HttpError } from '../errors.js';
import type { Hospital } from '../generated/prisma/client.js';
import { mediaUrl } from '../storage/index.js';

/**
 * The deployment serves one hospital, chosen by HOSPITAL_SLUG. All queries must be scoped
 * with its id — use `hospitalId()` (or `getHospital()`), never a client-supplied id.
 */
const CACHE_MS = 30_000;
let cached: { hospital: Hospital; at: number } | null = null;

export async function getHospital(): Promise<Hospital> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.hospital;
  const hospital = await prisma.hospital.findUnique({ where: { slug: env.HOSPITAL_SLUG } });
  if (!hospital) {
    throw new HttpError(
      503,
      `Hospital "${env.HOSPITAL_SLUG}" not found. Run the seed or check HOSPITAL_SLUG.`,
      'hospital_not_configured',
    );
  }
  cached = { hospital, at: Date.now() };
  return hospital;
}

export async function hospitalId(): Promise<string> {
  return (await getHospital()).id;
}

/** Call after the hospital row changes (admin settings) so the next request reloads it. */
export function invalidateHospitalCache(): void {
  cached = null;
}

/** Public (patient-facing) view of the hospital configuration. */
export function toPublicConfig(h: Hospital, now = new Date()): PublicConfig {
  return {
    slug: h.slug,
    name: h.name as LocalizedText,
    tagline: (h.tagline ?? null) as LocalizedText | null,
    logoUrl: mediaUrl(h.logo),
    primaryColor: h.primaryColor,
    contactNumbers: h.contactNumbers as unknown as ContactNumber[],
    emergencyNumber: h.emergencyNumber,
    address: h.address as LocalizedText,
    mapsUrl: h.mapsUrl,
    opdTimings: (h.opdTimings ?? null) as LocalizedText | null,
    visitingHours: (h.visitingHours ?? null) as LocalizedText | null,
    timezone: h.timezone,
    defaultLang: h.defaultLang,
    enabledModules: h.enabledModules as Record<string, boolean>,
    uiStrings: h.uiStrings as Record<string, LocalizedText>,
    supportedApps: h.supportedApps as { scanShare: string[]; phr: string[] },
    // Date only (no minutes) so the response — and its ETag — stays stable all day.
    today: (({ date, weekday }) => ({ date, weekday }))(zonedToday(now, h.timezone)),
  };
}
