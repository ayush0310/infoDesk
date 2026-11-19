import { NavLink, Outlet } from 'react-router';
import { useAuth } from '../lib/auth';

const NAV: { to: string; label: string; superAdmin?: boolean }[] = [
  { to: '/', label: 'Dashboard' },
  { to: '/doctors', label: 'Doctors' },
  { to: '/leaves', label: 'Doctor leave' },
  { to: '/departments', label: 'Departments' },
  { to: '/facilities', label: 'Facilities' },
  { to: '/notices', label: 'Notices' },
  { to: '/locations', label: 'Rooms & places' },
  { to: '/map', label: 'Map editor' },
  { to: '/flows', label: 'Journey editor' },
  { to: '/qr', label: 'QR codes' },
  { to: '/floors', label: 'Floors' },
  { to: '/buildings', label: 'Buildings' },
  { to: '/hospital', label: 'Hospital settings', superAdmin: true },
  { to: '/users', label: 'Users', superAdmin: true },
  { to: '/audit', label: 'Audit log' },
];

export function Layout() {
  const { me, logout } = useAuth();
  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <nav className="bg-emerald-900 p-3 text-white md:w-56 md:shrink-0 print:hidden">
        <p className="mb-3 px-2 text-lg font-bold">Info Desk Admin</p>
        <ul className="flex flex-wrap gap-1 md:flex-col">
          {NAV.filter((n) => !n.superAdmin || me?.role === 'super_admin').map((n) => (
            <li key={n.to}>
              <NavLink
                to={n.to}
                end={n.to === '/'}
                className={({ isActive }) =>
                  `block rounded px-2 py-1.5 ${isActive ? 'bg-white font-semibold text-emerald-900' : 'hover:bg-emerald-800'}`
                }
              >
                {n.label}
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="mt-4 border-t border-emerald-700 px-2 pt-3 text-sm">
          <p className="truncate">{me?.email}</p>
          <p className="text-emerald-200">
            {me?.role === 'super_admin' ? 'Super admin' : 'Editor'}
          </p>
          <button type="button" onClick={() => void logout()} className="mt-2 underline">
            Log out
          </button>
        </div>
      </nav>
      <main className="min-w-0 flex-1 p-4 md:p-6">
        <Outlet />
      </main>
    </div>
  );
}
