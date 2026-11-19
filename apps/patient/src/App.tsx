import { DEFAULT_UI_STRINGS, type PublicConfig } from '@infodesk/shared';
import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useSearchParams } from 'react-router';
import { Layout } from './components/Layout';
import { useApi } from './lib/api';
import { ConfigProvider } from './lib/config';
import { setHereId, usePlaces } from './lib/places';
import { DoctorDetail } from './pages/DoctorDetail';
import { Doctors } from './pages/Doctors';
import { Facilities, FacilityCategory, FacilityDetail } from './pages/Facilities';
import { HelpDesk } from './pages/HelpDesk';
import { Home } from './pages/Home';
import { Journey } from './pages/Journey';
import { MapPage } from './pages/MapPage';
import { NotFound } from './pages/Placeholder';

export default function App() {
  const config = useApi<PublicConfig>('/api/config');

  if (!config.data) {
    // Before the hospital config is known we can't brand the page; keep it minimal.
    return (
      <main className="mx-auto max-w-xl p-6 text-center">
        {config.error ? (
          <>
            <p role="alert">{DEFAULT_UI_STRINGS['app.loadError']}</p>
            <button type="button" onClick={config.reload} className="btn-primary mt-4">
              {DEFAULT_UI_STRINGS['app.retry']}
            </button>
          </>
        ) : (
          <p role="status">{DEFAULT_UI_STRINGS['app.loading']}</p>
        )}
      </main>
    );
  }

  return (
    <ConfigProvider config={config.data}>
      <BrowserRouter>
        <QrLanding />
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="doctors" element={<Doctors />} />
            <Route path="doctors/:id" element={<DoctorDetail />} />
            <Route path="facilities" element={<Facilities />} />
            <Route path="facilities/:category" element={<FacilityCategory />} />
            <Route path="facility/:id" element={<FacilityDetail />} />
            <Route path="help" element={<HelpDesk />} />
            <Route path="journey" element={<Journey />} />
            <Route path="journey/:flowKey/:nodeKey" element={<Journey />} />
            <Route path="map" element={<MapPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
}

/**
 * Printed "you are here" QR codes open /?loc=<qrSlug>. Remember that place as the start of
 * routes, then drop the parameter from the address bar.
 */
function QrLanding() {
  const [params, setParams] = useSearchParams();
  const slug = params.get('loc');
  const { locations } = usePlaces();
  useEffect(() => {
    if (!slug || !locations) return;
    const here = locations.find((l) => l.qrSlug === slug);
    if (here) setHereId(here.id);
    params.delete('loc');
    setParams(params, { replace: true });
  }, [slug, locations, params, setParams]);
  return null;
}
