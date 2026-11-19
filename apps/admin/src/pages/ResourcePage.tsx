/**
 * One list + edit form page, configured per table in resources.tsx. Saves through the generic
 * /api/admin/<path> endpoints and shows the server's validation messages next to each field.
 */
import { DEFAULT_LANG, type LocalizedText } from '@infodesk/shared';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Label,
  LocalizedInput,
  MediaInput,
  PictogramSelect,
  ScheduleInput,
  inputClass,
  type Slot,
} from '../components/fields';
import { api, ApiError } from '../lib/api';
import { useList } from '../lib/useList';

export type FieldType =
  | 'text'
  | 'number'
  | 'checkbox'
  | 'localized'
  | 'localizedArea'
  | 'select'
  | 'pictogram'
  | 'image'
  | 'date'
  | 'datetime'
  | 'password'
  | 'schedules';

export interface Field {
  name: string;
  label: string;
  type: FieldType;
  help?: string;
  /** For selects: fixed options or a lookup list name. */
  options?: { value: string; label: string }[];
  lookup?: LookupName;
  optional?: boolean;
}

export type Row = Record<string, unknown> & { id: string };

export interface Resource {
  title: string;
  path: string;
  intro?: string;
  fields: Field[];
  columns: { label: string; value: (row: Row, lookups: Lookups) => ReactNode }[];
  defaults: Record<string, unknown>;
}

// ---- Lookups for select fields (loaded once per page) ---------------------------------------

export type LookupName = 'locations' | 'floors' | 'buildings' | 'departments' | 'doctors';
export type Lookups = Record<LookupName, { value: string; label: string }[]>;

const hi = (v: unknown) => (v as LocalizedText | null)?.[DEFAULT_LANG] ?? '';

const LOOKUP_LABEL: Record<LookupName, (r: Row) => string> = {
  locations: (r) =>
    `${r.roomNumber ? `Room ${r.roomNumber} – ` : ''}${hi(r.name)}${r.isPublic ? '' : ' (staff only)'}`,
  floors: (r) => hi(r.label),
  buildings: (r) => hi(r.name),
  departments: (r) => hi(r.name),
  doctors: (r) => hi(r.name),
};

export function useLookups(names: LookupName[]): Lookups {
  const [lookups, setLookups] = useState<Lookups>({
    locations: [],
    floors: [],
    buildings: [],
    departments: [],
    doctors: [],
  });
  const key = names.join(',');
  useEffect(() => {
    for (const name of key.split(',').filter(Boolean) as LookupName[]) {
      void api<Row[]>(`/${name}`).then((rows) =>
        setLookups((l) => ({
          ...l,
          [name]: rows.map((r) => ({ value: r.id, label: LOOKUP_LABEL[name](r) })),
        })),
      );
    }
  }, [key]);
  return lookups;
}

export const lookupLabel = (lookups: Lookups, name: LookupName, id: unknown) =>
  lookups[name].find((o) => o.value === id)?.label ?? '';

// ---- Value conversion between rows and form state --------------------------------------------

function toForm(field: Field, value: unknown): unknown {
  if (field.type === 'date' && typeof value === 'string') return value.slice(0, 10);
  if (field.type === 'datetime' && typeof value === 'string') {
    const d = new Date(value);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  }
  if (field.type === 'password') return '';
  return value;
}

function fromForm(field: Field, value: unknown): unknown {
  if (value === '' || value === undefined) {
    if (field.type === 'password') return undefined;
    return field.type === 'checkbox' ? false : null;
  }
  if (field.type === 'number') return Number(value);
  if (field.type === 'datetime') return new Date(String(value)).toISOString();
  return value;
}

// ---- Page ----------------------------------------------------------------------------------

export function ResourcePage({ resource }: { resource: Resource }) {
  const { rows, error, reload } = useList<Row>(resource.path);
  const lookups = useLookups([
    ...new Set(resource.fields.flatMap((f) => (f.lookup ? [f.lookup] : []))),
  ]);
  const [editing, setEditing] = useState<Row | 'new' | null>(null);

  const remove = async (row: Row) => {
    if (!confirm('Delete this item? This cannot be undone.')) return;
    try {
      await api(`${resource.path}/${row.id}`, { method: 'DELETE' });
      reload();
    } catch (e) {
      alert((e as Error).message);
    }
  };

  return (
    <div className="max-w-5xl">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{resource.title}</h1>
        {!editing && (
          <button type="button" className="btn-primary" onClick={() => setEditing('new')}>
            + Add
          </button>
        )}
      </div>
      {resource.intro && <p className="mb-4 text-slate-600">{resource.intro}</p>}
      {error && <p className="mb-4 text-red-700">{error}</p>}

      {editing ? (
        <ResourceForm
          resource={resource}
          lookups={lookups}
          row={editing === 'new' ? null : editing}
          onDone={() => {
            setEditing(null);
            reload();
          }}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100">
              <tr>
                {resource.columns.map((c) => (
                  <th key={c.label} className="px-3 py-2 font-semibold">
                    {c.label}
                  </th>
                ))}
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {rows?.map((row) => (
                <tr key={row.id} className="border-t">
                  {resource.columns.map((c) => (
                    <td key={c.label} className="px-3 py-2">
                      {c.value(row, lookups)}
                    </td>
                  ))}
                  <td className="space-x-3 px-3 py-2 text-right whitespace-nowrap">
                    <button
                      type="button"
                      className="text-emerald-800 underline"
                      onClick={() => setEditing(row)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="text-red-700 underline"
                      onClick={() => void remove(row)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {rows?.length === 0 && (
                <tr>
                  <td
                    className="px-3 py-6 text-center text-slate-500"
                    colSpan={resource.columns.length + 1}
                  >
                    Nothing here yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ResourceForm({
  resource,
  lookups,
  row,
  onDone,
}: {
  resource: Resource;
  lookups: Lookups;
  row: Row | null;
  onDone: () => void;
}) {
  const [values, setValues] = useState<Record<string, unknown>>(() =>
    Object.fromEntries(
      resource.fields.map((f) => [
        f.name,
        toForm(f, row ? row[f.name] : resource.defaults[f.name]),
      ]),
    ),
  );
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (name: string, v: unknown) => setValues((s) => ({ ...s, [name]: v }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setErrors({});
    const body = Object.fromEntries(
      resource.fields.map((f) => [f.name, fromForm(f, values[f.name])]),
    );
    try {
      await api(row ? `${resource.path}/${row.id}` : resource.path, {
        method: row ? 'PUT' : 'POST',
        json: body,
      });
      onDone();
    } catch (err) {
      setMessage((err as Error).message);
      if (err instanceof ApiError) setErrors(err.details?.fieldErrors ?? {});
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-4 rounded-lg border bg-white p-4">
      <h2 className="text-lg font-semibold">{row ? 'Edit' : 'Add new'}</h2>
      {resource.fields.map((f) => (
        <Label key={f.name} label={f.label} help={f.help} error={errors[f.name]?.join(', ')}>
          <FieldInput
            field={f}
            value={values[f.name]}
            onChange={(v) => set(f.name, v)}
            lookups={lookups}
          />
        </Label>
      ))}
      {message && <p className="text-red-700">{message}</p>}
      <div className="flex gap-3">
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button type="button" className="btn-secondary" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function FieldInput({
  field,
  value,
  onChange,
  lookups,
}: {
  field: Field;
  value: unknown;
  onChange: (v: unknown) => void;
  lookups: Lookups;
}) {
  switch (field.type) {
    case 'localized':
    case 'localizedArea':
      return (
        <LocalizedInput
          value={value as LocalizedText}
          onChange={onChange}
          multiline={field.type === 'localizedArea'}
        />
      );
    case 'checkbox':
      return (
        <input
          type="checkbox"
          className="size-5"
          checked={!!value}
          onChange={(e) => onChange(e.target.checked)}
        />
      );
    case 'select': {
      const options = field.lookup ? lookups[field.lookup] : (field.options ?? []);
      return (
        <select
          className={inputClass}
          value={(value as string) ?? ''}
          onChange={(e) => onChange(e.target.value)}
        >
          {(field.optional || !value) && <option value="">— choose —</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    }
    case 'pictogram':
      return (
        <PictogramSelect
          value={(value as string) ?? null}
          onChange={onChange}
          optional={field.optional}
        />
      );
    case 'image':
      return (
        <MediaInput kind="image" value={(value as string) ?? null} onChange={(k) => onChange(k)} />
      );
    case 'schedules':
      return <ScheduleInput value={(value as Slot[]) ?? []} onChange={onChange} />;
    default:
      return (
        <input
          className={inputClass}
          type={
            { number: 'number', date: 'date', datetime: 'datetime-local', password: 'password' }[
              field.type as string
            ] ?? 'text'
          }
          value={(value as string | number | null) ?? ''}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={field.type === 'password' ? 'new-password' : undefined}
        />
      );
  }
}
