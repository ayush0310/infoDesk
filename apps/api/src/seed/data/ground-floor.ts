/**
 * Ground floor map data for Sadar Hospital, Ramgarh, taken from the hospital's "Ground Floor" plan
 * (apps/api/seed-assets/floors/ground.webp, rendered from the PDF; IT legend removed).
 *
 * Positions were read off the plan and are stored as % of the image. Only rooms from the room
 * list that clearly appear on the plan get a pin; the rest stay unpinned until staff place them
 * in the admin map editor. Routes follow the plan's wide passages — verify them on site.
 */
import type { LocationType, PictogramKey } from '@infodesk/shared';

export const GROUND_PLAN = { file: 'floors/ground.webp', width: 2000, height: 1852 };

/** Plan coordinates were measured on a 1996 × 1848 view of the image → percent. */
const p = (x: number, y: number): [number, number] => [
  Math.round((x / 1996) * 10000) / 100,
  Math.round((y / 1848) * 10000) / 100,
];

/** Room number → pin. */
export const ROOM_PINS: Record<number, [number, number]> = {
  1: p(645, 1525), // REGISTRAION & ENQUIRY (next to Billing)
  3: p(250, 1520), // Gyane opd
  4: p(410, 1530), // SURGERY OPD
  5: p(330, 1525), // DENTAL OPD
  6: p(270, 1333), // ENT OPD
  7: p(270, 1250), // ORTHO OPD
  8: p(272, 1168), // Medicine opd
  9: p(263, 1085), // NCD OPD
  10: p(258, 1002), // SKIN OPD
  11: p(279, 918), // EMERGENCY DOC.
  12: p(496, 1003), // PLASTER ROOM
  14: p(1448, 1177), // DS OFFICE
  18: p(1232, 1530), // MICRO BIOLOGY
  20: p(1383, 1527), // PATHO
  22: p(842, 1520), // PHARMACY
  23: p(425, 610), // CASUALTY WARD
  29: p(1194, 514), // MALE WARD (middle)
  30: p(1194, 642), // MALE WARD (lower)
  31: p(1818, 521), // FEMALE WARD
  32: p(1036, 1553), // INJECTION / IMMUNIZATION
  35: p(1464, 1057), // ULTRA SOUND
  39: p(1156, 1013), // XRAY (lower)
  40: p(1208, 900), // XRAY (upper)
};

/** Places on the plan that have no room number but matter to patients. */
export interface SeedPlace {
  key: string;
  name: string;
  type: LocationType;
  pictogram: PictogramKey;
  pin: [number, number];
}

export const PLACES: SeedPlace[] = [
  {
    key: 'main-entrance',
    name: 'Mukhya darwaza (Portico)',
    type: 'entrance',
    pictogram: 'entrance',
    pin: p(840, 1730),
  },
  {
    key: 'emergency-entry',
    name: 'Emergency entry',
    type: 'entrance',
    pictogram: 'emergency',
    pin: p(147, 760),
  },
  {
    key: 'opd-waiting',
    name: 'OPD waiting space (baithne ki jagah)',
    type: 'landmark',
    pictogram: 'waiting',
    pin: p(476, 1230),
  },
  {
    // Vitals Room (added Nov 2026): nurses check BP, weight and temperature here before the
    // patient sees the doctor. It was made by partitioning part of the OPD waiting hall, right
    // next to (below) the Plaster Room.
    // - It is a "place", not a numbered room, because it has no room number yet. Once the
    //   hospital gives it one, it can move to rooms.ts.
    // - The floor-plan image still shows the old waiting hall, so the pin is an estimate
    //   (middle of the strip under the Plaster Room). Verify on site; fix in the admin Map editor.
    // - The journey's "vitals" step (flows.ts) points here using this key.
    key: 'vitals-room',
    name: 'Vitals Room (BP, wajan, bukhar jaanch)',
    type: 'room',
    pictogram: 'vitals',
    pin: p(496, 1085),
  },
  {
    // ABHA help desk: Counter No. 5, at the main entrance (told by the hospital, Nov 2026).
    // - Type 'counter', not 'help_desk', so the general "Madad chahiye" button doesn't send
    //   every patient here; this counter is only for making ABHA.
    // - Pin is an estimate (just inside the portico, on the wide verandah), because the plan
    //   doesn't show the counter. Verify on site; fix in the admin Map editor.
    // - The ABHA module's "desk" step (flows.ts) points here using this key.
    key: 'abha-desk',
    name: 'ABHA help desk (Counter No. 5)',
    type: 'counter',
    pictogram: 'abha',
    pin: p(840, 1640),
  },
  {
    key: 'queue-space',
    name: 'Line lagane ki jagah (Queuing space)',
    type: 'landmark',
    pictogram: 'waiting',
    pin: p(727, 1490),
  },
  {
    key: 'gents-toilet',
    name: 'Gents toilet',
    type: 'washroom',
    pictogram: 'washroom',
    pin: p(1400, 1295),
  },
  {
    key: 'ladies-toilet',
    name: 'Ladies toilet',
    type: 'washroom',
    pictogram: 'washroom',
    pin: p(1400, 1352),
  },
  {
    key: 'stairs-up',
    name: 'Seedhi (upar jaane ke liye)',
    type: 'stairs',
    pictogram: 'stairs',
    pin: p(853, 740),
  },
  {
    key: 'ramp-up',
    name: 'Ramp (upar jaane ke liye)',
    type: 'landmark',
    pictogram: 'wheelchair',
    pin: p(630, 770),
  },
];

/** Where routes start or end: a room number or a place key. */
type End = number | string;

export interface SeedRoute {
  from: End;
  to: End;
  points: [number, number][];
  directions: string;
}

// Shared corridor points (see the plan's "WIDE PASSAGE" labels).
const PORTICO = p(840, 1730);
const VERANDAH_EXIT = p(727, 1700);
const MAIN_PASSAGE_W = p(727, 1415); // bottom wide passage, by the queuing space
const OPD_PASSAGE_S = p(380, 1415); // left vertical passage beside the OPD rooms
const OPD_PASSAGE_N = p(380, 880);
const EAST_PASSAGE_S = p(1325, 1415); // passage between Physiotherapy and Ultrasound blocks
const EAST_PASSAGE_N = p(1325, 860);

const fromEntrance = [PORTICO, VERANDAH_EXIT, MAIN_PASSAGE_W];
const ENTER =
  'Mukhya darwaze se andar aakar baayein (left) taraf, line lagane ki jagah se corridor mein jaayein.';

export const ROUTES: SeedRoute[] = [
  {
    from: 'main-entrance',
    to: 1,
    points: [...fromEntrance, p(645, 1415), p(645, 1525)],
    directions: `${ENTER} Baayein mudein — pehla counter Registration & Enquiry hai, Billing uske bagal mein.`,
  },
  {
    from: 'main-entrance',
    to: 22,
    points: [...fromEntrance, p(842, 1415), p(842, 1520)],
    directions: `${ENTER} Daayein mudein — Pharmacy (Dawai) pehla bada kamra hai.`,
  },
  {
    from: 'main-entrance',
    to: 32,
    points: [...fromEntrance, p(1036, 1415), p(1036, 1553)],
    directions: `${ENTER} Daayein mudein — Pharmacy aur First Aid ke baad Injection / Immunization.`,
  },
  {
    from: 'main-entrance',
    to: 20,
    points: [...fromEntrance, p(1383, 1415), p(1383, 1527)],
    directions: `${ENTER} Daayein mudein, corridor mein seedha chalein — Patho lagbhag aakhir mein, daayein haath pe.`,
  },
  {
    from: 'main-entrance',
    to: 3,
    points: [...fromEntrance, p(250, 1415), p(250, 1520)],
    directions: `${ENTER} Baayein mudein, seedha corridor ke aakhir tak — Gyane OPD aakhri kamra hai.`,
  },
  {
    from: 'main-entrance',
    to: 5,
    points: [...fromEntrance, p(330, 1415), p(330, 1525)],
    directions: `${ENTER} Baayein mudein — Family Planning aur Surgery OPD ke baad Dental OPD.`,
  },
  {
    from: 'main-entrance',
    to: 4,
    points: [...fromEntrance, p(410, 1415), p(410, 1530)],
    directions: `${ENTER} Baayein mudein — Billing aur Family Planning ke baad Surgery OPD.`,
  },
  {
    from: 'main-entrance',
    to: 'opd-waiting',
    points: [...fromEntrance, p(476, 1415), p(476, 1230)],
    directions: `${ENTER} Baayein mudein, phir daayein — OPD waiting space, OPD kamron ke saamne.`,
  },
  {
    from: 'main-entrance',
    to: 6,
    points: [...fromEntrance, OPD_PASSAGE_S, p(380, 1333), p(270, 1333)],
    directions: `${ENTER} Baayein mudein, phir OPD wale corridor mein daayein (upar) mudein. Pehla kamra baayein haath pe ENT OPD.`,
  },
  {
    from: 'main-entrance',
    to: 7,
    points: [...fromEntrance, OPD_PASSAGE_S, p(380, 1250), p(270, 1250)],
    directions: `${ENTER} Baayein mudein, phir OPD wale corridor mein upar jaayein. ENT ke baad Ortho OPD, baayein haath pe.`,
  },
  {
    from: 'main-entrance',
    to: 8,
    points: [...fromEntrance, OPD_PASSAGE_S, p(380, 1168), p(272, 1168)],
    directions: `${ENTER} Baayein mudein, phir OPD wale corridor mein upar jaayein. ENT aur Ortho ke baad Medicine OPD, baayein haath pe.`,
  },
  {
    from: 'main-entrance',
    to: 9,
    points: [...fromEntrance, OPD_PASSAGE_S, p(380, 1085), p(263, 1085)],
    directions: `${ENTER} Baayein mudein, phir OPD wale corridor mein upar jaayein. Medicine OPD ke baad NCD OPD, baayein haath pe.`,
  },
  {
    from: 'main-entrance',
    to: 10,
    points: [...fromEntrance, OPD_PASSAGE_S, p(380, 1002), p(258, 1002)],
    directions: `${ENTER} Baayein mudein, phir OPD wale corridor mein upar jaayein. NCD OPD ke baad Skin OPD, baayein haath pe.`,
  },
  {
    from: 'main-entrance',
    to: 11,
    points: [...fromEntrance, OPD_PASSAGE_S, p(380, 918), p(279, 918)],
    directions: `${ENTER} Baayein mudein, OPD wale corridor ke aakhir tak jaayein. Emergency Doctor baayein haath pe.`,
  },
  {
    from: 'main-entrance',
    to: 12,
    points: [...fromEntrance, OPD_PASSAGE_S, p(380, 1003), p(496, 1003)],
    directions: `${ENTER} Baayein mudein, phir OPD wale corridor mein upar jaayein. Plaster Room daayein haath pe (Skin OPD ke saamne).`,
  },
  {
    from: 'main-entrance',
    to: 40,
    points: [...fromEntrance, EAST_PASSAGE_S, EAST_PASSAGE_N, p(1208, 860), p(1208, 900)],
    directions: `${ENTER} Daayein mudein, Patho se pehle baayein (upar) wale corridor mein jaayein. Upar pahunch kar baayein — X-ray.`,
  },
  {
    from: 'main-entrance',
    to: 35,
    points: [...fromEntrance, EAST_PASSAGE_S, p(1325, 1057), p(1464, 1057)],
    directions: `${ENTER} Daayein mudein, Patho se pehle baayein (upar) wale corridor mein jaayein. Daayein haath pe Ultrasound.`,
  },
  {
    from: 'main-entrance',
    to: 'gents-toilet',
    points: [...fromEntrance, EAST_PASSAGE_S, p(1325, 1295), p(1400, 1295)],
    directions: `${ENTER} Daayein mudein, Patho se pehle baayein (upar) wale corridor mein jaayein. Daayein haath pe Gents toilet.`,
  },
  {
    from: 'main-entrance',
    to: 'ladies-toilet',
    points: [...fromEntrance, EAST_PASSAGE_S, p(1325, 1352), p(1400, 1352)],
    directions: `${ENTER} Daayein mudein, Patho se pehle baayein (upar) wale corridor mein jaayein. Pehla darwaza daayein — Ladies toilet.`,
  },
  {
    from: 'main-entrance',
    to: 'stairs-up',
    points: [
      ...fromEntrance,
      OPD_PASSAGE_S,
      OPD_PASSAGE_N,
      p(530, 880),
      p(530, 850),
      p(853, 850),
      p(853, 740),
    ],
    directions: `${ENTER} Baayein mudein, OPD wale corridor ke aakhir tak jaayein, phir daayein. Seedhi ('UP') baayein haath pe.`,
  },
  {
    from: 'main-entrance',
    to: 'ramp-up',
    points: [
      ...fromEntrance,
      OPD_PASSAGE_S,
      OPD_PASSAGE_N,
      p(530, 880),
      p(530, 850),
      p(630, 850),
      p(630, 770),
    ],
    directions: `${ENTER} Baayein mudein, OPD wale corridor ke aakhir tak jaayein, phir daayein. Ramp baayein haath pe (wheelchair ke liye).`,
  },
  // Journey hand-offs: Registration/Billing (Room 1) → X-ray / Ultrasound, and back to Pharmacy
  {
    from: 1,
    to: 40,
    points: [
      p(645, 1525),
      p(645, 1415),
      EAST_PASSAGE_S,
      EAST_PASSAGE_N,
      p(1208, 860),
      p(1208, 900),
    ],
    directions:
      'Counter se nikal kar corridor mein daayein mudein. Patho se pehle baayein (upar) wale corridor mein jaayein. Upar pahunch kar baayein — X-ray.',
  },
  {
    from: 1,
    to: 35,
    points: [p(645, 1525), p(645, 1415), EAST_PASSAGE_S, p(1325, 1057), p(1464, 1057)],
    directions:
      'Counter se nikal kar corridor mein daayein mudein. Patho se pehle baayein (upar) wale corridor mein jaayein. Daayein haath pe Ultrasound.',
  },
  {
    from: 40,
    to: 22,
    points: [
      p(1208, 900),
      p(1208, 860),
      EAST_PASSAGE_N,
      EAST_PASSAGE_S,
      p(842, 1415),
      p(842, 1520),
    ],
    directions:
      'X-ray se nikal kar daayein, phir neeche wale corridor mein jaayein. Neeche pahunch kar daayein mudein — Pharmacy baayein haath pe.',
  },
  {
    from: 35,
    to: 22,
    points: [p(1464, 1057), p(1325, 1057), EAST_PASSAGE_S, p(842, 1415), p(842, 1520)],
    directions:
      'Ultrasound se nikal kar neeche wale corridor mein jaayein. Neeche pahunch kar daayein mudein — Pharmacy baayein haath pe.',
  },
  // --- ABHA help desk route ---
  // A few steps from the main door, so the route is short: from the portico onto the verandah.
  {
    from: 'main-entrance',
    to: 'abha-desk',
    points: [PORTICO, p(840, 1640)],
    directions:
      'Mukhya darwaze (Portico) pe hi, andar aate hi Counter No. 5 — ABHA help desk. Board dekhein ya staff se poochhein.',
  },
  // --- Vitals Room routes ---
  // Both go up the OPD corridor (left wide passage) and turn right into the Vitals Room at the
  // Plaster Room's level. Assumes the door faces the OPD corridor — check on site.
  //
  // From the main entrance: used when the patient opens the Vitals step directly (e.g. by
  // scanning a QR code) and the app doesn't know where they are.
  {
    from: 'main-entrance',
    to: 'vitals-room',
    points: [...fromEntrance, OPD_PASSAGE_S, p(380, 1085), p(496, 1085)],
    directions: `${ENTER} Baayein mudein, phir OPD wale corridor mein upar jaayein. Vitals Room daayein haath pe, Plaster Room ke theek neeche (waiting hall ka hissa).`,
  },
  // From Registration (room 1): the normal journey. After the Registration step the app treats
  // the patient as standing at room 1, so this route is the one they see.
  {
    from: 1,
    to: 'vitals-room',
    points: [p(645, 1525), p(645, 1415), OPD_PASSAGE_S, p(380, 1085), p(496, 1085)],
    directions:
      'Counter se nikal kar corridor mein baayein mudein, phir OPD wale corridor mein upar jaayein. Vitals Room daayein haath pe, Plaster Room ke theek neeche (waiting hall ka hissa).',
  },
];
