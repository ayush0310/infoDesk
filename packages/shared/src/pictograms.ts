/**
 * THE pictogram mapping — one config file for content, the patient app, the admin and printed
 * signage. One key per counter/room type, so the same icon can be printed on physical signs.
 *
 * Keys are stored in the database (Location.pictogram, FlowNode.pictogram, …). Never rename a
 * key — add a new one and migrate content instead.
 *
 * `src` is the source icon:
 *   - "hi:<path>"  Health Icons (https://healthicons.org), CC0 1.0 — filled style
 *   - "ms:<name>"  Material Symbols (Google), Apache-2.0 — outlined, filled variant
 * After changing this file run `npm run pictograms` to regenerate the SVG files in
 * apps/patient/public/pictograms and apps/admin/public/pictograms.
 *
 * `label` is a plain-English description for admins choosing an icon.
 */
export const PICTOGRAMS = {
  // places / counters
  entrance: { src: 'hi:symbols/entry', label: 'Entrance / gate' },
  help_desk: { src: 'hi:symbols/contact-support', label: 'Help desk / enquiry' },
  abha: { src: 'hi:objects/insurance-card', label: 'ABHA / health ID card' },
  scan_qr: { src: 'hi:symbols/qr-code', label: 'Scan a QR code' },
  registration: { src: 'hi:specialties/admissions', label: 'Registration counter' },
  vitals: { src: 'hi:devices/blood-pressure', label: 'Vitals (BP, weight)' },
  doctor: { src: 'hi:people/doctor', label: 'Doctor' },
  opd: { src: 'hi:specialties/outpatient-department', label: 'OPD' },
  lab: { src: 'hi:specialties/biochemistry-laboratory', label: 'Laboratory' },
  radiology: { src: 'hi:specialties/radiology', label: 'Radiology' },
  pharmacy: { src: 'hi:symbols/pharmacy', label: 'Pharmacy' },
  billing: { src: 'hi:specialties/finance-dept', label: 'Billing / cash counter' },
  lift: { src: 'ms:elevator', label: 'Lift' },
  stairs: { src: 'ms:stairs', label: 'Stairs' },
  washroom: { src: 'ms:wc', label: 'Toilet' },
  water: { src: 'hi:objects/running-water', label: 'Drinking water' },
  waiting: { src: 'ms:chair', label: 'Waiting area' },
  emergency: { src: 'hi:specialties/accident-and_emergency', label: 'Emergency' },
  blood_bank: { src: 'hi:blood/blood-bag', label: 'Blood bank / blood' },
  wheelchair: { src: 'hi:devices/wheelchair', label: 'Wheelchair' },
  // actions / concepts
  phone_app: { src: 'hi:devices/mobile', label: 'Phone app' },
  token: { src: 'ms:confirmation_number', label: 'Token number' },
  share: { src: 'ms:share', label: 'Share' },
  cash: { src: 'hi:objects/bills', label: 'Cash' },
  upi: { src: 'ms:mobile_hand', label: 'UPI / pay by phone' },
  invoice: { src: 'hi:symbols/i-documents_accepted', label: 'Receipt / invoice' },
  question: { src: 'hi:symbols/question-circle', label: 'Question' },
  yes: { src: 'hi:symbols/yes', label: 'Yes' },
  no: { src: 'hi:symbols/no', label: 'No' },
  done: { src: 'hi:emotions/face-happy', label: 'Done' },
  warning: { src: 'hi:symbols/alert-triangle', label: 'Warning' },
  home: { src: 'hi:places/home', label: 'Home' },
  map: { src: 'hi:symbols/geo-location', label: 'Map / location' },
  notice: { src: 'hi:objects/megaphone', label: 'Notice' },
  audio: { src: 'ms:volume_up', label: 'Listen (audio)' },
  medicine: { src: 'hi:medications/medicines', label: 'Medicines' },
  test_tube: { src: 'hi:devices/test-tubes', label: 'Sample / test tubes' },
  xray: { src: 'hi:devices/xray', label: 'X-ray' },
  // departments
  general_medicine: { src: 'hi:devices/stethoscope', label: 'General medicine' },
  child: { src: 'hi:specialties/pediatrics', label: 'Children / pediatrics' },
  pregnancy: { src: 'hi:people/pregnant', label: 'Pregnancy / gynaecology' },
  bone: { src: 'hi:body/bone', label: 'Bone / orthopaedics' },
  ear: { src: 'hi:specialties/ears-nose_and_throat', label: 'Ear, nose, throat' },
  eye: { src: 'hi:body/eye', label: 'Eye' },
  tooth: { src: 'hi:body/tooth', label: 'Dental' },
  skin: { src: 'hi:specialties/dermatology', label: 'Skin' },
  surgery: { src: 'hi:specialties/general-surgery', label: 'Surgery' },
  ultrasound: { src: 'hi:specialties/sonography', label: 'Ultrasound' },
  bed: { src: 'hi:devices/hospitalized', label: 'Ward / bed' },
  vaccine: { src: 'hi:devices/syringe-vaccine', label: 'Vaccination / injection' },
  baby: { src: 'hi:people/baby-0203m', label: 'Newborn / baby' },
  family_planning: { src: 'hi:contraceptives/family-planning', label: 'Family planning' },
  mosquito: { src: 'hi:zoonoses/mosquito', label: 'Malaria / vector-borne' },
  records: { src: 'hi:specialties/medical-records', label: 'Medical records' },
  ambulance: { src: 'hi:vehicles/ambulance', label: 'Ambulance' },
  office: { src: 'hi:people/officer', label: 'Office' },
  store: { src: 'ms:inventory_2', label: 'Store room' },
} as const satisfies Record<string, { src: string; label: string }>;

export type PictogramKey = keyof typeof PICTOGRAMS;

export const PICTOGRAM_KEYS = Object.keys(PICTOGRAMS) as [PictogramKey, ...PictogramKey[]];

export function isPictogramKey(value: string): value is PictogramKey {
  return Object.hasOwn(PICTOGRAMS, value);
}

/** Public URL of a pictogram's SVG (served from each app's /public folder). */
export function pictogramUrl(key: string, base = '/'): string {
  return `${base}pictograms/${isPictogramKey(key) ? key : 'question'}.svg`;
}
