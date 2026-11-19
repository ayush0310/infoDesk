import type { UiStringKey } from '@infodesk/shared';
import { Link } from 'react-router';
import { PageHeader } from '../components/PageHeader';
import { Empty } from '../components/States';
import { useConfig } from '../lib/config';

/** Screens that arrive in later phases (journey: phase 3, maps: phase 4). */
export function ComingSoon({ title, pictogram }: { title: UiStringKey; pictogram: string }) {
  const { ui } = useConfig();
  return (
    <>
      <PageHeader title={ui(title)} pictogram={pictogram} />
      <Empty>{ui('comingSoon')}</Empty>
      <Link to="/help" className="btn-secondary mt-4 w-full">
        {ui('home.helpDesk')}
      </Link>
    </>
  );
}

export function NotFound() {
  const { ui } = useConfig();
  return (
    <>
      <PageHeader title={ui('app.notFound')} />
      <Link to="/" className="btn-primary w-full">
        {ui('nav.home')}
      </Link>
    </>
  );
}
