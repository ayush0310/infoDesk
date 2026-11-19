import { formatPlace } from '@infodesk/shared';
import { Link } from 'react-router';
import { Icon } from '../components/Icon';
import { PageHeader } from '../components/PageHeader';
import { Pictogram } from '../components/Pictogram';
import { useConfig } from '../lib/config';
import { useFacilities } from './Facilities';

/** Where to get help: help counters, phone numbers, timings and address. */
export function HelpDesk() {
  const { config, ui, t, lang } = useConfig();
  const { data: facilities } = useFacilities();
  const helpPlaces = (facilities ?? []).filter(
    (f) => f.category === 'help' || f.category === 'counters',
  );

  return (
    <>
      <PageHeader title={ui('helpDesk.title')} pictogram="help_desk" />
      <div className="space-y-4">
        <p className="text-lg">{ui('helpDesk.askStaff')}</p>

        {helpPlaces.length > 0 && (
          <ul className="space-y-3">
            {helpPlaces.map((f) => (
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
        )}

        <ul className="space-y-2">
          <li>
            <a
              href={`tel:${config.emergencyNumber}`}
              className="flex min-h-14 items-center gap-3 rounded-2xl bg-red-700 px-4 text-lg font-bold text-white"
            >
              <Icon name="call" className="size-7" />
              {ui('header.emergency')}: {config.emergencyNumber}
            </a>
          </li>
          {config.contactNumbers
            .filter((c) => c.number !== config.emergencyNumber)
            .map((c) => (
              <li key={c.number}>
                <a href={`tel:${c.number}`} className="btn-secondary w-full justify-start">
                  <Icon name="call" />
                  {t(c.label)}: {c.number}
                </a>
              </li>
            ))}
        </ul>

        <InfoRow label={ui('helpDesk.opdTimings')} value={t(config.opdTimings)} />
        <InfoRow label={ui('helpDesk.visitingHours')} value={t(config.visitingHours)} />
        <InfoRow label={ui('helpDesk.address')} value={t(config.address)} />
        {config.mapsUrl && (
          <a
            href={config.mapsUrl}
            target="_blank"
            rel="noreferrer"
            className="btn-secondary w-full"
          >
            <Pictogram name="map" className="size-7" />
            {ui('helpDesk.directions')}
          </a>
        )}
      </div>
    </>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <section className="rounded-2xl border-2 border-slate-200 bg-white p-4">
      <h2 className="text-base font-semibold text-slate-600 uppercase">{label}</h2>
      <p>{value}</p>
    </section>
  );
}
