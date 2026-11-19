import { t, type LocalizedText } from '@infodesk/shared';
import { useEffect, useState } from 'react';

interface Config {
  name: LocalizedText;
  emergencyNumber: string;
}

/** Phase 1 placeholder: proves config loading end-to-end. Replaced by the real app in phase 2. */
export default function App() {
  const [config, setConfig] = useState<Config | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch('/api/config')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(setConfig)
      .catch(() => setError(true));
  }, []);

  return (
    <main className="mx-auto max-w-md p-4 text-lg">
      <h1 className="text-2xl font-bold">{config ? t(config.name) : 'Hospital Info Desk'}</h1>
      {error && <p className="mt-4 text-red-700">Server se jaankari nahi mili.</p>}
      {config && (
        <a
          className="mt-4 inline-block rounded-lg bg-red-700 px-4 py-3 font-bold text-white"
          href={`tel:${config.emergencyNumber}`}
        >
          Emergency: {config.emergencyNumber}
        </a>
      )}
    </main>
  );
}
