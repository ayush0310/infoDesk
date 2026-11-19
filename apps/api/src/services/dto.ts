/**
 * Database rows → public API shapes (see @infodesk/shared api-types). Only public locations are
 * ever exposed; staff-only rooms map to null.
 */
import type {
  DepartmentDto,
  DoctorSlotDto,
  FacilityDto,
  FloorDto,
  FlowDto,
  FloorSummary,
  LocalizedText,
  LocationDto,
  LocationType,
  NoticeDto,
  RouteDto,
  RouteSegment,
} from '@infodesk/shared';
import type {
  Department,
  Facility,
  Floor,
  FlowEdge,
  FlowNode,
  JourneyFlow,
  Location,
  Notice,
  Route,
} from '../generated/prisma/client.js';
import { mediaUrl } from '../storage/index.js';

export type LocationWithFloor = Location & { floor: Floor };

/** Prisma `include` that matches LocationWithFloor. */
export const withFloor = { floor: true } as const;

const text = (v: unknown) => v as LocalizedText;
const optText = (v: unknown) => (v ?? null) as LocalizedText | null;

export function toFloorSummary(f: Floor): FloorSummary {
  return {
    id: f.id,
    level: f.level,
    label: text(f.label),
    shortLabel: f.shortLabel,
    mapImageUrl: mediaUrl(f.mapImage),
  };
}

export function toFloorDto(f: Floor): FloorDto {
  return {
    ...toFloorSummary(f),
    buildingId: f.buildingId,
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

type FlowWithGraph = JourneyFlow & {
  startNode: FlowNode | null;
  nodes: (FlowNode & { location: LocationWithFloor | null })[];
  edges: FlowEdge[];
};

/** A flow with node/edge references turned into node keys (see FlowDto). */
export function toFlowDto(flow: FlowWithGraph, flowKeyById: Map<string, string>): FlowDto {
  const nodeKey = new Map(flow.nodes.map((n) => [n.id, n.key]));
  const sorted = <T extends { order: number }>(xs: T[]) =>
    [...xs].sort((a, b) => a.order - b.order);
  const audio = (v: unknown) =>
    v
      ? Object.fromEntries(
          Object.entries(v as Record<string, string>).map(([lang, key]) => [
            lang,
            mediaUrl(key) ?? '',
          ]),
        )
      : null;
  return {
    key: flow.key,
    kind: flow.kind,
    name: text(flow.name),
    description: optText(flow.description),
    isDefault: flow.isDefault,
    startKey: flow.startNode?.key ?? sorted(flow.nodes)[0]?.key ?? '',
    nodes: sorted(flow.nodes).map((n) => ({
      key: n.key,
      type: n.type,
      title: text(n.title),
      body: optText(n.body),
      pictogram: n.pictogram,
      location: toLocationDto(n.location),
      routeId: n.routeId,
      photoUrl: mediaUrl(n.photo),
      audio: audio(n.audio),
      links: n.links as FlowDto['nodes'][number]['links'],
      moduleKey: n.moduleFlowId ? (flowKeyById.get(n.moduleFlowId) ?? null) : null,
    })),
    edges: sorted(flow.edges).map((e) => ({
      from: nodeKey.get(e.fromNodeId) ?? '',
      to: nodeKey.get(e.toNodeId) ?? '',
      label: optText(e.label),
      pictogram: e.pictogram,
      tone: e.tone,
    })),
  };
}

export function toRouteDto(r: Route): RouteDto {
  return {
    id: r.id,
    fromId: r.fromLocationId,
    toId: r.toLocationId,
    segments: r.segments as RouteSegment[],
    directions: text(r.directions),
    accessible: r.accessible,
  };
}
