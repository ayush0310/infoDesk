import { z } from 'zod';
import {
  APP_MODULES,
  EDGE_TONES,
  FACILITY_CATEGORY_KEYS,
  LOCATION_TYPES,
  NODE_TYPES,
  SEGMENT_VIA,
} from './constants.js';
import { DEFAULT_LANG } from './i18n.js';
import { PICTOGRAM_KEYS } from './pictograms.js';

/** BCP-47-ish language key, e.g. `hi-Latn`, `en`, `hi`. */
export const langKeySchema = z
  .string()
  .regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/, 'Invalid language key');

/** Language-keyed text; the default language (`hi-Latn`) is required and non-empty. */
export const localizedTextSchema = z
  .record(langKeySchema, z.string().max(2000))
  .refine((o) => (o[DEFAULT_LANG] ?? '').trim().length > 0, {
    message: `Text in ${DEFAULT_LANG} is required`,
  });

/** Language-keyed text where every language may be empty. */
export const optionalLocalizedTextSchema = z.record(langKeySchema, z.string().max(4000));

export const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm (24-hour)');
export const dateKeySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');

export const pictogramSchema = z.enum(PICTOGRAM_KEYS);
export const locationTypeSchema = z.enum(LOCATION_TYPES);
export const nodeTypeSchema = z.enum(NODE_TYPES);
export const edgeToneSchema = z.enum(EDGE_TONES);
export const facilityCategorySchema = z.enum(FACILITY_CATEGORY_KEYS);

/** Map coordinate as percentage of the floor-plan image (0–100). */
export const percentSchema = z.number().min(0).max(100);
export const pointSchema = z.tuple([percentSchema, percentSchema]);

export const routeSegmentSchema = z.object({
  floorId: z.string().min(1),
  points: z.array(pointSchema).min(1),
  /** How the patient reaches this segment's floor from the previous segment. */
  via: z.enum(SEGMENT_VIA).optional(),
});
export const routeSegmentsSchema = z.array(routeSegmentSchema).min(1);
export type RouteSegment = z.infer<typeof routeSegmentSchema>;

const httpUrlSchema = z.url({ protocol: /^https?$/ });
/** In-app path such as "/doctors" or "/facilities/help". */
const appPathSchema = z.string().regex(/^\/[A-Za-z0-9/_?=&.-]*$/, 'Use a path starting with /');

/** Link button on a flow node: external (official ABHA website) or in-app ("/doctors"). */
export const flowLinkSchema = z.object({
  label: localizedTextSchema,
  url: z.union([httpUrlSchema, appPathSchema]),
});
export const flowLinksSchema = z.array(flowLinkSchema);
export type FlowLink = z.infer<typeof flowLinkSchema>;

export const contactNumberSchema = z.object({
  label: localizedTextSchema,
  number: z.string().regex(/^[0-9+\-\s()]{3,20}$/, 'Invalid phone number'),
});
export const contactNumbersSchema = z.array(contactNumberSchema);

/** App names shown in journey text via `{scanShareApps}` / `{phrApps}` placeholders. */
export const supportedAppsSchema = z.object({
  scanShare: z.array(z.string().min(1)).min(1),
  phr: z.array(z.string().min(1)).min(1),
});
export type SupportedApps = z.infer<typeof supportedAppsSchema>;

export const enabledModulesSchema = z.partialRecord(z.enum(APP_MODULES), z.boolean());

/** UI label overrides: `{ "home.start": { "hi-Latn": "..." } }`. */
export const uiStringsSchema = z.record(z.string(), optionalLocalizedTextSchema);

export const hexColorSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a #RRGGBB colour');
