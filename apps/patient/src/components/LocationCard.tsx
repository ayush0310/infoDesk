import { formatPlace, type LocationDto } from '@infodesk/shared';
import { useConfig } from '../lib/config';
import { Pictogram } from './Pictogram';

/** "Kahan hai" box: room name, room number and floor. Map link arrives with the maps phase. */
export function LocationCard({ location, title }: { location: LocationDto; title?: string }) {
  const { t, ui, lang } = useConfig();
  return (
    <section className="rounded-2xl border-2 border-slate-200 bg-white p-4">
      <h2 className="mb-2 text-base font-semibold text-slate-600 uppercase">
        {title ?? ui('location.where')}
      </h2>
      <div className="flex items-center gap-3">
        <Pictogram name={location.pictogram} className="size-12 text-brand" />
        <div>
          <p className="font-bold">{t(location.name)}</p>
          <p className="text-slate-700">{formatPlace(location, lang)}</p>
        </div>
      </div>
    </section>
  );
}
