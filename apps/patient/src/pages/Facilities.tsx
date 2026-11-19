import { FACILITY_CATEGORIES, formatPlace, type FacilityDto } from '@infodesk/shared';
import { Link, useParams } from 'react-router';
import { Icon } from '../components/Icon';
import { Directions } from '../components/Directions';
import { LocationCard } from '../components/LocationCard';
import { PageHeader } from '../components/PageHeader';
import { Pictogram } from '../components/Pictogram';
import { ApiView, Empty } from '../components/States';
import { useApi } from '../lib/api';
import { useConfig } from '../lib/config';

export function useFacilities() {
  return useApi<FacilityDto[]>('/api/facilities');
}

/** Pictographic category grid; empty categories are hidden. */
export function Facilities() {
  const { ui, t } = useConfig();
  const state = useFacilities();
  return (
    <>
      <PageHeader title={ui('facilities.title')} pictogram="opd" />
      <ApiView state={state}>
        {(facilities) => {
          const categories = FACILITY_CATEGORIES.filter((c) =>
            facilities.some((f) => f.category === c.key),
          );
          if (categories.length === 0) return <Empty>{ui('facilities.empty')}</Empty>;
          return (
            <ul className="grid grid-cols-2 gap-3">
              {categories.map((c) => (
                <li key={c.key}>
                  <Link
                    to={`/facilities/${c.key}`}
                    className="flex min-h-36 flex-col items-center justify-center gap-3 rounded-3xl border-2 border-slate-200 bg-white p-4 text-center text-lg font-bold shadow-sm active:scale-[0.98]"
                  >
                    <Pictogram name={c.pictogram} className="size-14 text-brand" />
                    <span>{t(c.label)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          );
        }}
      </ApiView>
    </>
  );
}

export function FacilityCategory() {
  const { category } = useParams();
  const { ui, t, lang } = useConfig();
  const state = useFacilities();
  const meta = FACILITY_CATEGORIES.find((c) => c.key === category);
  return (
    <>
      <PageHeader
        title={meta ? t(meta.label) : ui('facilities.title')}
        pictogram={meta?.pictogram}
      />
      <ApiView state={state}>
        {(facilities) => {
          const items = facilities.filter((f) => f.category === category);
          if (items.length === 0) return <Empty>{ui('facilities.empty')}</Empty>;
          return (
            <ul className="space-y-3">
              {items.map((f) => (
                <li key={f.id}>
                  <Link
                    to={`/facility/${f.id}`}
                    className="flex items-center gap-3 rounded-2xl border-2 border-slate-200 bg-white p-3 active:bg-slate-50"
                  >
                    <Pictogram name={f.pictogram} className="size-12 shrink-0 text-brand" />
                    <div className="min-w-0 flex-1">
                      <p className="text-lg font-bold">{t(f.name)}</p>
                      {f.location && (
                        <p className="text-slate-700">{formatPlace(f.location, lang)}</p>
                      )}
                    </div>
                    <Icon name="chevron" className="size-7 shrink-0 text-slate-400" />
                  </Link>
                </li>
              ))}
            </ul>
          );
        }}
      </ApiView>
    </>
  );
}

export function FacilityDetail() {
  const { id } = useParams();
  const { ui, t } = useConfig();
  const state = useFacilities();
  return (
    <ApiView state={state}>
      {(facilities) => {
        const f = facilities.find((x) => x.id === id);
        if (!f) {
          return (
            <>
              <PageHeader title={ui('facilities.title')} />
              <Empty>{ui('app.notFound')}</Empty>
            </>
          );
        }
        return (
          <>
            <PageHeader title={t(f.name)} pictogram={f.pictogram} />
            <div className="space-y-4">
              {f.description && <p className="text-lg">{t(f.description)}</p>}
              {f.timings && (
                <p>
                  <span className="font-semibold">{ui('facilities.timings')}: </span>
                  {t(f.timings)}
                </p>
              )}
              {f.location && <LocationCard location={f.location} />}
              {f.location && <Directions location={f.location} />}
              {f.contact && (
                <a href={`tel:${f.contact}`} className="btn-primary w-full">
                  <Icon name="call" />
                  {ui('facilities.call')}: {f.contact}
                </a>
              )}
            </div>
          </>
        );
      }}
    </ApiView>
  );
}
