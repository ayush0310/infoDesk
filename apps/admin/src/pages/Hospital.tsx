import {
  APP_MODULES,
  DEFAULT_LANG,
  DEFAULT_UI_STRINGS,
  type LocalizedText,
} from '@infodesk/shared';
import { useEffect, useState } from 'react';
import { Label, LocalizedInput, MediaInput, inputClass } from '../components/fields';
import { api } from '../lib/api';

interface Hospital {
  name: LocalizedText;
  tagline: LocalizedText | null;
  logo: string | null;
  primaryColor: string;
  contactNumbers: { label: LocalizedText; number: string }[];
  emergencyNumber: string;
  address: LocalizedText;
  mapsUrl: string | null;
  opdTimings: LocalizedText | null;
  visitingHours: LocalizedText | null;
  timezone: string;
  defaultLang: string;
  enabledModules: Record<string, boolean>;
  uiStrings: Record<string, LocalizedText>;
  supportedApps: { scanShare: string[]; phr: string[] };
}

const MODULE_LABELS: Record<string, string> = {
  journey: 'New patient journey',
  doctors: 'Doctors',
  facilities: 'Facilities',
  maps: 'Maps',
  helpDesk: 'Help desk',
  notices: 'Notices',
  audio: 'Audio ("Sunein") buttons',
};

/** Hospital settings (super admins only). Changes show in the patient app within a minute. */
export function HospitalSettings() {
  const [h, setH] = useState<Hospital | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    void api<Hospital>('/hospital').then(setH);
  }, []);
  if (!h) return <p>Loading…</p>;
  const set = <K extends keyof Hospital>(key: K, value: Hospital[K]) =>
    setH({ ...h, [key]: value });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setH(await api<Hospital>('/hospital', { method: 'PUT', json: h }));
      setMessage({ ok: true, text: 'Saved.' });
    } catch (err) {
      setMessage({ ok: false, text: (err as Error).message });
    }
  };

  const apps = (key: 'scanShare' | 'phr') => (
    <input
      className={inputClass}
      value={h.supportedApps[key].join(', ')}
      onChange={(e) =>
        set('supportedApps', {
          ...h.supportedApps,
          [key]: e.target.value
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        })
      }
    />
  );

  return (
    <form onSubmit={save} className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold">Hospital settings</h1>

      <section className="space-y-4 rounded-lg border bg-white p-4">
        <h2 className="font-semibold">Name and branding</h2>
        <Label label="Hospital name">
          <LocalizedInput value={h.name} onChange={(v) => v && set('name', v)} />
        </Label>
        <Label label="Line under the name (e.g. Jharkhand Sarkar)">
          <LocalizedInput value={h.tagline} onChange={(v) => set('tagline', v)} />
        </Label>
        <Label label="Logo" help="Use only logos the hospital is authorised to use.">
          <MediaInput kind="image" value={h.logo} onChange={(k) => set('logo', k)} />
        </Label>
        <Label
          label="Brand colour"
          help="Header and buttons. Pick a dark colour so white text stays readable."
        >
          <input
            type="color"
            value={h.primaryColor}
            onChange={(e) => set('primaryColor', e.target.value)}
            className="h-10 w-20"
          />
        </Label>
      </section>

      <section className="space-y-4 rounded-lg border bg-white p-4">
        <h2 className="font-semibold">Phone numbers and timings</h2>
        <Label label="Emergency number (red button)">
          <input
            className={inputClass}
            value={h.emergencyNumber}
            onChange={(e) => set('emergencyNumber', e.target.value)}
          />
        </Label>
        <div className="space-y-2">
          <span className="block text-sm font-semibold text-slate-700">Other phone numbers</span>
          {h.contactNumbers.map((c, i) => (
            <div key={i} className="flex gap-2">
              <LocalizedInput
                value={c.label}
                onChange={(v) =>
                  set(
                    'contactNumbers',
                    h.contactNumbers.map((x, j) => (j === i ? { ...x, label: v ?? {} } : x)),
                  )
                }
              />
              <input
                className={inputClass}
                value={c.number}
                onChange={(e) =>
                  set(
                    'contactNumbers',
                    h.contactNumbers.map((x, j) =>
                      j === i ? { ...x, number: e.target.value } : x,
                    ),
                  )
                }
              />
              <button
                type="button"
                className="text-red-700 underline"
                onClick={() =>
                  set(
                    'contactNumbers',
                    h.contactNumbers.filter((_, j) => j !== i),
                  )
                }
              >
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            className="btn-secondary"
            onClick={() =>
              set('contactNumbers', [
                ...h.contactNumbers,
                { label: { [DEFAULT_LANG]: 'Help desk' }, number: '' },
              ])
            }
          >
            + Add number
          </button>
        </div>
        <Label label="OPD timings">
          <LocalizedInput value={h.opdTimings} onChange={(v) => set('opdTimings', v)} multiline />
        </Label>
        <Label label="Visiting hours">
          <LocalizedInput
            value={h.visitingHours}
            onChange={(v) => set('visitingHours', v)}
            multiline
          />
        </Label>
        <Label label="Address">
          <LocalizedInput value={h.address} onChange={(v) => v && set('address', v)} />
        </Label>
        <Label label="Google Maps link (optional)">
          <input
            className={inputClass}
            value={h.mapsUrl ?? ''}
            onChange={(e) => set('mapsUrl', e.target.value || null)}
          />
        </Label>
        <Label label="Timezone" help="Used for 'available today'. India: Asia/Kolkata">
          <input
            className={inputClass}
            value={h.timezone}
            onChange={(e) => set('timezone', e.target.value)}
          />
        </Label>
      </section>

      <section className="space-y-4 rounded-lg border bg-white p-4">
        <h2 className="font-semibold">Patient app sections</h2>
        {APP_MODULES.map((m) => (
          <label key={m} className="flex items-center gap-2">
            <input
              type="checkbox"
              className="size-5"
              checked={h.enabledModules[m] !== false}
              onChange={(e) =>
                set('enabledModules', { ...h.enabledModules, [m]: e.target.checked })
              }
            />
            {MODULE_LABELS[m]}
          </label>
        ))}
        <Label
          label="Scan & Share app names (comma separated)"
          help="Shown in journey text as {scanShareApps}"
        >
          {apps('scanShare')}
        </Label>
        <Label label="PHR app names (comma separated)" help="Shown in journey text as {phrApps}">
          {apps('phr')}
        </Label>
      </section>

      <section className="rounded-lg border bg-white p-4">
        <h2 className="mb-2 font-semibold">Patient app labels</h2>
        <p className="mb-3 text-sm text-slate-600">
          Leave a box empty to use the default text shown on the left.
        </p>
        <div className="space-y-2">
          {Object.entries(DEFAULT_UI_STRINGS).map(([key, def]) => (
            <div key={key} className="grid gap-2 md:grid-cols-2">
              <span className="text-sm text-slate-600">{def}</span>
              <input
                className={inputClass}
                aria-label={key}
                value={h.uiStrings[key]?.[DEFAULT_LANG] ?? ''}
                onChange={(e) => {
                  const next = { ...h.uiStrings };
                  if (e.target.value) next[key] = { ...next[key], [DEFAULT_LANG]: e.target.value };
                  else delete next[key];
                  set('uiStrings', next);
                }}
              />
            </div>
          ))}
        </div>
      </section>

      {message && (
        <p className={message.ok ? 'text-emerald-800' : 'text-red-700'}>{message.text}</p>
      )}
      <button type="submit" className="btn-primary">
        Save settings
      </button>
    </form>
  );
}
