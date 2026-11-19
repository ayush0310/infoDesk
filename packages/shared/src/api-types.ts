/**
 * Shapes of the public API responses — produced by apps/api, consumed by the patient app.
 * Media fields are already resolved to URLs. All text is LocalizedText.
 */
import type { AvailabilityStatus } from './availability.js';
import type { LocationType } from './constants.js';
import type { LocalizedText } from './i18n.js';

export interface FloorSummary {
  id: string;
  level: number;
  label: LocalizedText;
  shortLabel: string;
  /** Floor plan image (null until uploaded). */
  mapImageUrl: string | null;
}

export interface FloorDto extends FloorSummary {
  buildingId: string;
  width: number | null;
  height: number | null;
}

export interface LocationDto {
  id: string;
  name: LocalizedText;
  description: LocalizedText | null;
  type: LocationType;
  roomNumber: string | null;
  pictogram: string;
  photoUrl: string | null;
  qrSlug: string | null;
  /** % of floor-plan width/height; null until placed on the map. */
  x: number | null;
  y: number | null;
  floor: FloorSummary;
}

export interface DepartmentDto {
  id: string;
  key: string;
  name: LocalizedText;
  description: LocalizedText | null;
  pictogram: string;
  location: LocationDto | null;
}

export interface FacilityDto {
  id: string;
  category: string;
  name: LocalizedText;
  description: LocalizedText | null;
  timings: LocalizedText | null;
  contact: string | null;
  pictogram: string;
  location: LocationDto | null;
}

export interface NoticeDto {
  id: string;
  text: LocalizedText;
  priority: number;
}

export interface DoctorSlotDto {
  weekday: number;
  startTime: string;
  endTime: string;
  /** Room for this slot (schedule override, else the doctor's room). */
  location: LocationDto | null;
}

export interface DoctorDto {
  id: string;
  name: LocalizedText;
  photoUrl: string | null;
  specialization: LocalizedText;
  qualifications: string | null;
  fee: number | null;
  department: { id: string; key: string; name: LocalizedText } | null;
  location: LocationDto | null;
  status: AvailabilityStatus;
  availableToday: boolean;
  todaySlots: DoctorSlotDto[];
  weeklySchedule: DoctorSlotDto[];
}

export interface DoctorsResponse {
  /** Hospital-local date the availability was computed for. */
  today: { date: string; weekday: number };
  doctors: DoctorDto[];
}

export interface ContactNumber {
  label: LocalizedText;
  number: string;
}

export interface PublicConfig {
  slug: string;
  name: LocalizedText;
  tagline: LocalizedText | null;
  logoUrl: string | null;
  primaryColor: string;
  contactNumbers: ContactNumber[];
  emergencyNumber: string;
  address: LocalizedText;
  mapsUrl: string | null;
  opdTimings: LocalizedText | null;
  visitingHours: LocalizedText | null;
  timezone: string;
  defaultLang: string;
  enabledModules: Partial<Record<string, boolean>>;
  uiStrings: Record<string, LocalizedText>;
  supportedApps: { scanShare: string[]; phr: string[] };
  today: { date: string; weekday: number };
}

export interface FlowNodeDto {
  key: string;
  type: 'question' | 'step' | 'module_ref' | 'end';
  title: LocalizedText;
  body: LocalizedText | null;
  pictogram: string | null;
  location: LocationDto | null;
  routeId: string | null;
  photoUrl: string | null;
  /** Audio URL per language. */
  audio: LocalizedText | null;
  links: { label: LocalizedText; url: string }[];
  /** For module_ref nodes: key of the module flow. */
  moduleKey: string | null;
}

export interface FlowEdgeDto {
  /** Node keys within the same flow. */
  from: string;
  to: string;
  label: LocalizedText | null;
  pictogram: string | null;
  tone: 'yes' | 'no' | 'neutral';
}

export interface FlowDto {
  key: string;
  kind: 'journey' | 'module';
  name: LocalizedText;
  description: LocalizedText | null;
  isDefault: boolean;
  startKey: string;
  nodes: FlowNodeDto[];
  edges: FlowEdgeDto[];
}

export interface RouteDto {
  id: string;
  fromId: string;
  toId: string;
  /** One segment per floor, points in % of that floor's plan; `via` = how you got to this floor. */
  segments: { floorId: string; points: [number, number][]; via?: 'lift' | 'stairs' | 'ramp' }[];
  directions: LocalizedText;
  accessible: boolean;
}
