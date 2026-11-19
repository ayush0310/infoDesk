import { Link, Outlet } from 'react-router';
import { useConfig } from '../lib/config';
import { useOnline } from '../lib/offline';
import { Icon } from './Icon';

/** App shell: hospital banner (logo, name, tagline) + always-visible red emergency button. */
export function Layout() {
  const { config, t, ui } = useConfig();
  const online = useOnline();
  return (
    <div className="min-h-dvh bg-slate-50">
      <header className="sticky top-0 z-10 bg-brand text-on-brand shadow">
        <div className="mx-auto flex max-w-xl items-center gap-2 px-3 py-2">
          <Link to="/" className="flex min-h-12 flex-1 items-center gap-2">
            {config.logoUrl && (
              <img
                src={config.logoUrl}
                alt=""
                width={48}
                height={48}
                className="size-12 shrink-0 rounded-full bg-white p-0.5"
              />
            )}
            <span className="leading-tight">
              <span className="block font-bold">{t(config.name)}</span>
              {config.tagline && <span className="block text-sm">{t(config.tagline)}</span>}
            </span>
          </Link>
          <a
            href={`tel:${config.emergencyNumber}`}
            className="flex min-h-12 shrink-0 items-center gap-1 rounded-xl bg-red-700 px-2 text-white ring-2 ring-white"
          >
            <Icon name="call" className="size-6" />
            <span className="text-center leading-tight">
              <span className="block text-xs font-semibold">{ui('header.emergency')}</span>
              <span className="block text-lg font-bold">{config.emergencyNumber}</span>
            </span>
          </a>
        </div>
      </header>
      {!online && (
        <p
          role="status"
          className="bg-amber-100 px-4 py-2 text-center font-semibold text-amber-950"
        >
          {ui('app.offline')}
        </p>
      )}
      <main className="mx-auto max-w-xl px-4 pt-5 pb-10">
        <Outlet />
      </main>
    </div>
  );
}
