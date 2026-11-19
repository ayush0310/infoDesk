import type { NoticeDto, UiStringKey } from '@infodesk/shared';
import { Link } from 'react-router';
import { Pictogram } from '../components/Pictogram';
import { useApi } from '../lib/api';
import { useConfig } from '../lib/config';

interface Tile {
  module: string;
  to: string;
  label: UiStringKey;
  pictogram: string;
  primary?: boolean;
}

const TILES: Tile[] = [
  {
    module: 'journey',
    to: '/journey',
    label: 'home.journey',
    pictogram: 'registration',
    primary: true,
  },
  { module: 'doctors', to: '/doctors', label: 'home.doctors', pictogram: 'doctor' },
  { module: 'facilities', to: '/facilities', label: 'home.facilities', pictogram: 'opd' },
  { module: 'maps', to: '/map', label: 'home.map', pictogram: 'map' },
  { module: 'helpDesk', to: '/help', label: 'home.helpDesk', pictogram: 'help_desk' },
];

export function Home() {
  const { ui, isEnabled } = useConfig();
  const tiles = TILES.filter((tile) => isEnabled(tile.module));
  return (
    <>
      {isEnabled('notices') && <Notices />}
      <nav aria-label="Menu" className="grid grid-cols-2 gap-3">
        {tiles.map((tile) => (
          <Link
            key={tile.to}
            to={tile.to}
            className={
              tile.primary
                ? 'col-span-2 flex min-h-28 items-center gap-4 rounded-3xl bg-brand p-5 text-xl font-bold text-on-brand shadow-md active:scale-[0.98]'
                : 'flex min-h-36 flex-col items-center justify-center gap-3 rounded-3xl border-2 border-slate-200 bg-white p-4 text-center text-lg font-bold shadow-sm active:scale-[0.98]'
            }
          >
            <Pictogram
              name={tile.pictogram}
              className={tile.primary ? 'size-16' : 'size-16 text-brand'}
            />
            <span>{ui(tile.label)}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}

function Notices() {
  const { t, ui } = useConfig();
  const { data } = useApi<NoticeDto[]>('/api/notices');
  if (!data || data.length === 0) return null;
  return (
    <section aria-label={ui('home.notices')} className="mb-5 space-y-2">
      {data.map((n) => (
        <p
          key={n.id}
          className="flex items-start gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 text-amber-950"
        >
          <Pictogram name="notice" className="mt-0.5 size-7 shrink-0 text-amber-800" />
          <span>{t(n.text)}</span>
        </p>
      ))}
    </section>
  );
}
