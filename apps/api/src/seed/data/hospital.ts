/**
 * Sadar Hospital, Ramgarh — hospital-level settings.
 *
 * Only facts we have been given are filled in. Unknown values (OPD timings, visiting hours,
 * contact numbers, Google Maps link) are left empty for hospital staff to enter in the
 * admin app, rather than guessed.
 */
export const HOSPITAL = {
  slug: 'sadar-ramgarh',
  name: 'Sadar Hospital, Ramgarh',
  tagline: 'Jharkhand Sarkar',
  /** Green from the Government of Jharkhand emblem (white text on it passes WCAG AA). */
  primaryColor: '#12743b',
  /**
   * Government of Jharkhand emblem, from apps/api/seed-assets. It contains the State Emblem of
   * India, whose use is restricted by law — confirm the hospital is authorised before go-live.
   */
  logoFile: 'branding/jharkhand-emblem-128.webp',
  /** National ambulance number. Replace with the hospital's own emergency line if it has one. */
  emergencyNumber: '108',
  contactNumbers: [{ label: 'Ambulance', number: '108' }],
  address: 'Sadar Hospital, Ramgarh, Jharkhand',
  mapsUrl: null as string | null,
  opdTimings: null as string | null,
  visitingHours: null as string | null,
  timezone: 'Asia/Kolkata',
  enabledModules: {
    journey: true,
    doctors: true,
    facilities: true,
    maps: true,
    helpDesk: true,
    notices: true,
    audio: true,
  },
  supportedApps: {
    scanShare: ['Aarogya Setu'],
    phr: ['ABHA app', 'Aarogya Setu'],
  },
};

export const BUILDING_NAME = 'Sadar Hospital';

/** No floor plans yet — upload them in the admin map editor (see docs/floor-plans.md). */
export const FLOORS = [
  { key: 'G', level: 0, label: 'Ground floor (G)' },
  { key: '1', level: 1, label: 'Pehli manzil (First floor)' },
] as const;
export type FloorKey = (typeof FLOORS)[number]['key'];

/** Notices shown on the home screen; staff add them in the admin app. */
export const NOTICES: { text: string; priority: number }[] = [];
