/**
 * Sadar Hospital, Ramgarh — rooms, departments and facilities.
 *
 * Source: "Sadar Hospital, Ramgarh - Room & Department List" (room no., department, floor).
 * Names are kept exactly as on that list (they should match door signage); Hinglish
 * explanations go in `description`. Map positions are unknown, so no pins are seeded — staff
 * place them in the admin map editor once floor plans are uploaded.
 *
 * `isPublic: false` = staff-only room: kept so the admin list is complete, hidden from patients.
 */
import type { FacilityCategory, LocationType, PictogramKey } from '@infodesk/shared';
import type { FloorKey } from './hospital.js';

export interface SeedRoom {
  number: string;
  name: string;
  floor: FloorKey;
  type: LocationType;
  pictogram: PictogramKey;
  isPublic: boolean;
  description?: string;
}

type Row = [number, string, LocationType, PictogramKey, boolean, string?];

const room =
  (floor: FloorKey) =>
  ([number, name, type, pictogram, isPublic, description]: Row): SeedRoom => ({
    number: String(number),
    name,
    floor,
    type,
    pictogram,
    isPublic,
    ...(description ? { description } : {}),
  });

const PUBLIC = true;
const STAFF = false;

const GROUND: Row[] = [
  [
    1,
    'Reception & Billing Room',
    'help_desk',
    'registration',
    PUBLIC,
    'Registration, poochtaachh (enquiry) aur test ka paisa yahan',
  ],
  [
    2,
    'Oncology / Gastroenterology OPD',
    'opd',
    'doctor',
    PUBLIC,
    'Cancer aur pet ki bimari ke doctor',
  ],
  [3, 'Obstetrics and Gynecology OPD', 'opd', 'pregnancy', PUBLIC, 'Mahila rog aur garbhavastha'],
  [4, 'Surgery OPD', 'opd', 'surgery', PUBLIC, 'Operation / sarjari ke doctor'],
  [5, 'Dental OPD', 'opd', 'tooth', PUBLIC, 'Daant ke doctor'],
  [6, 'ENT OPD', 'opd', 'ear', PUBLIC, 'Naak, kaan, gala'],
  [7, 'Orthopedics OPD', 'opd', 'bone', PUBLIC, 'Haddi rog'],
  [8, 'Medicine OPD', 'opd', 'general_medicine', PUBLIC, 'Samanya rog (bukhar, khansi, BP, sugar)'],
  [9, 'NCD Clinic', 'opd', 'vitals', PUBLIC, 'BP, sugar jaisi lambi bimariyon ki jaanch'],
  [10, 'Skin OPD / Urology OPD', 'opd', 'skin', PUBLIC, 'Twacha rog / peshab ki bimari'],
  [11, 'Emergency Doctor', 'room', 'emergency', PUBLIC],
  [12, 'Plaster Room', 'room', 'bone', PUBLIC, 'Haddi tootne pe plaster'],
  [13, 'Mamta Bahan Call Centre', 'room', 'ambulance', STAFF],
  [14, 'DS Office', 'room', 'office', STAFF],
  [15, 'DS Office', 'room', 'office', STAFF],
  [16, 'DS Office', 'room', 'office', STAFF],
  [17, 'ICTC / LAC Room', 'room', 'test_tube', PUBLIC, 'Jaanch aur salah (counselling)'],
  [18, 'Micro Biology', 'lab', 'test_tube', STAFF],
  [19, 'Store Room', 'other', 'store', STAFF],
  [20, 'Pathology', 'lab', 'test_tube', PUBLIC, 'Lab'],
  [
    21,
    'Blood Sample Collection Centre',
    'lab',
    'test_tube',
    PUBLIC,
    'Khoon / peshab ka sample yahan dein',
  ],
  [22, 'Pharmacy', 'pharmacy', 'pharmacy', PUBLIC, 'Dawai counter'],
  [23, 'Casualty Emergency Ward', 'room', 'emergency', PUBLIC],
  [24, 'Accidental Emergency Room', 'room', 'emergency', PUBLIC, 'Durghatna (accident) emergency'],
  [25, 'Emergency Reception', 'counter', 'emergency', PUBLIC],
  [26, 'Panel Room', 'other', 'store', STAFF],
  [27, 'Store Room', 'other', 'store', STAFF],
  [28, 'Store Room', 'other', 'store', STAFF],
  [29, 'Male Ward', 'room', 'bed', PUBLIC, 'Purush ward'],
  [30, 'Male Ward', 'room', 'bed', PUBLIC, 'Purush ward'],
  [31, 'Female Ward', 'room', 'bed', PUBLIC, 'Mahila ward'],
  [32, 'Vaccination Centre', 'room', 'vaccine', PUBLIC, 'Teeka (tika) lagta hai'],
  [33, 'Server Room', 'other', 'store', STAFF],
  [34, 'UPS Room', 'other', 'store', STAFF],
  [35, 'Ultrasound', 'radiology', 'ultrasound', PUBLIC, 'USG jaanch'],
  [36, 'Care Team Office', 'room', 'office', STAFF],
  [37, 'Ayushman Kiosk', 'counter', 'help_desk', PUBLIC, 'Ayushman card ki jaankari'],
  [38, 'Audiometry', 'room', 'ear', PUBLIC, 'Sunne ki jaanch'],
  [39, 'X-Ray Scanning Room', 'radiology', 'xray', PUBLIC],
  [40, 'X-Ray', 'radiology', 'xray', PUBLIC, 'X-ray jaanch'],
];

const FIRST: Row[] = [
  [42, 'Maternal / Gynae O.T', 'room', 'surgery', STAFF],
  [43, 'Sterilization Room', 'room', 'store', STAFF],
  [44, 'Anaesthesia Doctor Rest Room', 'room', 'office', STAFF],
  [45, 'Nurses Room', 'room', 'office', STAFF],
  [46, 'Pre-OP Room', 'room', 'surgery', STAFF],
  [47, 'Post Operative Care Room / Labour Room', 'room', 'bed', STAFF],
  [48, 'Pre-operative Room', 'room', 'surgery', STAFF],
  [49, 'Store Room', 'other', 'store', STAFF],
  [52, 'Doctors Room', 'room', 'office', STAFF],
  [53, 'Recovery Room', 'room', 'bed', STAFF],
  [54, 'Store Room', 'other', 'store', STAFF],
  [55, 'Changing Room', 'room', 'store', STAFF],
  [56, 'Sterilization Room', 'room', 'store', STAFF],
  [57, 'Sterilization Room', 'room', 'store', STAFF],
  [58, 'Sterilization Room', 'room', 'store', STAFF],
  [63, 'Refraction Room', 'room', 'eye', PUBLIC, 'Chashme ke number ki jaanch'],
  [64, 'Eye OPD', 'opd', 'eye', PUBLIC, 'Aankh ke doctor'],
  [
    65,
    'MTC',
    'room',
    'child',
    PUBLIC,
    'Kuposhit bachchon ka ilaaj (Malnutrition Treatment Centre)',
  ],
  [68, 'Pantry Room', 'other', 'store', STAFF],
  [69, 'Child Screening Room', 'room', 'child', PUBLIC, 'Bachchon ki jaanch'],
  [
    70,
    'MTC',
    'room',
    'child',
    PUBLIC,
    'Kuposhit bachchon ka ilaaj (Malnutrition Treatment Centre)',
  ],
  [71, 'Medical Records Room', 'room', 'records', PUBLIC, 'Purane record / kagaz'],
  [72, 'Post Operative Ward', 'room', 'bed', PUBLIC, 'Operation ke baad ka ward'],
  [73, 'Doctor Room', 'room', 'office', STAFF],
  [74, 'Store Room', 'other', 'store', STAFF],
  [75, 'Family Planning Room', 'room', 'family_planning', PUBLIC, 'Parivar niyojan'],
  [76, 'Pedia OPD', 'opd', 'child', PUBLIC, 'Bachchon ke doctor'],
  [
    77,
    'Malaria / Vector-Borne Disease OPD / Filaria',
    'opd',
    'mosquito',
    PUBLIC,
    'Malaria, filaria, machchhar se hone wali bimari',
  ],
  [78, "Hospital Manager's Room", 'room', 'office', STAFF],
  [79, 'Doctors Rest room', 'room', 'office', STAFF],
  [80, 'Playing Area Room', 'room', 'child', PUBLIC, 'Bachchon ke khelne ki jagah'],
  [82, 'POCSO Counselor', 'room', 'office', STAFF],
  [83, 'Nurses Duty Room', 'room', 'office', STAFF],
  [85, 'Store Room', 'other', 'store', STAFF],
  [86, 'SNCU', 'room', 'baby', PUBLIC, 'Navjaat shishu (naye bachche) ki dekhbhaal'],
  [87, 'Ancillary Room', 'other', 'store', STAFF],
  [
    88,
    'Day Care Centre (Thalassemia, Sickle Cell, Anemia & Haemophilia)',
    'room',
    'blood_bank',
    PUBLIC,
    'Khoon ki bimariyon ka din mein ilaaj',
  ],
  [89, 'SNCU', 'room', 'baby', PUBLIC, 'Navjaat shishu (naye bachche) ki dekhbhaal'],
  [100, 'Store Room', 'other', 'store', STAFF],
  [101, 'Breast Feeding Room', 'room', 'baby', PUBLIC, 'Maa ke liye stanpaan ki jagah'],
  [107, 'Post Operative Ward', 'room', 'bed', PUBLIC, 'Operation ke baad ka ward'],
  [109, 'Post Operative Ward', 'room', 'bed', PUBLIC, 'Operation ke baad ka ward'],
  [110, 'Post Operative Ward', 'room', 'bed', PUBLIC, 'Operation ke baad ka ward'],
];

export const ROOMS: SeedRoom[] = [...GROUND.map(room('G')), ...FIRST.map(room('1'))];

/** Seed key for a room, used to link flows/facilities/departments: "room-22". */
export const roomKey = (n: number | string) => `room-${n}`;

export interface SeedDepartment {
  key: string;
  name: string;
  pictogram: PictogramKey;
  room: number;
}

/** One department per OPD room. */
export const DEPARTMENTS: SeedDepartment[] = [
  { key: 'medicine', name: 'Medicine (Samanya rog)', pictogram: 'general_medicine', room: 8 },
  { key: 'pediatrics', name: 'Bachchon ke doctor (Pedia)', pictogram: 'child', room: 76 },
  { key: 'obgyn', name: 'Mahila rog (Obstetrics & Gynecology)', pictogram: 'pregnancy', room: 3 },
  { key: 'surgery', name: 'Surgery (Operation)', pictogram: 'surgery', room: 4 },
  { key: 'orthopedics', name: 'Haddi rog (Orthopedics)', pictogram: 'bone', room: 7 },
  { key: 'ent', name: 'Naak, kaan, gala (ENT)', pictogram: 'ear', room: 6 },
  { key: 'eye', name: 'Aankh (Eye)', pictogram: 'eye', room: 64 },
  { key: 'dental', name: 'Daant (Dental)', pictogram: 'tooth', room: 5 },
  {
    key: 'skin-urology',
    name: 'Twacha / Peshab rog (Skin / Urology)',
    pictogram: 'skin',
    room: 10,
  },
  {
    key: 'oncology-gastro',
    name: 'Cancer / Pet rog (Oncology / Gastro)',
    pictogram: 'doctor',
    room: 2,
  },
  { key: 'ncd', name: 'NCD Clinic (BP, sugar)', pictogram: 'vitals', room: 9 },
  { key: 'vector-borne', name: 'Malaria / Filaria OPD', pictogram: 'mosquito', room: 77 },
];

export interface SeedFacility {
  category: FacilityCategory;
  room: number;
  /** Defaults to the room name. */
  name?: string;
}

/** Patient-facing facilities, each pointing at its room. Timings unknown → left empty. */
export const FACILITIES: SeedFacility[] = [
  { category: 'emergency', room: 25 },
  { category: 'emergency', room: 11 },
  { category: 'emergency', room: 23 },
  { category: 'emergency', room: 24 },
  { category: 'diagnostics', room: 21 },
  { category: 'diagnostics', room: 20 },
  { category: 'diagnostics', room: 40 },
  { category: 'diagnostics', room: 35 },
  { category: 'diagnostics', room: 38 },
  { category: 'diagnostics', room: 63 },
  { category: 'diagnostics', room: 17 },
  { category: 'medicines', room: 22 },
  { category: 'counters', room: 1 },
  { category: 'counters', room: 37 },
  { category: 'counters', room: 71 },
  { category: 'mother_child', room: 32 },
  { category: 'mother_child', room: 75 },
  { category: 'mother_child', room: 101 },
  { category: 'mother_child', room: 86, name: 'SNCU (Rooms 86, 89)' },
  { category: 'mother_child', room: 65, name: 'MTC (Rooms 65, 70)' },
  { category: 'mother_child', room: 69 },
  { category: 'mother_child', room: 80 },
  { category: 'mother_child', room: 88 },
  { category: 'wards', room: 29, name: 'Male Ward (Rooms 29, 30)' },
  { category: 'wards', room: 31 },
  { category: 'wards', room: 72, name: 'Post Operative Ward (Rooms 72, 107, 109, 110)' },
];
