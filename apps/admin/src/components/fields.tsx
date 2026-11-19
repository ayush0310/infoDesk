/** Form inputs shared by all admin pages. Labels are always visible (no placeholder-only fields). */
import {
  DEFAULT_LANG,
  PICTOGRAMS,
  WEEKDAY_LABELS,
  pictogramUrl,
  type LocalizedText,
} from '@infodesk/shared';
import { useState, type ReactNode } from 'react';
import { mediaUrl, uploadMedia, type Uploaded } from '../lib/api';

export const inputClass =
  'w-full rounded-md border border-slate-300 bg-white px-3 py-2 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-200';

export function Label({
  label,
  help,
  error,
  children,
}: {
  label: string;
  help?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-slate-700">{label}</span>
      {children}
      {help && <span className="mt-1 block text-xs text-slate-500">{help}</span>}
      {error && <span className="mt-1 block text-sm text-red-700">{error}</span>}
    </label>
  );
}

/** Edits the default-language (Hinglish) text of a LocalizedText, keeping other languages. */
export function LocalizedInput({
  value,
  onChange,
  multiline,
}: {
  value: LocalizedText | null | undefined;
  onChange: (v: LocalizedText | null) => void;
  multiline?: boolean;
}) {
  const text = value?.[DEFAULT_LANG] ?? '';
  const set = (s: string) =>
    onChange(
      s.trim() || Object.keys(value ?? {}).length > 1 ? { ...value, [DEFAULT_LANG]: s } : null,
    );
  return multiline ? (
    <textarea className={inputClass} rows={3} value={text} onChange={(e) => set(e.target.value)} />
  ) : (
    <input className={inputClass} value={text} onChange={(e) => set(e.target.value)} />
  );
}

export function Picto({
  name,
  className = 'size-6',
}: {
  name: string | null | undefined;
  className?: string;
}) {
  return name ? (
    <img src={pictogramUrl(name, import.meta.env.BASE_URL)} alt="" className={className} />
  ) : null;
}

export function PictogramSelect({
  value,
  onChange,
  optional,
}: {
  value: string | null;
  onChange: (v: string | null) => void;
  optional?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <Picto name={value} className="size-9 shrink-0" />
      <select
        className={inputClass}
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value || null)}
      >
        {optional && <option value="">— none —</option>}
        {Object.entries(PICTOGRAMS).map(([key, p]) => (
          <option key={key} value={key}>
            {p.label} ({key})
          </option>
        ))}
      </select>
    </div>
  );
}

/** Upload a file and store its media key; shows a preview for images. */
export function MediaInput({
  value,
  onChange,
  kind,
}: {
  value: string | null;
  onChange: (key: string | null, uploaded?: Uploaded) => void;
  kind: 'image' | 'floor' | 'audio';
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const url = mediaUrl(value);
  return (
    <div className="space-y-2">
      {url && kind !== 'audio' && <img src={url} alt="" className="max-h-40 rounded border" />}
      {url && kind === 'audio' && <audio src={url} controls className="w-full" />}
      <div className="flex items-center gap-2">
        <input
          type="file"
          accept={kind === 'audio' ? '.mp3,.m4a,.aac,.ogg' : 'image/png,image/jpeg,image/webp'}
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setBusy(true);
            setError(null);
            try {
              const up = await uploadMedia(file, kind);
              onChange(up.key, up);
            } catch (err) {
              setError((err as Error).message);
            } finally {
              setBusy(false);
              e.target.value = '';
            }
          }}
        />
        {value && (
          <button
            type="button"
            className="text-sm text-red-700 underline"
            onClick={() => onChange(null)}
          >
            Remove
          </button>
        )}
      </div>
      {busy && <p className="text-sm text-slate-500">Uploading…</p>}
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

export interface Slot {
  weekday: number;
  startTime: string;
  endTime: string;
  locationId?: string | null;
}

/** Weekly OPD schedule editor for doctors. */
export function ScheduleInput({
  value,
  onChange,
}: {
  value: Slot[];
  onChange: (v: Slot[]) => void;
}) {
  const update = (i: number, patch: Partial<Slot>) =>
    onChange(value.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  return (
    <div className="space-y-2">
      {value.map((s, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          <select
            className={`${inputClass} w-36`}
            value={s.weekday}
            onChange={(e) => update(i, { weekday: Number(e.target.value) })}
          >
            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
              <option key={d} value={d}>
                {WEEKDAY_LABELS[d]?.[DEFAULT_LANG]}
              </option>
            ))}
          </select>
          <input
            type="time"
            className={`${inputClass} w-32`}
            value={s.startTime}
            onChange={(e) => update(i, { startTime: e.target.value })}
          />
          <span>to</span>
          <input
            type="time"
            className={`${inputClass} w-32`}
            value={s.endTime}
            onChange={(e) => update(i, { endTime: e.target.value })}
          />
          <button
            type="button"
            className="text-sm text-red-700 underline"
            onClick={() => onChange(value.filter((_, j) => j !== i))}
          >
            Remove
          </button>
        </div>
      ))}
      <button
        type="button"
        className="btn-secondary"
        onClick={() => onChange([...value, { weekday: 1, startTime: '09:00', endTime: '14:00' }])}
      >
        + Add OPD day
      </button>
    </div>
  );
}
