/**
 * SAMPLE doctors for development and automated tests ONLY.
 *
 * We have no real doctor list for Sadar Hospital, Ramgarh yet, so these are clearly labelled
 * placeholders. They are only seeded with `npm run db:seed -- --sample-doctors` and must never be
 * loaded into a production database — patients would see doctors who don't exist.
 */
export interface SeedDoctor {
  name: string;
  specialization: string;
  department: string;
  room: number;
  weekdays: number[];
  start: string;
  end: string;
  /** Leave starting today (hospital timezone) for N days, so "on leave" can be tested. */
  leaveDaysFromToday?: number;
}

const MON_SAT = [1, 2, 3, 4, 5, 6];

export const SAMPLE_DOCTORS: SeedDoctor[] = [
  {
    name: 'Sample Doctor A (Medicine)',
    specialization: 'Medicine',
    department: 'medicine',
    room: 8,
    weekdays: MON_SAT,
    start: '09:00',
    end: '14:00',
  },
  {
    name: 'Sample Doctor B (Medicine)',
    specialization: 'Medicine',
    department: 'medicine',
    room: 8,
    weekdays: MON_SAT,
    start: '09:00',
    end: '13:00',
    leaveDaysFromToday: 2,
  },
  {
    name: 'Sample Doctor C (Pedia)',
    specialization: 'Bachchon ke doctor',
    department: 'pediatrics',
    room: 76,
    weekdays: MON_SAT,
    start: '09:00',
    end: '14:00',
  },
  {
    name: 'Sample Doctor D (Gynae)',
    specialization: 'Mahila rog',
    department: 'obgyn',
    room: 3,
    weekdays: MON_SAT,
    start: '09:00',
    end: '14:00',
  },
  {
    name: 'Sample Doctor E (Ortho)',
    specialization: 'Haddi rog',
    department: 'orthopedics',
    room: 7,
    weekdays: [1, 3, 5],
    start: '09:00',
    end: '13:00',
  },
  {
    name: 'Sample Doctor F (ENT)',
    specialization: 'Naak, kaan, gala',
    department: 'ent',
    room: 6,
    weekdays: [2, 4, 6],
    start: '09:00',
    end: '14:00',
  },
  {
    name: 'Sample Doctor G (Eye)',
    specialization: 'Aankh',
    department: 'eye',
    room: 64,
    weekdays: [1, 2, 3, 4, 5],
    start: '09:00',
    end: '14:00',
  },
  {
    name: 'Sample Doctor H (Dental)',
    specialization: 'Daant',
    department: 'dental',
    room: 5,
    weekdays: MON_SAT,
    start: '09:00',
    end: '13:00',
  },
  {
    name: 'Sample Doctor I (Surgery)',
    specialization: 'Surgery',
    department: 'surgery',
    room: 4,
    weekdays: [2, 4, 6],
    start: '10:00',
    end: '14:00',
  },
];
