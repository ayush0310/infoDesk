/**
 * Default patient journey and reusable modules, in Hinglish (Roman script).
 *
 * Conventions
 * - A `step` has one outgoing edge (shown as "Aage badhein"); its label is optional.
 * - A `question` has two or more labelled edges (answer buttons).
 * - A `module_ref` runs the referenced module, then continues along its single outgoing edge.
 * - An `end` inside a module returns to the caller; an `end` in a journey is the finish screen.
 * - Body text may use {scanShareApps} and {phrApps}; these come from hospital settings.
 */
import type { EdgeTone, NodeType, PictogramKey } from '@infodesk/shared';

export interface SeedNode {
  key: string;
  type: NodeType;
  title: string;
  body?: string;
  pictogram?: PictogramKey;
  /**
   * The "Kahan jaana hai" destination: a room number (rooms.ts) or a place key (ground-floor.ts
   * PLACES, for rooms without a number). Omit when the place isn't known yet.
   */
  room?: number | string;
  links?: { label: string; url: string }[];
  /** For module_ref nodes: key of the module flow. */
  module?: string;
}

export interface SeedEdge {
  from: string;
  to: string;
  label?: string;
  pictogram?: PictogramKey;
  tone?: EdgeTone;
}

export interface SeedFlow {
  key: string;
  kind: 'journey' | 'module';
  name: string;
  description?: string;
  isDefault?: boolean;
  start: string;
  nodes: SeedNode[];
  edges: SeedEdge[];
}

const YES = { label: 'Haan', pictogram: 'yes', tone: 'yes' } as const;
const NO = { label: 'Nahi', pictogram: 'no', tone: 'no' } as const;

export const ABHA_CREATION: SeedFlow = {
  key: 'abha-creation',
  kind: 'module',
  name: 'ABHA banana',
  description:
    'ABHA (health ID) Aarogya Setu 2.0 app se khud banayein ya ABHA help desk se banwayein.',
  start: 'how',
  nodes: [
    {
      key: 'how',
      type: 'question',
      title: 'ABHA kaise banayein?',
      body: 'ABHA aapka 14 ank ka health ID number hai. Phone mein Aarogya Setu 2.0 app se khud bana sakte hain, ya mukhya darwaze pe Counter No. 5 (ABHA help desk) madad karega.',
      pictogram: 'abha',
    },
    // Self-service ABHA: the hospital makes ABHA through the Aarogya Setu 2.0 app (not the ABHA
    // website), so these steps name that app.
    {
      key: 'self-open',
      type: 'step',
      title: 'Aarogya Setu 2.0 app kholein',
      body: 'Phone mein Aarogya Setu 2.0 app kholein. App nahi hai to Play Store se download karein.',
      pictogram: 'phone_app',
    },
    {
      key: 'self-otp',
      type: 'step',
      title: 'Aadhaar ya mobile number daalein',
      body: 'App mein ABHA banane ka option chunein. Aadhaar ya mobile number daalein; Aadhaar se jude mobile pe OTP aayega. OTP daalein.',
      pictogram: 'phone_app',
    },
    {
      key: 'self-create',
      type: 'step',
      title: 'ABHA address banayein',
      body: 'Apna ABHA address chunein (jaise naam@abdm). App se ABHA card download kar lein.',
      pictogram: 'abha',
    },
    {
      key: 'desk',
      type: 'step',
      title: 'ABHA help desk jaayein',
      body: 'Mukhya darwaze pe Counter No. 5 pe jaayein. Aadhaar card aur mobile phone saath rakhein. Staff aapka ABHA bana denge.',
      pictogram: 'help_desk',
      room: 'abha-desk', // place key from ground-floor.ts: Counter No. 5 at the main entrance
    },
    { key: 'done', type: 'end', title: 'ABHA taiyaar hai' },
  ],
  edges: [
    {
      from: 'how',
      to: 'self-open',
      label: 'Khud banayein (Aarogya Setu 2.0 app se)',
      pictogram: 'phone_app',
      tone: 'neutral',
    },
    {
      from: 'how',
      to: 'desk',
      label: 'ABHA help desk jaayein',
      pictogram: 'help_desk',
      tone: 'neutral',
    },
    { from: 'self-open', to: 'self-otp' },
    { from: 'self-otp', to: 'self-create' },
    { from: 'self-create', to: 'done' },
    { from: 'desk', to: 'done' },
  ],
};

export const SCAN_SHARE: SeedFlow = {
  key: 'scan-share',
  kind: 'module',
  name: 'Scan & Share',
  description: 'App se QR scan karke profile share karein aur token number paayein.',
  start: 'open-app',
  nodes: [
    {
      key: 'open-app',
      type: 'step',
      title: '{scanShareApps} app kholein',
      body: 'Phone mein {scanShareApps} app kholein aur ABHA se login karein.',
      pictogram: 'phone_app',
    },
    {
      key: 'scan',
      type: 'step',
      title: 'Scan & Share QR scan karein',
      body: "Hospital mein lage 'Scan & Share' QR board ko app se scan karein. Board na mile to staff se poochhein.",
      pictogram: 'scan_qr',
    },
    {
      key: 'share',
      type: 'step',
      title: 'Profile share karein',
      body: "App mein 'Share' dabayein. Aapki jaankari hospital tak pahunch jaayegi.",
      pictogram: 'share',
    },
    {
      key: 'token',
      type: 'step',
      title: 'Token number dekhein',
      body: 'App mein token number aa jaayega. Ise yaad rakhein ya screenshot le lein. Iske baad Registration counter jaana hai.',
      pictogram: 'token',
    },
    { key: 'done', type: 'end', title: 'Token mil gaya' },
  ],
  edges: [
    { from: 'open-app', to: 'scan' },
    { from: 'scan', to: 'share' },
    { from: 'share', to: 'token' },
    { from: 'token', to: 'done' },
  ],
};

export const PAYMENT: SeedFlow = {
  key: 'payment',
  kind: 'module',
  name: 'Test ka paisa dena',
  description: 'Cash, UPI ya ABDM Scan & Pay se test ka paisa dein.',
  start: 'choose',
  nodes: [
    {
      key: 'choose',
      type: 'question',
      title: 'Test ka paisa kaise denge?',
      body: 'Teen tareeke hain. Ek chunein.',
      pictogram: 'billing',
    },
    {
      key: 'cash',
      type: 'step',
      title: 'Billing counter pe cash dein',
      body: 'Apni OPD parchi dikhayein. Doctor ne HMIS mein jo tests darj kiye hain, unka bill banega. Cash dein aur chhapi hui raseed lein. Raseed test counter pe dikhani hai.',
      pictogram: 'cash',
      room: 1,
    },
    {
      key: 'upi',
      type: 'step',
      title: 'Billing counter pe UPI se dein',
      body: 'Apni OPD parchi dikhayein. Doctor ne HMIS mein jo tests darj kiye hain, unka bill banega. Counter pe lage QR se UPI payment karein aur chhapi hui raseed lein. Raseed test counter pe dikhani hai.',
      pictogram: 'upi',
      room: 1,
    },
    {
      key: 'sp-open',
      type: 'step',
      title: '{phrApps} app kholein',
      body: 'Phone mein {phrApps} app kholein.',
      pictogram: 'phone_app',
    },
    {
      key: 'sp-scan',
      type: 'step',
      title: 'Scan & Pay QR scan karein',
      body: "Billing ke paas lage 'Scan & Pay' QR board ko app se scan karein. Board na mile to staff se poochhein.",
      pictogram: 'scan_qr',
    },
    {
      key: 'sp-pay',
      type: 'step',
      title: 'Bill dekhein, UPI se paisa dein',
      body: 'App mein doctor ke HMIS mein darj kiye tests ka bill dikhega. UPI se payment karein.',
      pictogram: 'upi',
    },
    {
      key: 'sp-invoice',
      type: 'step',
      title: 'Invoice sambhal kar rakhein',
      body: 'Payment ke baad invoice app mein aa jaayega. Ise Lab, X-ray ya Ultrasound counter pe dikhayein.',
      pictogram: 'invoice',
    },
    {
      key: 'sp-check',
      type: 'question',
      title: 'Kya payment ho gaya?',
      body: 'App mein invoice dikh raha hai?',
      pictogram: 'question',
    },
    {
      key: 'sp-problem',
      type: 'question',
      title: 'Payment mein dikkat?',
      body: 'Payment fail hua to counter pe ya app mein dobara karein. Paisa kat gaya par staff ko nahi dikh raha, to Help desk jaayein. Bina jaanch ke dobara paisa na dein.',
      pictogram: 'warning',
    },
    {
      key: 'sp-helpdesk',
      type: 'step',
      title: 'Help desk jaayein',
      body: 'Phone mein payment ka message dikhayein. Staff jaanch karke batayenge. Help desk na mile to Reception & Billing (Kamra 1) pe poochhein.',
      pictogram: 'help_desk',
    },
    { key: 'done', type: 'end', title: 'Payment ho gaya' },
  ],
  edges: [
    { from: 'choose', to: 'cash', label: 'Cash', pictogram: 'cash', tone: 'neutral' },
    { from: 'choose', to: 'upi', label: 'UPI (counter pe)', pictogram: 'upi', tone: 'neutral' },
    {
      from: 'choose',
      to: 'sp-open',
      label: 'ABDM Scan & Pay (app se)',
      pictogram: 'scan_qr',
      tone: 'neutral',
    },
    { from: 'cash', to: 'done' },
    { from: 'upi', to: 'done' },
    { from: 'sp-open', to: 'sp-scan' },
    { from: 'sp-scan', to: 'sp-pay' },
    { from: 'sp-pay', to: 'sp-invoice' },
    { from: 'sp-invoice', to: 'sp-check' },
    { from: 'sp-check', to: 'done', ...YES },
    { from: 'sp-check', to: 'sp-problem', ...NO },
    {
      from: 'sp-problem',
      to: 'cash',
      label: 'Counter pe cash dein',
      pictogram: 'cash',
      tone: 'neutral',
    },
    {
      from: 'sp-problem',
      to: 'upi',
      label: 'Counter pe UPI dein',
      pictogram: 'upi',
      tone: 'neutral',
    },
    {
      from: 'sp-problem',
      to: 'sp-helpdesk',
      label: 'Paisa kat gaya – Help desk',
      pictogram: 'help_desk',
      tone: 'neutral',
    },
    { from: 'sp-helpdesk', to: 'done' },
  ],
};

export const NEW_PATIENT: SeedFlow = {
  key: 'new-patient',
  kind: 'journey',
  name: 'Naya marij – shuru karein',
  description: 'Pehli baar aaye marij ke liye step-by-step raasta.',
  isDefault: true,
  start: 'has-abha',
  nodes: [
    {
      key: 'has-abha',
      type: 'question',
      title: 'Kya aapke paas ABHA hai?',
      body: 'ABHA = 14 ank ka health ID number / card.',
      pictogram: 'abha',
    },
    {
      key: 'abha',
      type: 'module_ref',
      title: 'ABHA banayein',
      module: 'abha-creation',
      pictogram: 'abha',
    },
    {
      key: 'scan-share',
      type: 'module_ref',
      title: 'Scan & Share',
      module: 'scan-share',
      pictogram: 'scan_qr',
    },
    // --- Main path: Registration → Vitals Room → Doctor ---
    // Each step's text ends by saying where to go next, and the step's button (the label on its
    // outgoing edge, see `edges` below) repeats it, so the patient always knows the next stop.
    {
      key: 'registration',
      type: 'step',
      title: 'Registration counter pe jaayein',
      body: 'Apna token number dikhayein. Aapki OPD parchi ban jaayegi. Parchi milne ke baad Vitals Room jaana hai.',
      pictogram: 'registration',
      room: 1,
    },
    {
      // Key stays 'vitals' (not renamed) because printed QR codes and tests use
      // /journey/new-patient/vitals.
      key: 'vitals',
      type: 'step',
      title: 'Ab Vitals Room jaayein',
      body: 'Apni OPD parchi dikhayein. Nursing staff BP, wajan aur bukhar check karenge. Iske baad doctor ke paas jaana hai.',
      pictogram: 'vitals',
      room: 'vitals-room', // a place key from ground-floor.ts (the room has no number yet)
    },
    {
      // Doctors consult digitally: tests and medicines are entered in the hospital's HMIS, not
      // written on paper. Billing can only charge for what the doctor entered in HMIS, so the
      // text tells the patient to make sure everything is entered there.
      key: 'doctor',
      type: 'step',
      title: 'Doctor se milein',
      body: 'Parchi pe likhe OPD kamre ke bahar baithein. Naam ya token bulne pe andar jaayein. Doctor test aur dawai computer (HMIS) mein darj karte hain, kaagaz pe nahi. Jo bhi test ya dawai chahiye, doctor se HMIS mein darj karwayein — bina iske bill nahi banega.',
      pictogram: 'doctor',
      links: [{ label: 'Aaj ke doctor aur OPD kamra dekhein', url: '/doctors' }],
    },
    {
      key: 'tests',
      type: 'question',
      title: 'Kya doctor ne test karwane ko kaha hai?',
      body: 'Jaise khoon jaanch, peshab jaanch, X-ray ya Ultrasound (USG). Doctor ise HMIS mein darj karte hain.',
      pictogram: 'test_tube',
    },
    {
      key: 'payment',
      type: 'module_ref',
      title: 'Test ka paisa dein',
      module: 'payment',
      pictogram: 'billing',
    },
    {
      key: 'test-type',
      type: 'question',
      title: 'Kaunsa test karwana hai?',
      pictogram: 'question',
    },
    {
      key: 'lab',
      type: 'step',
      title: 'Sample collection centre jaayein',
      body: 'Raseed ya invoice dikha kar khoon / peshab ka sample dein. Report kab milegi, counter pe poochhein.',
      pictogram: 'test_tube',
      room: 21,
    },
    {
      key: 'xray',
      type: 'step',
      title: 'X-ray kamre mein jaayein',
      body: 'Raseed ya invoice dikhayein aur apni baari ka intezaar karein.',
      pictogram: 'xray',
      room: 40,
    },
    {
      key: 'usg',
      type: 'step',
      title: 'Ultrasound kamre mein jaayein',
      body: 'Raseed ya invoice dikhayein aur apni baari ka intezaar karein.',
      pictogram: 'ultrasound',
      room: 35,
    },
    {
      key: 'medicine',
      type: 'question',
      title: 'Kya doctor ne dawai di hai?',
      pictogram: 'medicine',
    },
    {
      key: 'pharmacy',
      type: 'step',
      title: 'Dawai counter pe jaayein',
      body: 'Apni OPD parchi dikhayein. Doctor ne HMIS mein jo dawai darj ki hai, woh milegi.',
      pictogram: 'pharmacy',
      room: 22,
    },
    {
      key: 'finish',
      type: 'end',
      title: 'Aapka kaam ho gaya',
      body: 'Jaldi theek ho jaayein! Koi sawaal ho to Help desk pe poochein.',
      pictogram: 'done',
    },
  ],
  edges: [
    { from: 'has-abha', to: 'scan-share', ...YES },
    { from: 'has-abha', to: 'abha', ...NO },
    { from: 'abha', to: 'scan-share' },
    { from: 'scan-share', to: 'registration' },
    // For a step, the edge label is the text on its big "next" button (default: "Aage badhein").
    // These labels confirm what the patient just finished and name the next stop.
    {
      from: 'registration',
      to: 'vitals',
      label: 'Parchi mil gayi — ab Vitals Room',
      pictogram: 'vitals',
    },
    {
      from: 'vitals',
      to: 'doctor',
      label: 'Vitals ho gaya — ab doctor ke paas',
      pictogram: 'doctor',
    },
    { from: 'doctor', to: 'tests', label: 'Doctor se mil liye — aage badhein' },
    { from: 'tests', to: 'payment', ...YES },
    { from: 'tests', to: 'medicine', ...NO },
    { from: 'payment', to: 'test-type' },
    {
      from: 'test-type',
      to: 'lab',
      label: 'Khoon / peshab jaanch',
      pictogram: 'test_tube',
      tone: 'neutral',
    },
    { from: 'test-type', to: 'xray', label: 'X-ray', pictogram: 'xray', tone: 'neutral' },
    {
      from: 'test-type',
      to: 'usg',
      label: 'Ultrasound (USG)',
      pictogram: 'ultrasound',
      tone: 'neutral',
    },
    { from: 'lab', to: 'medicine', label: 'Test ho gaya — aage badhein' },
    { from: 'xray', to: 'medicine', label: 'Test ho gaya — aage badhein' },
    { from: 'usg', to: 'medicine', label: 'Test ho gaya — aage badhein' },
    { from: 'medicine', to: 'pharmacy', ...YES },
    { from: 'medicine', to: 'finish', ...NO },
    { from: 'pharmacy', to: 'finish', label: 'Dawai mil gayi' },
  ],
};

/** Modules first so module_ref nodes can resolve them. */
export const FLOWS: SeedFlow[] = [ABHA_CREATION, SCAN_SHARE, PAYMENT, NEW_PATIENT];
