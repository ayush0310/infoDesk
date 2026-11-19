/**
 * Database rows → public API shapes (see @infodesk/shared api-types). Only public locations are
 * ever exposed; staff-only rooms map to null.
 */
import type {
  DepartmentDto,
  DoctorSlotDto,
  FacilityDto,
  FloorDto,
  FloorSummary,
  LocalizedText,
  LocationDto,
  LocationType,
  NoticeDto,
} from '@infodesk/shared';
import type { Department, Facility, Floor, Location, Notice } from '../generated/prisma/client.js';
import { mediaUrl } from '../storage/index.js';

export type LocationWithFloor = Location & { floor: Floor };

/** Prisma `include` that matches LocationWithFloor. */
export const withFloor = { floor: true } as const;

const text = (v: unknown) => v as LocalizedText;
const optText = (v: unknown) => (v ?? null) as LocalizedText | null;

export function toFloorSummary(f: Floor): FloorSummary {
  return { id: f.id, level: f.level, label: text(f.label), shortLabel: f.shortLabel };
}

export function toFloorDto(f: Floor): FloorDto {
  return {
    ...toFloorSummary(f),
    buildingId: f.buildingId,
    mapImageUrl: mediaUrl(f.mapImage),
    width: f.width,
    height: f.height,
  };
}

export function toLocationDto(l: LocationWithFloor | null | undefined): LocationDto | null {
  if (!l || !l.isPublic) return null;
  return {
    id: l.id,
    name: text(l.name),
    description: optText(l.description),
    type: l.type as LocationType,
    roomNumber: l.roomNumber,
    pictogram: l.pictogram,
    photoUrl: mediaUrl(l.photo),
    qrSlug: l.qrSlug,
    x: l.x,
    y: l.y,
    floor: toFloorSummary(l.floor),
  };
}

export function toDepartmentDto(
  d: Department & { location: LocationWithFloor | null },
): DepartmentDto {
  return {
    id: d.id,
    key: d.key,
    name: text(d.name),
    description: optText(d.description),
    pictogram: d.pictogram,
    location: toLocationDto(d.location),
  };
}

export function toFacilityDto(f: Facility & { location: LocationWithFloor | null }): FacilityDto {
  return {
    id: f.id,
    category: f.category,
    name: text(f.name),
    description: optText(f.description),
    timings: optText(f.timings),
    contact: f.contact,
    pictogram: f.pictogram,
    location: toLocationDto(f.location),
  };
}

export function toNoticeDto(n: Notice): NoticeDto {
  return { id: n.id, text: text(n.text), priority: n.priority };
}

export function toSlotDto(
  s: { weekday: number; startTime: string; endTime: string; location: LocationWithFloor | null },
  fallback: LocationWithFloor | null,
): DoctorSlotDto {
  return {
    weekday: s.weekday,
    startTime: s.startTime,
    endTime: s.endTime,
    location: toLocationDto(s.location ?? fallback),
  };
}
