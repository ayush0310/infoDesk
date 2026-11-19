import { formatPlace, formatSlot, type DoctorDto, type DoctorsResponse } from '@infodesk/shared';
import { useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { Pictogram } from '../components/Pictogram';
import { ApiView, Empty } from '../components/States';
import { useApi } from '../lib/api';
import { useConfig } from '../lib/config';
import { matches } from '../lib/search';

export function useDoctors() {
  return useApi<DoctorsResponse>('/api/doctors');
}

export function Doctors() {
  const { ui, t } = useConfig();
  const state = useDoctors();
  const [params, setParams] = useSearchParams();
  const showAll = params.get('all') === '1';
  const [query, setQuery] = useState('');

  const setShowAll = (all: boolean) =>
    setParams(all ? { all: '1' } : {}, { replace: true, preventScrollReset: true });

  return (
    <>
      <PageHeader title={ui('doctors.title')} pictogram="doctor" />
      <ApiView state={state}>
        {({ doctors }) => {
          if (doctors.length === 0) return <Empty>{ui('doctors.none')}</Empty>;
          const visible = doctors
            .filter((d) => showAll || d.availableToday)
            .filter((d) =>
              matches(query, [
                t(d.name),
                t(d.specialization),
                d.department && t(d.department.name),
              ]),
            );
          return (
            <>
              <div role="group" className="mb-3 grid grid-cols-2 gap-2">
                <FilterButton active={!showAll} onClick={() => setShowAll(false)}>
                  {ui('doctors.availableToday')}
                </FilterButton>
                <FilterButton active={showAll} onClick={() => setShowAll(true)}>
                  {ui('doctors.all')}
                </FilterButton>
              </div>
              <label className="mb-4 flex min-h-12 items-center gap-2 rounded-xl border-2 border-slate-300 bg-white px-3 focus-within:border-brand">
                <Icon name="search" className="size-6 shrink-0 text-slate-500" />
                <span className="sr-only">{ui('doctors.search')}</span>
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={ui('doctors.search')}
                  className="min-h-12 w-full bg-transparent outline-none"
                />
              </label>
              {visible.length === 0 ? (
                <Empty>{ui('doctors.noResults')}</Empty>
              ) : (
                <ul className="space-y-3">
                  {visible.map((d) => (
                    <li key={d.id}>
                      <DoctorCard doctor={d} />
                    </li>
                  ))}
                </ul>
              )}
            </>
          );
        }}
      </ApiView>
    </>
  );
}

function FilterButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-12 rounded-xl border-2 px-3 font-bold ${
        active ? 'border-brand bg-brand text-on-brand' : 'border-slate-300 bg-white text-slate-800'
      }`}
    >
      {active && <span aria-hidden="true">✓ </span>}
      {children}
    </button>
  );
}

export function DoctorPhoto({ doctor, size = 'size-16' }: { doctor: DoctorDto; size?: string }) {
  return doctor.photoUrl ? (
    <img
      src={doctor.photoUrl}
      alt=""
      loading="lazy"
      width={96}
      height={96}
      className={`${size} shrink-0 rounded-full bg-slate-200 object-cover`}
    />
  ) : (
    <span className={`${size} flex shrink-0 items-center justify-center rounded-full bg-slate-100`}>
      <Pictogram name="doctor" className="size-10 text-slate-500" />
    </span>
  );
}

/** Today's status as text plus a symbol — never colour alone. */
export function TodayStatus({ doctor }: { doctor: DoctorDto }) {
  const { ui } = useConfig();
  if (doctor.status === 'available') {
    return (
      <p className="font-semibold text-green-800">
        <span aria-hidden="true">● </span>
        {ui('doctors.today')}: {doctor.todaySlots.map(formatSlot).join(', ')}
      </p>
    );
  }
  if (doctor.status === 'on_leave') {
    return (
      <p className="font-semibold text-amber-800">
        <span aria-hidden="true">✕ </span>
        {ui('doctors.onLeave')}
      </p>
    );
  }
  return (
    <p className="text-slate-600">
      <span aria-hidden="true">– </span>
      {ui('doctors.notToday')}
    </p>
  );
}

function DoctorCard({ doctor }: { doctor: DoctorDto }) {
  const { t, lang } = useConfig();
  const room = doctor.todaySlots[0]?.location ?? doctor.location;
  return (
    <Link
      to={`/doctors/${doctor.id}`}
      className="flex items-center gap-3 rounded-2xl border-2 border-slate-200 bg-white p-3 active:bg-slate-50"
    >
      <DoctorPhoto doctor={doctor} />
      <div className="min-w-0 flex-1">
        <p className="text-lg font-bold">{t(doctor.name)}</p>
        <p className="text-slate-700">{t(doctor.specialization)}</p>
        {room && <p className="text-slate-700">{formatPlace(room, lang)}</p>}
        <TodayStatus doctor={doctor} />
      </div>
      <Icon name="chevron" className="size-7 shrink-0 text-slate-400" />
    </Link>
  );
}
