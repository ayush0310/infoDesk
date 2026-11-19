import { useState } from 'react';
import { inputClass } from '../components/fields';
import { useList } from '../lib/useList';

interface Entry {
  id: string;
  createdAt: string;
  action: string;
  entity: string;
  entityId: string | null;
  diff: unknown;
  user: { email: string; name: string | null } | null;
}

/** Who changed what, newest first. */
export function Audit() {
  const [entity, setEntity] = useState('');
  const { rows } = useList<Entry>(`/audit?limit=300${entity ? `&entity=${entity}` : ''}`);
  return (
    <div className="max-w-5xl">
      <h1 className="mb-4 text-2xl font-bold">Audit log</h1>
      <select
        className={`${inputClass} mb-4 max-w-xs`}
        value={entity}
        onChange={(e) => setEntity(e.target.value)}
      >
        <option value="">All changes</option>
        {[
          'Doctor',
          'DoctorLeave',
          'Department',
          'Facility',
          'Notice',
          'Location',
          'Route',
          'Floor',
          'FlowGraph',
          'JourneyFlow',
          'Hospital',
          'AdminUser',
        ].map((e) => (
          <option key={e} value={e}>
            {e}
          </option>
        ))}
      </select>
      <div className="overflow-x-auto rounded-lg border bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100">
            <tr>
              <th className="px-3 py-2">When</th>
              <th className="px-3 py-2">Who</th>
              <th className="px-3 py-2">What</th>
              <th className="px-3 py-2">Details</th>
            </tr>
          </thead>
          <tbody>
            {rows?.map((r) => (
              <tr key={r.id} className="border-t align-top">
                <td className="px-3 py-2 whitespace-nowrap">
                  {new Date(r.createdAt).toLocaleString()}
                </td>
                <td className="px-3 py-2">{r.user?.email ?? '—'}</td>
                <td className="px-3 py-2">
                  {r.action} {r.entity}
                </td>
                <td className="px-3 py-2">
                  {r.diff ? (
                    <details>
                      <summary className="cursor-pointer text-emerald-800">Show</summary>
                      <pre className="mt-2 max-h-64 max-w-xl overflow-auto rounded bg-slate-50 p-2 text-xs">
                        {JSON.stringify(r.diff, null, 2)}
                      </pre>
                    </details>
                  ) : (
                    ''
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
