import { formatPlace } from '@infodesk/shared';
import { lazy, Suspense, useState } from 'react';
import { useSearchParams } from 'react-router';
import { PageHeader } from '../components/PageHeader';
import { Pictogram } from '../components/Pictogram';
import { Loading } from '../components/States';
import { useConfig } from '../lib/config';
import { findRoute, getHereId, usePlaces } from '../lib/places';

const FloorMap = lazy(() => import('../components/FloorMap'));

/** Full map: floor switcher, pins (tap for details), optional highlighted destination + route. */
export function MapPage() {
  const { t, ui, lang } = useConfig();
  const [params] = useSearchParams();
  const { floors, locations, routes, ready } = usePlaces();
  const [chosenFloor, setChosenFloor] = useState<string | null>(null);

  if (!ready || !floors || !locations || !routes) {
    return (
      <>
        <PageHeader title={ui('map.title')} pictogram="map" />
        <Loading />
      </>
    );
  }

  const hereId = getHereId();
  const target = locations.find((l) => l.id === params.get('loc'));
  const here = locations.find((l) => l.id === hereId);
  const floorId = chosenFloor ?? target?.floor.id ?? here?.floor.id ?? floors[0]?.id;
  const floor = floors.find((f) => f.id === floorId);
  const route = target ? findRoute(routes, locations, target.id, hereId) : undefined;
  const path = route?.segments.find((s) => s.floorId === floorId)?.points;
  const unpinned = locations.filter((l) => l.floor.id === floorId && l.x === null);

  return (
    <>
      <PageHeader title={target ? t(target.name) : ui('map.title')} pictogram="map" />

      <div role="tablist" className="mb-3 grid auto-cols-fr grid-flow-col gap-2">
        {floors.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={f.id === floorId}
            onClick={() => setChosenFloor(f.id)}
            className={`min-h-12 rounded-xl border-2 px-2 leading-tight font-bold ${
              f.id === floorId
                ? 'border-brand bg-brand text-on-brand'
                : 'border-slate-300 bg-white text-slate-800'
            }`}
          >
            {t(f.label)}
          </button>
        ))}
      </div>

      {here && (
        <p className="mb-3 flex items-center gap-2 font-semibold">
          <Pictogram name="map" className="size-6 text-brand" />
          {ui('map.youAreHere')}: {t(here.name)}
        </p>
      )}

      {floor?.mapImageUrl ? (
        <Suspense fallback={<div className="h-[55vh] animate-pulse rounded-2xl bg-slate-200" />}>
          <FloorMap
            floor={floor}
            locations={locations}
            targetId={target?.id}
            hereId={hereId}
            path={path}
          />
        </Suspense>
      ) : (
        <p className="rounded-xl bg-slate-100 p-4 text-slate-700">{ui('map.noPlan')}</p>
      )}

      {route && (
        <p className="mt-3 rounded-2xl border-2 border-slate-200 bg-white p-4">
          {t(route.directions)}
        </p>
      )}

      {unpinned.length > 0 && (
        <section className="mt-5">
          <h2 className="mb-2 text-base font-semibold text-slate-600 uppercase">
            {ui('map.roomsOnFloor')}
          </h2>
          <ul className="divide-y divide-slate-200 rounded-2xl border-2 border-slate-200 bg-white">
            {unpinned.map((l) => (
              <li key={l.id} className="flex items-center gap-3 p-3">
                <Pictogram name={l.pictogram} className="size-8 text-brand" />
                <span>
                  <span className="block font-semibold">{t(l.name)}</span>
                  <span className="block text-slate-600">{formatPlace(l, lang)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
