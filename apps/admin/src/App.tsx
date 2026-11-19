import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { Layout } from './components/Layout';
import { AuthProvider, useAuth } from './lib/auth';
import { Audit } from './pages/Audit';
import { Dashboard } from './pages/Dashboard';
import { FlowEditor } from './pages/FlowEditor';
import { HospitalSettings } from './pages/Hospital';
import { Login } from './pages/Login';
import { QrCodes } from './pages/QrCodes';
import { ResourcePage } from './pages/ResourcePage';
import * as resources from './pages/resources';

// Leaflet + Geoman only load when the map editor is opened.
const MapEditor = lazy(() => import('./pages/MapEditor').then((m) => ({ default: m.MapEditor })));

export default function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}

function Gate() {
  const { me } = useAuth();
  if (!me) return <Login />;
  const superAdmin = me.role === 'super_admin';
  return (
    <BrowserRouter basename="/admin">
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route
            path="doctors"
            element={<ResourcePage key="doctors" resource={resources.doctors} />}
          />
          <Route
            path="leaves"
            element={<ResourcePage key="leaves" resource={resources.leaves} />}
          />
          <Route
            path="departments"
            element={<ResourcePage key="departments" resource={resources.departments} />}
          />
          <Route
            path="facilities"
            element={<ResourcePage key="facilities" resource={resources.facilities} />}
          />
          <Route
            path="notices"
            element={<ResourcePage key="notices" resource={resources.notices} />}
          />
          <Route
            path="locations"
            element={<ResourcePage key="locations" resource={resources.locations} />}
          />
          <Route
            path="floors"
            element={<ResourcePage key="floors" resource={resources.floors} />}
          />
          <Route
            path="buildings"
            element={<ResourcePage key="buildings" resource={resources.buildings} />}
          />
          <Route
            path="map"
            element={
              <Suspense fallback={<p>Loading map…</p>}>
                <MapEditor />
              </Suspense>
            }
          />
          <Route path="flows" element={<FlowEditor />} />
          <Route path="qr" element={<QrCodes />} />
          <Route path="audit" element={<Audit />} />
          {superAdmin && <Route path="hospital" element={<HospitalSettings />} />}
          {superAdmin && (
            <Route path="users" element={<ResourcePage key="users" resource={resources.users} />} />
          )}
          <Route path="*" element={<p>Page not found.</p>} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
