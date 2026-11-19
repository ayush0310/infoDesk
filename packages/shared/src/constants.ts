import type { LocalizedText } from './i18n.js';

/** Must match the `LocationType` enum in apps/api/prisma/schema.prisma (checked by a test). */
export const LOCATION_TYPES = [
  'counter',
  'room',
  'opd',
  'lab',
  'radiology',
  'pharmacy',
  'billing',
  'help_desk',
  'lift',
  'stairs',
  'washroom',
  'entrance',
  'landmark',
  'other',
] as const;
export type LocationType = (typeof LOCATION_TYPES)[number];

export const FLOW_KINDS = ['journey', 'module'] as const;
export type FlowKind = (typeof FLOW_KINDS)[number];

export const NODE_TYPES = ['question', 'step', 'module_ref', 'end'] as const;
export type NodeType = (typeof NODE_TYPES)[number];

/** Answer buttons are shown with icon + colour + text, never colour alone. */
export const EDGE_TONES = ['yes', 'no', 'neutral'] as const;
export type EdgeTone = (typeof EDGE_TONES)[number];

export const ADMIN_ROLES = ['super_admin', 'editor'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const SEGMENT_VIA = ['lift', 'stairs', 'ramp'] as const;
export type SegmentVia = (typeof SEGMENT_VIA)[number];

/** Patient-app sections a hospital can switch on/off. */
export const APP_MODULES = [
  'journey',
  'doctors',
  'facilities',
  'maps',
  'helpDesk',
  'notices',
  'audio',
] as const;
export type AppModule = (typeof APP_MODULES)[number];

/** Facility categories shown as the pictographic grid in the patient app. */
export const FACILITY_CATEGORIES = [
  { key: 'emergency', pictogram: 'emergency', label: { 'hi-Latn': 'Emergency' } },
  { key: 'diagnostics', pictogram: 'lab', label: { 'hi-Latn': 'Jaanch (Lab, X-ray)' } },
  { key: 'medicines', pictogram: 'pharmacy', label: { 'hi-Latn': 'Dawai' } },
  { key: 'counters', pictogram: 'registration', label: { 'hi-Latn': 'Counter / Billing' } },
  { key: 'mother_child', pictogram: 'baby', label: { 'hi-Latn': 'Maa aur bachcha' } },
  { key: 'wards', pictogram: 'bed', label: { 'hi-Latn': 'Ward (bharti marij)' } },
  { key: 'help', pictogram: 'help_desk', label: { 'hi-Latn': 'Madad / Help desk' } },
  {
    key: 'amenities',
    pictogram: 'washroom',
    label: { 'hi-Latn': 'Shauchalay, Paani, Baithne ki jagah' },
  },
] as const satisfies readonly { key: string; pictogram: string; label: LocalizedText }[];
export type FacilityCategory = (typeof FACILITY_CATEGORIES)[number]['key'];
export const FACILITY_CATEGORY_KEYS = FACILITY_CATEGORIES.map((c) => c.key) as [
  FacilityCategory,
  ...FacilityCategory[],
];

/** ISO weekdays: 1 = Monday … 7 = Sunday. */
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
export const WEEKDAY_LABELS: Record<number, LocalizedText> = {
  1: { 'hi-Latn': 'Somvar' },
  2: { 'hi-Latn': 'Mangalvar' },
  3: { 'hi-Latn': 'Budhvar' },
  4: { 'hi-Latn': 'Guruvar' },
  5: { 'hi-Latn': 'Shukravar' },
  6: { 'hi-Latn': 'Shanivar' },
  7: { 'hi-Latn': 'Ravivar' },
};

export const DEFAULT_TIMEZONE = 'Asia/Kolkata';
