import { Link } from 'react-router';
import { PageHeader } from '../components/PageHeader';
import { useConfig } from '../lib/config';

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
