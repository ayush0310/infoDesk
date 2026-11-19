import { DEFAULT_LANG, type DoctorsResponse, type LocalizedText } from '@infodesk/shared';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useList } from '../lib/useList';
import type { Row } from './ResourcePage';

const hi = (v: unknown) => (v as LocalizedText | null)?.[DEFAULT_LANG] ?? '';

/** Quick actions for the daily routine: who is on leave today, which notices are showing. */
export function Dashboard() {
  const [today, setToday] = useState<DoctorsResponse | null>(null);
  const notices = useList<Row>('/notices');
  const [message, setMessage] = useState<string | null>(null);

  const loadToday = () => {
    // The public endpoint computes today's status in the hospital's timezone.
    void fetch('/api/doctors', { cache: 'no-store' })
      .then((r) => r.json())
      .then(setToday);
  };
  useEffect(loadToday, []);

  const markLeave = async (id: string, name: string) => {
    if (!confirm(`Mark ${name} on leave today?`)) return;
    await api(`/doctors/${id}/leave-today`, { method: 'POST' });
    setMessage(`${name} is marked on leave today.`);
    loadToday();
  };

  const toggleNotice = async (n: Row) => {
    const { id, text, startsAt, endsAt, priority, active } = n;
    await api(`/notices/${id}`, {
      method: 'PUT',
      json: { text, startsAt, endsAt, priority, active: !active },
    });
    notices.reload();
  };

  return (
    <div className="max-w-4xl space-y-8">
      <h1 className="text-2xl font-bold">Dashboard</h1>
      {message && <p className="rounded bg-emerald-50 p-3 text-emerald-900">{message}</p>}

      <section>
        <h2 className="mb-2 text-lg font-semibold">
          Doctors today {today && `(${today.today.date})`}
        </h2>
        <div className="overflow-x-auto rounded-lg border bg-white">
          <table className="w-full text-left text-sm">
            <tbody>
              {today?.doctors.map((d) => (
                <tr key={d.id} className="border-t first:border-t-0">
                  <td className="px-3 py-2 font-medium">{hi(d.name)}</td>
                  <td className="px-3 py-2">
                    {
                      {
                        available: 'Available',
                        on_leave: 'On leave',
                        not_scheduled: 'No OPD today',
                        inactive: 'Inactive',
                      }[d.status]
                    }
                  </td>
                  <td className="px-3 py-2 text-right">
                    {d.status === 'available' && (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => void markLeave(d.id, hi(d.name))}
                      >
                        Mark on leave today
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {today?.doctors.length === 0 && (
                <tr>
                  <td className="px-3 py-4 text-slate-500">
                    No doctors yet — add them under Doctors.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-lg font-semibold">Notices</h2>
        <ul className="space-y-2">
          {notices.rows?.map((n) => (
            <li
              key={n.id}
              className="flex items-center justify-between gap-3 rounded-lg border bg-white p-3"
            >
              <span className={n.active ? '' : 'text-slate-400 line-through'}>{hi(n.text)}</span>
              <button
                type="button"
                className="btn-secondary shrink-0"
                onClick={() => void toggleNotice(n)}
              >
                {n.active ? 'Hide' : 'Show'}
              </button>
            </li>
          ))}
          {notices.rows?.length === 0 && <li className="text-slate-500">No notices.</li>}
        </ul>
      </section>
    </div>
  );
}
