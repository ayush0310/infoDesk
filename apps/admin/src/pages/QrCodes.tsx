import { DEFAULT_LANG, type LocalizedText } from '@infodesk/shared';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { Picto } from '../components/fields';
import { useList } from '../lib/useList';

const hi = (v: unknown) => (v as LocalizedText | null)?.[DEFAULT_LANG] ?? '';

interface Item {
  id: string;
  title: string;
  subtitle: string;
  pictogram: string | null;
  url: string;
}

interface LocationRow {
  id: string;
  name: LocalizedText;
  roomNumber: string | null;
  qrSlug: string | null;
  isPublic: boolean;
  pictogram: string;
}

interface FlowRow {
  key: string;
  name: LocalizedText;
  nodes: { key: string; type: string; title: LocalizedText; pictogram: string | null }[];
}

/**
 * Printable QR codes. "You are here" codes go on walls (they set the start of routes);
 * journey codes go at counters (they open the journey at that step, e.g. at the doctor's door).
 * Print with the browser and choose "Save as PDF" for a PDF.
 */
export function QrCodes() {
  const origin = window.location.origin;
  const locations = useList<LocationRow>('/locations');
  const flows = useList<FlowRow>('/flows');
  const [tab, setTab] = useState<'places' | 'journey'>('places');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const items: Item[] =
    tab === 'places'
      ? (locations.rows ?? [])
          .filter((l) => l.isPublic && l.qrSlug)
          .map((l) => ({
            id: l.id,
            title: hi(l.name),
            subtitle: l.roomNumber ? `Kamra ${l.roomNumber} · Aap yahan hain` : 'Aap yahan hain',
            pictogram: l.pictogram,
            url: `${origin}/?loc=${l.qrSlug}`,
          }))
      : (flows.rows ?? []).flatMap((f) =>
          f.nodes
            .filter((n) => n.type !== 'end')
            .map((n) => ({
              id: `${f.key}/${n.key}`,
              title: hi(n.title),
              subtitle: hi(f.name),
              pictogram: n.pictogram,
              url: `${origin}/journey/${f.key}/${n.key}`,
            })),
        );
  const printing = items.filter((i) => selected.has(i.id));
  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div>
      <div className="print:hidden">
        <h1 className="mb-2 text-2xl font-bold">QR codes</h1>
        <p className="mb-4 max-w-3xl text-slate-600">
          Tick the codes you need, then <strong>Print</strong> (choose "Save as PDF" to get a PDF),
          or download single codes as PNG. Print at least 6 cm wide so cheap phone cameras can read
          them.
        </p>
        <div className="mb-4 flex flex-wrap gap-2">
          <button
            type="button"
            className={tab === 'places' ? 'btn-primary' : 'btn-secondary'}
            onClick={() => setTab('places')}
          >
            "You are here" (rooms & places)
          </button>
          <button
            type="button"
            className={tab === 'journey' ? 'btn-primary' : 'btn-secondary'}
            onClick={() => setTab('journey')}
          >
            Journey steps (counters)
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setSelected(new Set(items.map((i) => i.id)))}
          >
            Select all
          </button>
          <button type="button" className="btn-secondary" onClick={() => setSelected(new Set())}>
            Clear
          </button>
          <button
            type="button"
            className="btn-primary"
            disabled={printing.length === 0}
            onClick={() => window.print()}
          >
            Print {printing.length || ''}
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <label
              key={item.id}
              className="flex cursor-pointer gap-3 rounded-lg border bg-white p-3"
            >
              <input
                type="checkbox"
                className="size-5"
                checked={selected.has(item.id)}
                onChange={() => toggle(item.id)}
              />
              <QrCard item={item} small />
            </label>
          ))}
        </div>
      </div>

      {/* Print layout: two codes per row on A4. */}
      <div className="hidden grid-cols-2 gap-6 print:grid">
        {printing.map((item) => (
          <div
            key={item.id}
            className="break-inside-avoid rounded border-2 border-black p-4 text-center"
          >
            <QrCard item={item} />
          </div>
        ))}
      </div>
    </div>
  );
}

function QrCard({ item, small }: { item: Item; small?: boolean }) {
  const [png, setPng] = useState<string | null>(null);
  useEffect(() => {
    void QRCode.toDataURL(item.url, { width: 600, margin: 2, errorCorrectionLevel: 'M' }).then(
      setPng,
    );
  }, [item.url]);
  return (
    <div className={small ? 'min-w-0 flex-1' : ''}>
      <div className={`flex items-center gap-2 ${small ? '' : 'justify-center'}`}>
        <Picto name={item.pictogram} className={small ? 'size-8' : 'size-16'} />
        <div className={small ? 'min-w-0' : ''}>
          <p className={`font-bold ${small ? 'truncate' : 'text-2xl'}`}>{item.title}</p>
          <p className={small ? 'truncate text-sm text-slate-600' : 'text-lg'}>{item.subtitle}</p>
        </div>
      </div>
      {png && (
        <img src={png} alt={item.url} className={small ? 'mt-2 size-32' : 'mx-auto mt-3 w-64'} />
      )}
      {small && png && (
        <a
          href={png}
          download={`qr-${item.id.replace(/\//g, '-')}.png`}
          className="text-sm text-emerald-800 underline"
        >
          Download PNG
        </a>
      )}
      {!small && <p className="mt-2 text-sm break-all">{item.url}</p>}
    </div>
  );
}
