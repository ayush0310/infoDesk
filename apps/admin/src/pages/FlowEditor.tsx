import {
  DEFAULT_LANG,
  NODE_TYPES,
  validateFlows,
  type Graph,
  type LocalizedText,
} from '@infodesk/shared';
import { useEffect, useMemo, useState } from 'react';
import {
  Label,
  LocalizedInput,
  MediaInput,
  PictogramSelect,
  inputClass,
} from '../components/fields';
import { api, ApiError } from '../lib/api';
import { useList } from '../lib/useList';
import { useLookups } from './ResourcePage';

const hi = (v: unknown) => (v as LocalizedText | null)?.[DEFAULT_LANG] ?? '';

type NodeType = (typeof NODE_TYPES)[number];
type Tone = 'yes' | 'no' | 'neutral';

interface DraftNode {
  key: string;
  type: NodeType;
  title: LocalizedText;
  body: LocalizedText | null;
  pictogram: string | null;
  locationId: string | null;
  routeId: string | null;
  photo: string | null;
  audio: LocalizedText | null;
  links: { label: LocalizedText; url: string }[];
  moduleKey: string | null;
}
interface DraftEdge {
  from: string;
  to: string;
  label: LocalizedText | null;
  pictogram: string | null;
  tone: Tone;
}
interface Draft {
  startKey: string;
  nodes: DraftNode[];
  edges: DraftEdge[];
}

interface FlowRow {
  id: string;
  key: string;
  kind: 'journey' | 'module';
  name: LocalizedText;
  description: LocalizedText | null;
  isDefault: boolean;
  startNode: { key: string } | null;
  nodes: (Omit<DraftNode, 'moduleKey'> & { id: string; moduleFlowId: string | null })[];
  edges: {
    fromNodeId: string;
    toNodeId: string;
    label: LocalizedText | null;
    pictogram: string | null;
    tone: Tone;
  }[];
}

const TYPE_LABEL: Record<NodeType, string> = {
  question: 'Question (answer buttons)',
  step: 'Step (one "Aage badhein" button)',
  module_ref: 'Run a module (e.g. Payment)',
  end: 'End',
};

function toDraft(flow: FlowRow, flows: FlowRow[]): Draft {
  const keyOf = new Map(flow.nodes.map((n) => [n.id, n.key]));
  return {
    startKey: flow.startNode?.key ?? flow.nodes[0]?.key ?? '',
    nodes: flow.nodes.map(({ id: _id, moduleFlowId, ...n }) => ({
      ...n,
      links: n.links ?? [],
      moduleKey: flows.find((f) => f.id === moduleFlowId)?.key ?? null,
    })),
    edges: flow.edges.map((e) => ({
      from: keyOf.get(e.fromNodeId)!,
      to: keyOf.get(e.toNodeId)!,
      label: e.label,
      pictogram: e.pictogram,
      tone: e.tone,
    })),
  };
}

const asGraph = (key: string, d: Draft): Graph => ({
  key,
  startKey: d.startKey,
  nodes: d.nodes.map((n) => ({ key: n.key, type: n.type, moduleKey: n.moduleKey })),
  edges: d.edges.map((e) => ({ from: e.from, to: e.to })),
});

/** Form-based editor for journeys and modules: one card per node, answers listed under it. */
export function FlowEditor() {
  const { rows: flows, reload } = useList<FlowRow>('/flows');
  const [flowId, setFlowId] = useState<string | null>(null);
  const flow = flows?.find((f) => f.id === flowId) ?? flows?.find((f) => f.isDefault) ?? flows?.[0];
  const [draft, setDraft] = useState<Draft | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string; problems?: string[] } | null>(
    null,
  );
  const lookups = useLookups(['locations']);

  useEffect(() => {
    if (flow && flows) setDraft(toDraft(flow, flows));
  }, [flow, flows]);

  const problems = useMemo(() => {
    if (!flows || !flow || !draft) return [];
    const graphs = flows.map((f) =>
      f.id === flow.id ? asGraph(f.key, draft) : asGraph(f.key, toDraft(f, flows)),
    );
    return validateFlows(graphs).filter((p) => p.includes(`"${flow.key}"`));
  }, [flows, flow, draft]);

  if (!flows || !flow || !draft) return <p>Loading…</p>;

  const setNode = (i: number, patch: Partial<DraftNode>) =>
    setDraft((d) => {
      if (!d) return d;
      const old = d.nodes[i]!;
      const renamed = patch.key !== undefined && patch.key !== old.key ? patch.key : null;
      const rename = (k: string) => (renamed && k === old.key ? renamed : k);
      return {
        startKey: rename(d.startKey),
        nodes: d.nodes.map((n, j) => (j === i ? { ...n, ...patch } : n)),
        edges: d.edges.map((e) => ({ ...e, from: rename(e.from), to: rename(e.to) })),
      };
    });
  const setEdge = (e: DraftEdge, patch: Partial<DraftEdge>) =>
    setDraft((d) => d && { ...d, edges: d.edges.map((x) => (x === e ? { ...x, ...patch } : x)) });
  const move = (i: number, by: number) =>
    setDraft((d) => {
      if (!d || i + by < 0 || i + by >= d.nodes.length) return d;
      const nodes = [...d.nodes];
      [nodes[i], nodes[i + by]] = [nodes[i + by]!, nodes[i]!];
      return { ...d, nodes };
    });
  const removeNode = (key: string) =>
    setDraft(
      (d) =>
        d && {
          ...d,
          nodes: d.nodes.filter((n) => n.key !== key),
          edges: d.edges.filter((e) => e.from !== key && e.to !== key),
        },
    );
  const addNode = () =>
    setDraft((d) => {
      if (!d) return d;
      let n = d.nodes.length + 1;
      while (d.nodes.some((x) => x.key === `step-${n}`)) n++;
      return {
        ...d,
        nodes: [
          ...d.nodes,
          {
            key: `step-${n}`,
            type: 'step',
            title: { [DEFAULT_LANG]: 'Naya step' },
            body: null,
            pictogram: null,
            locationId: null,
            routeId: null,
            photo: null,
            audio: null,
            links: [],
            moduleKey: null,
          },
        ],
      };
    });

  const save = async () => {
    setMessage(null);
    try {
      await api(`/flows/${flow.id}/graph`, { method: 'PUT', json: draft });
      setMessage({ ok: true, text: 'Saved. Patients see the change within a minute.' });
      reload();
    } catch (err) {
      setMessage({
        ok: false,
        text: (err as Error).message,
        problems: err instanceof ApiError ? err.details?.problems : undefined,
      });
    }
  };

  const preview = (nodeKey: string) =>
    window.open(`${window.location.origin}/journey/${flow.key}/${nodeKey}`, '_blank');
  const modules = flows.filter((f) => f.kind === 'module' && f.key !== flow.key);

  return (
    <div className="max-w-4xl space-y-4">
      <h1 className="text-2xl font-bold">Journey editor</h1>
      <div className="flex flex-wrap items-end gap-3">
        <Label label="Flow">
          <select
            className={inputClass}
            value={flow.id}
            onChange={(e) => setFlowId(e.target.value)}
          >
            {flows.map((f) => (
              <option key={f.id} value={f.id}>
                {hi(f.name)} ({f.kind === 'module' ? 'module' : 'journey'}
                {f.isDefault ? ', default' : ''})
              </option>
            ))}
          </select>
        </Label>
        <NewFlowButton
          onCreated={(id) => {
            reload();
            setFlowId(id);
          }}
        />
      </div>

      <Label label="First screen">
        <select
          className={inputClass}
          value={draft.startKey}
          onChange={(e) => setDraft({ ...draft, startKey: e.target.value })}
        >
          {draft.nodes.map((n) => (
            <option key={n.key} value={n.key}>
              {hi(n.title)} ({n.key})
            </option>
          ))}
        </select>
      </Label>

      <ol className="space-y-3">
        {draft.nodes.map((node, i) => {
          const edges = draft.edges.filter((e) => e.from === node.key);
          return (
            <li key={i} className="rounded-lg border bg-white p-4">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="rounded bg-slate-100 px-2 py-0.5 text-sm">{i + 1}</span>
                <strong className="flex-1">{hi(node.title) || node.key}</strong>
                <button type="button" className="text-sm underline" onClick={() => move(i, -1)}>
                  Up
                </button>
                <button type="button" className="text-sm underline" onClick={() => move(i, 1)}>
                  Down
                </button>
                <button
                  type="button"
                  className="text-sm text-emerald-800 underline"
                  onClick={() => preview(node.key)}
                >
                  Preview as patient
                </button>
                <button
                  type="button"
                  className="text-sm text-red-700 underline"
                  onClick={() => removeNode(node.key)}
                >
                  Delete
                </button>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <Label label="Type">
                  <select
                    className={inputClass}
                    value={node.type}
                    onChange={(e) => setNode(i, { type: e.target.value as NodeType })}
                  >
                    {NODE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {TYPE_LABEL[t]}
                      </option>
                    ))}
                  </select>
                </Label>
                <Label label="Key (used in QR links)" help="lowercase-with-dashes">
                  <input
                    className={inputClass}
                    value={node.key}
                    onChange={(e) => setNode(i, { key: e.target.value })}
                  />
                </Label>
                <Label label="Title (1 short line)">
                  <LocalizedInput
                    value={node.title}
                    onChange={(v) => setNode(i, { title: v ?? {} })}
                  />
                </Label>
                <Label label="Pictogram">
                  <PictogramSelect
                    value={node.pictogram}
                    onChange={(v) => setNode(i, { pictogram: v })}
                    optional
                  />
                </Label>
              </div>
              {node.type === 'module_ref' ? (
                <Label label="Module to run">
                  <select
                    className={inputClass}
                    value={node.moduleKey ?? ''}
                    onChange={(e) => setNode(i, { moduleKey: e.target.value || null })}
                  >
                    <option value="">— choose —</option>
                    {modules.map((m) => (
                      <option key={m.key} value={m.key}>
                        {hi(m.name)}
                      </option>
                    ))}
                  </select>
                </Label>
              ) : (
                <details className="mt-3">
                  <summary className="cursor-pointer text-sm text-emerald-800">
                    Text, place, photo, audio and links
                  </summary>
                  <div className="mt-3 grid gap-3">
                    <Label
                      label="Text (1–2 short lines)"
                      help="You can use {scanShareApps} and {phrApps}."
                    >
                      <LocalizedInput
                        value={node.body}
                        onChange={(v) => setNode(i, { body: v })}
                        multiline
                      />
                    </Label>
                    <Label label='Where to go ("Kahan jaana hai")'>
                      <select
                        className={inputClass}
                        value={node.locationId ?? ''}
                        onChange={(e) => setNode(i, { locationId: e.target.value || null })}
                      >
                        <option value="">— no place —</option>
                        {lookups.locations.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </Label>
                    <Label label="Photo (optional)">
                      <MediaInput
                        kind="image"
                        value={node.photo}
                        onChange={(k) => setNode(i, { photo: k })}
                      />
                    </Label>
                    <Label label='Audio for "Sunein" (optional, mp3)'>
                      <MediaInput
                        kind="audio"
                        value={node.audio?.[DEFAULT_LANG] ?? null}
                        onChange={(k) =>
                          setNode(i, { audio: k ? { ...node.audio, [DEFAULT_LANG]: k } : null })
                        }
                      />
                    </Label>
                    <div className="space-y-2">
                      <span className="block text-sm font-semibold text-slate-700">
                        Link buttons
                      </span>
                      {node.links.map((l, j) => (
                        <div key={j} className="flex gap-2">
                          <LocalizedInput
                            value={l.label}
                            onChange={(v) =>
                              setNode(i, {
                                links: node.links.map((x, k) =>
                                  k === j ? { ...x, label: v ?? {} } : x,
                                ),
                              })
                            }
                          />
                          <input
                            className={inputClass}
                            value={l.url}
                            placeholder="https://… or /doctors"
                            onChange={(e) =>
                              setNode(i, {
                                links: node.links.map((x, k) =>
                                  k === j ? { ...x, url: e.target.value } : x,
                                ),
                              })
                            }
                          />
                          <button
                            type="button"
                            className="text-red-700 underline"
                            onClick={() =>
                              setNode(i, { links: node.links.filter((_, k) => k !== j) })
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
                          setNode(i, {
                            links: [...node.links, { label: { [DEFAULT_LANG]: '' }, url: '' }],
                          })
                        }
                      >
                        + Add link
                      </button>
                    </div>
                  </div>
                </details>
              )}
              {node.type !== 'end' && (
                <div className="mt-4 space-y-2 border-t pt-3">
                  <span className="block text-sm font-semibold text-slate-700">
                    {node.type === 'question' ? 'Answers' : 'Next'}
                  </span>
                  {edges.map((e, j) => (
                    <div key={j} className="flex flex-wrap items-center gap-2">
                      {node.type === 'question' && (
                        <>
                          <div className="w-44">
                            <LocalizedInput
                              value={e.label}
                              onChange={(v) => setEdge(e, { label: v })}
                            />
                          </div>
                          <select
                            className={`${inputClass} w-28`}
                            value={e.tone}
                            onChange={(ev) => setEdge(e, { tone: ev.target.value as Tone })}
                          >
                            <option value="yes">Yes (green)</option>
                            <option value="no">No (red)</option>
                            <option value="neutral">Neutral</option>
                          </select>
                          <div className="w-56">
                            <PictogramSelect
                              value={e.pictogram}
                              onChange={(v) => setEdge(e, { pictogram: v })}
                              optional
                            />
                          </div>
                        </>
                      )}
                      <span>→</span>
                      <select
                        className={`${inputClass} w-56`}
                        value={e.to}
                        onChange={(ev) => setEdge(e, { to: ev.target.value })}
                      >
                        {draft.nodes
                          .filter((n) => n.key !== node.key)
                          .map((n) => (
                            <option key={n.key} value={n.key}>
                              {hi(n.title)} ({n.key})
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        className="text-sm text-red-700 underline"
                        onClick={() =>
                          setDraft({ ...draft, edges: draft.edges.filter((x) => x !== e) })
                        }
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  {(node.type === 'question' || edges.length === 0) && (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          edges: [
                            ...draft.edges,
                            {
                              from: node.key,
                              to: draft.nodes.find((n) => n.key !== node.key)?.key ?? node.key,
                              label: node.type === 'question' ? { [DEFAULT_LANG]: 'Haan' } : null,
                              pictogram: null,
                              tone: 'neutral',
                            },
                          ],
                        })
                      }
                    >
                      + {node.type === 'question' ? 'Add answer' : 'Set next'}
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <button type="button" className="btn-secondary" onClick={addNode}>
        + Add step
      </button>

      <div className="sticky bottom-0 space-y-2 border-t bg-slate-50 py-3">
        {problems.length > 0 && (
          <ul className="list-disc rounded bg-amber-50 p-3 pl-8 text-sm text-amber-900">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        {message && (
          <div className={message.ok ? 'text-emerald-800' : 'text-red-700'}>
            {message.text}
            {message.problems && (
              <ul className="list-disc pl-6">
                {message.problems.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        <button
          type="button"
          className="btn-primary"
          disabled={problems.length > 0}
          onClick={() => void save()}
        >
          Save flow
        </button>
      </div>
    </div>
  );
}

function NewFlowButton({ onCreated }: { onCreated: (id: string) => void }) {
  const create = async () => {
    const key = prompt('Short key for the new flow (lowercase-with-dashes), e.g. "follow-up"');
    if (!key) return;
    const name = prompt('Name shown to editors and patients (Hinglish)') ?? key;
    const kind = confirm('Is this a reusable module (OK) or a journey (Cancel)?')
      ? 'module'
      : 'journey';
    try {
      const flow = await api<{ id: string }>('/flows', {
        method: 'POST',
        json: { key, kind, name: { [DEFAULT_LANG]: name } },
      });
      onCreated(flow.id);
    } catch (err) {
      alert((err as Error).message);
    }
  };
  return (
    <button type="button" className="btn-secondary" onClick={() => void create()}>
      + New flow
    </button>
  );
}
