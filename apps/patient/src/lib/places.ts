import type { FloorDto, LocationDto, RouteDto } from '@infodesk/shared';
import { useApi } from './api';

/** Floors, public locations and pre-drawn routes (all small and cacheable). */
export function usePlaces() {
  const floors = useApi<FloorDto[]>('/api/floors');
  const locations = useApi<LocationDto[]>('/api/locations');
  const routes = useApi<RouteDto[]>('/api/routes');
  return {
    floors: floors.data,
    locations: locations.data,
    routes: routes.data,
    ready: !!(floors.data && locations.data && routes.data),
  };
}

// ---- "You are here" ------------------------------------------------------------------------
// Set by scanning a printed QR (/?loc=<qrSlug>) or by finishing a journey step at a location.

const HERE_KEY = 'infodesk:here';
const HERE_MAX_AGE_MS = 6 * 60 * 60 * 1000; // a hospital visit, not forever

export function getHereId(): string | null {
  try {
    const saved = JSON.parse(localStorage.getItem(HERE_KEY) ?? 'null') as {
      id: string;
      at: number;
    } | null;
    return saved && Date.now() - saved.at < HERE_MAX_AGE_MS ? saved.id : null;
  } catch {
    return null;
  }
}

export function setHereId(id: string): void {
  try {
    localStorage.setItem(HERE_KEY, JSON.stringify({ id, at: Date.now() }));
  } catch {
    // storage unavailable: "you are here" just isn't remembered
  }
}

/** Route from `fromId` to `toId`, else from any entrance to `toId`. */
export function findRoute(
  routes: RouteDto[],
  locations: LocationDto[],
  toId: string,
  fromId: string | null,
): RouteDto | undefined {
  const isEntrance = (id: string) => locations.find((l) => l.id === id)?.type === 'entrance';
  return (
    routes.find((r) => r.fromId === fromId && r.toId === toId) ??
    routes.find((r) => r.toId === toId && isEntrance(r.fromId))
  );
}

/** Closest pinned help desk: same floor as `hereId` first, then any. */
export function nearestHelpDesk(
  locations: LocationDto[],
  hereId: string | null,
): LocationDto | undefined {
  const desks = locations.filter((l) => l.type === 'help_desk' && l.x !== null);
  const here = locations.find((l) => l.id === hereId);
  return desks.find((d) => d.floor.id === here?.floor.id) ?? desks[0];
}

/** "Floor G → Lift → Floor 1" for multi-floor routes; empty for single-floor ones. */
export function floorBreadcrumb(route: RouteDto, floors: FloorDto[]): string {
  if (route.segments.length < 2) return '';
  const via = { lift: 'Lift', stairs: 'Seedhi', ramp: 'Ramp' };
  return route.segments
    .map((s, i) => {
      const floor = `Floor ${floors.find((f) => f.id === s.floorId)?.shortLabel ?? '?'}`;
      return i > 0 && s.via ? `${via[s.via]} → ${floor}` : floor;
    })
    .join(' → ');
}
