/**
 * The single list of pictogram keys used across content, the patient app and printed signage.
 * One key per counter/room type so the same icon can be printed on physical signs.
 *
 * Keys are stored in the database (Location.pictogram, FlowNode.pictogram, …).
 * The patient app maps each key to an SVG in apps/patient/src/pictograms/.
 * Never rename a key — add a new one and migrate content instead.
 */
export const PICTOGRAM_KEYS = [
  // places / counters
  'entrance',
  'help_desk',
  'abha',
  'scan_qr',
  'registration',
  'vitals',
  'doctor',
  'opd',
  'lab',
  'radiology',
  'pharmacy',
  'billing',
  'lift',
  'stairs',
  'washroom',
  'water',
  'waiting',
  'emergency',
  'blood_bank',
  'wheelchair',
  // actions / concepts
  'phone_app',
  'token',
  'share',
  'cash',
  'upi',
  'invoice',
  'question',
  'yes',
  'no',
  'done',
  'warning',
  'home',
  'map',
  'notice',
  'audio',
  'medicine',
  'test_tube',
  'xray',
  // departments
  'general_medicine',
  'child',
  'pregnancy',
  'bone',
  'ear',
  'eye',
  'tooth',
  'skin',
  'surgery',
  'ultrasound',
  'bed',
  'vaccine',
  'baby',
  'family_planning',
  'mosquito',
  'records',
  'ambulance',
  'office',
  'store',
] as const;

export type PictogramKey = (typeof PICTOGRAM_KEYS)[number];

export function isPictogramKey(value: string): value is PictogramKey {
  return (PICTOGRAM_KEYS as readonly string[]).includes(value);
}
