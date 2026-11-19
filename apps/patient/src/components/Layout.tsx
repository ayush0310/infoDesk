import { Link, Outlet } from 'react-router';
import { useConfig } from '../lib/config';
import { Icon } from './Icon';

/** App shell: hospital name + always-visible red emergency call button. */
export function Layout() {
  const { config, t, ui } = useConfig();
  return (
    <div className="min-h-dvh bg-slate-50">
      <header className="sticky top-0 z-10 bg-brand text-on-brand shadow">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-2">
          <Link to="/" className="flex min-h-12 flex-1 items-center gap-2 font-bold">
            {config.logoUrl && (
              <img src={config.logoUrl} alt="" className="size-9 rounded bg-white" />
            )}
            <span className="leading-tight">{t(config.name)}</span>
          </Link>
          <a
            href={`tel:${config.emergencyNumber}`}
            className="flex min-h-12 items-center gap-2 rounded-xl bg-red-700 px-3 font-bold text-white ring-2 ring-white"
          >
            <Icon name="call" className="size-6" />
            <span>
              {ui('header.emergency')} {config.emergencyNumber}
            </span>
          </a>
        </div>
      </header>
      <main className="mx-auto max-w-xl px-4 pt-5 pb-10">
        <Outlet />
      </main>
    </div>
  );
}
