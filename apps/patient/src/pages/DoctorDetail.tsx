import { WEEKDAY_LABELS, formatPlace, formatSlot } from '@infodesk/shared';
import { useParams } from 'react-router';
import { Directions } from '../components/Directions';
import { LocationCard } from '../components/LocationCard';
import { PageHeader } from '../components/PageHeader';
import { ApiView, Empty } from '../components/States';
import { useConfig } from '../lib/config';
import { DoctorPhoto, TodayStatus, useDoctors } from './Doctors';

export function DoctorDetail() {
  const { id } = useParams();
  const { t, ui, lang } = useConfig();
  const state = useDoctors();
  return (
    <ApiView state={state}>
      {({ doctors, today }) => {
        const doctor = doctors.find((d) => d.id === id);
        if (!doctor) {
          return (
            <>
              <PageHeader title={ui('doctors.title')} />
              <Empty>{ui('app.notFound')}</Empty>
            </>
          );
        }
        const room = doctor.todaySlots[0]?.location ?? doctor.location;
        return (
          <>
            <PageHeader title={t(doctor.name)} />
            <div className="mb-5 flex items-center gap-4">
              <DoctorPhoto doctor={doctor} size="size-24" />
              <div>
                <p className="text-lg font-semibold">{t(doctor.specialization)}</p>
                {doctor.qualifications && <p className="text-slate-700">{doctor.qualifications}</p>}
                {doctor.fee != null && (
                  <p className="text-slate-700">
                    {ui('doctors.fee')}: ₹{doctor.fee}
                  </p>
                )}
                <TodayStatus doctor={doctor} />
              </div>
            </div>
            {room && (
              <div className="mb-5">
                <LocationCard location={room} />
                <div className="mt-3">
                  <Directions location={room} />
                </div>
              </div>
            )}
            {doctor.weeklySchedule.length > 0 && (
              <section className="rounded-2xl border-2 border-slate-200 bg-white p-4">
                <h2 className="mb-2 text-base font-semibold text-slate-600 uppercase">
                  {ui('doctors.weekly')}
                </h2>
                <ul className="divide-y divide-slate-200">
                  {doctor.weeklySchedule.map((s, i) => (
                    <li
                      key={i}
                      className={`py-2 ${s.weekday === today.weekday ? 'font-bold' : ''}`}
                    >
                      <span className="block font-semibold">{t(WEEKDAY_LABELS[s.weekday])}</span>
                      <span className="block">{formatSlot(s)}</span>
                      {s.location && s.location.id !== doctor.location?.id && (
                        <span className="block text-slate-600">
                          {formatPlace(s.location, lang)}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        );
      }}
    </ApiView>
  );
}
