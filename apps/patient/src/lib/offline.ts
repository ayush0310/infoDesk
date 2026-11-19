import { useEffect, useState } from 'react';
import type { FloorDto } from '@infodesk/shared';

/** True while the phone has no connection. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}

/**
 * After the first screen has loaded, quietly fetch the rest of the hospital content and the
 * floor plans so the journey, maps and lists keep working if the connection drops later.
 * The service worker stores these responses.
 */
export function warmOfflineCache(): void {
  const run = async () => {
    const paths = [
      '/api/flows',
      '/api/locations',
      '/api/routes',
      '/api/facilities',
      '/api/doctors',
      '/api/notices',
    ];
    await Promise.allSettled(paths.map((p) => fetch(p)));
    const floors = (await fetch('/api/floors').then((r) => r.json())) as FloorDto[];
    await Promise.allSettled(floors.flatMap((f) => (f.mapImageUrl ? [fetch(f.mapImageUrl)] : [])));
  };
  // Wait until the first screen is done so this never competes with it on slow data.
  const later = () => setTimeout(() => void run().catch(() => undefined), 4000);
  if (document.readyState === 'complete') later();
  else window.addEventListener('load', later, { once: true });
}
