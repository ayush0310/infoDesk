import { type LocationDto } from '@infodesk/shared';
import { lazy, Suspense, useEffect } from 'react';
import { Link } from 'react-router';
import { useConfig } from '../lib/config';
import { findRoute, floorBreadcrumb, getHereId, usePlaces } from '../lib/places';
import { Pictogram } from './Pictogram';

const loadFloorMap = () => import('./FloorMap');
const FloorMap = lazy(loadFloorMap);

/**
 * How to get to `location`: floor breadcrumb, a small map with the drawn route (from "you are
 * here", else from the main entrance), the text directions and a link to the full map.
 * Shows nothing extra when the place has no pin yet.
 */
export function Directions({ location }: { location: LocationDto }) {
  const { t, ui } = useConfig();
  const { floors, locations, routes, ready } = usePlaces();
  const planUrl = location.x !== null ? location.floor.mapImageUrl : null;

  // Start downloading the map code and the floor plan right away, in parallel with the data.
  useEffect(() => {
    if (!planUrl) return;
    void loadFloorMap();
    new Image().src = planUrl;
  }, [planUrl]);

  if (!ready || !floors || !locations || !routes) return null;

  const hereId = getHereId();
  const floor = floors.find((f) => f.id === location.floor.id);
  const pinned = location.x !== null && !!floor?.mapImageUrl;
  if (!pinned) {
    return <p className="rounded-xl bg-slate-100 p-3 text-slate-700">{ui('map.notOnMap')}</p>;
  }

  const route = findRoute(routes, locations, location.id, hereId);
  const path = route?.segments.find((s) => s.floorId === floor.id)?.points;
  const breadcrumb = route ? floorBreadcrumb(route, floors) : '';
  const fromEntrance = route && route.fromId !== hereId;

  return (
    <section className="space-y-3">
      {breadcrumb && <p className="text-lg font-bold">{breadcrumb}</p>}
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-slate-200" />}>
        <FloorMap
          floor={floor}
          locations={locations}
          targetId={location.id}
          hereId={hereId}
          path={path}
          className="h-64"
        />
      </Suspense>
      {route && (
        <div className="rounded-2xl border-2 border-slate-200 bg-white p-4">
          <h3 className="mb-1 text-base font-semibold text-slate-600 uppercase">
            {fromEntrance ? ui('map.fromEntrance') : ui('map.route')}
          </h3>
          <p>{t(route.directions)}</p>
        </div>
      )}
      <Link to={`/map?loc=${location.id}`} className="btn-secondary w-full">
        <Pictogram name="map" className="size-7" />
        {ui('map.bigMap')}
      </Link>
    </section>
  );
}
