import {
  advance,
  interpolate,
  remainingSteps,
  startPosition,
  type FlowDto,
  type FlowEdgeDto,
  type FlowNodeDto,
  type Position,
} from '@infodesk/shared';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Icon } from '../components/Icon';
import { Directions } from '../components/Directions';
import { LocationCard } from '../components/LocationCard';
import { Pictogram } from '../components/Pictogram';
import { ApiView } from '../components/States';
import { useApi } from '../lib/api';
import { useConfig } from '../lib/config';
import { getHereId, nearestHelpDesk, setHereId, usePlaces } from '../lib/places';

/**
 * Journey player: one node per screen. Progress (a list of positions, for Back) is saved in
 * localStorage so reopening the site resumes. URL /journey/<flow>/<node> lets printed QR codes
 * open the journey mid-way.
 */
export function Journey() {
  const state = useApi<FlowDto[]>('/api/flows');
  return <ApiView state={state}>{(flows) => <Player flows={flows} />}</ApiView>;
}

const STORAGE_KEY = 'infodesk:journey';

function loadHistory(): Position[] | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Position[]) : null;
  } catch {
    return null;
  }
}

function saveHistory(history: Position[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  } catch {
    // private mode / storage full: the journey still works, it just won't resume
  }
}

const top = (p: Position) => p[p.length - 1]!;

function defaultStart(flows: FlowDto[]): Position[] {
  const journey = flows.find((f) => f.isDefault) ?? flows.find((f) => f.kind === 'journey');
  return journey ? [startPosition(flows, journey.key)] : [];
}

/** Saved progress if it matches the URL (or there is no URL target), else a fresh start. */
function initialHistory(flows: FlowDto[], flowKey?: string, nodeKey?: string): Position[] {
  const saved = loadHistory();
  try {
    if (saved?.length) {
      // Throws if the content changed and a saved node no longer exists.
      saved.forEach((p) => startPosition(flows, top(p).flow, top(p).node));
      const current = top(saved[saved.length - 1]!);
      if (!flowKey || (current.flow === flowKey && current.node === nodeKey)) return saved;
    }
  } catch {
    // fall through to a fresh start
  }
  if (flowKey) {
    try {
      return [startPosition(flows, flowKey, nodeKey)];
    } catch {
      // unknown QR target: start from the beginning
    }
  }
  return defaultStart(flows);
}

function Player({ flows }: { flows: FlowDto[] }) {
  const { flowKey, nodeKey } = useParams();
  const navigate = useNavigate();
  const { t, ui, config } = useConfig();
  const [history, setHistory] = useState(() => initialHistory(flows, flowKey, nodeKey));

  const position = history[history.length - 1];
  const here = position && top(position);

  // A different /journey/<flow>/<node> link was opened while the player is showing.
  useEffect(() => {
    if (flowKey && here && (flowKey !== here.flow || nodeKey !== here.node)) {
      setHistory(initialHistory(flows, flowKey, nodeKey));
    }
    // Only react to URL changes, not to our own progress updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flowKey, nodeKey]);

  // Save progress and keep the URL pointing at the current node.
  useEffect(() => {
    saveHistory(history);
    if (here && (here.flow !== flowKey || here.node !== nodeKey)) {
      navigate(`/journey/${here.flow}/${here.node}`, { replace: true });
    }
    window.scrollTo(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [history]);

  if (!position || !here) return null;
  const flow = flows.find((f) => f.key === here.flow)!;
  const node = flow.nodes.find((n) => n.key === here.node)!;
  const edges = flow.edges.filter((e) => e.from === node.key);

  const go = (to?: string) => {
    // Finishing a step at a place means the patient is now there: routes start from it.
    if (node.type === 'step' && node.location) setHereId(node.location.id);
    setHistory((h) => [...h, advance(flows, position, to)]);
  };
  const back = () => setHistory((h) => (h.length > 1 ? h.slice(0, -1) : h));
  const restart = () => setHistory(defaultStart(flows));

  const vars = {
    scanShareApps: config.supportedApps.scanShare.join(' / '),
    phrApps: config.supportedApps.phr.join(' / '),
  };
  const text = (v: Parameters<typeof t>[0]) => interpolate(t(v), vars);
  const step = history.length;
  const total = step - 1 + remainingSteps(flows, position);

  return (
    <article>
      <div className="mb-4 flex items-center gap-3">
        <button
          type="button"
          onClick={back}
          disabled={history.length < 2}
          className="btn-icon disabled:opacity-40"
          aria-label={ui('nav.back')}
        >
          <Icon name="back" className="size-7" />
        </button>
        <div className="flex-1">
          <p className="text-center font-semibold">
            {ui('journey.step')} {step} / {total}
          </p>
          <div
            className="mt-1 h-3 overflow-hidden rounded-full bg-slate-200"
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={total}
            aria-valuenow={step}
            aria-label={ui('journey.step')}
          >
            <div className="h-full bg-brand" style={{ width: `${(step / total) * 100}%` }} />
          </div>
        </div>
        <Link to="/" className="btn-icon" aria-label={ui('nav.home')}>
          <Pictogram name="home" className="size-7" />
        </Link>
      </div>

      <div className="mb-5 flex flex-col items-center text-center">
        <Pictogram name={node.pictogram ?? 'question'} className="mb-3 size-24 text-brand" />
        <h1 className="text-2xl leading-tight font-bold">{text(node.title)}</h1>
        {node.body && <p className="mt-2 text-lg">{text(node.body)}</p>}
      </div>

      <div className="space-y-4">
        <AudioButton key={`${flow.key}/${node.key}`} node={node} />
        {node.photoUrl && (
          <img src={node.photoUrl} alt="" loading="lazy" className="w-full rounded-2xl" />
        )}
        {node.location && (
          <>
            <LocationCard location={node.location} title={ui('journey.whereToGo')} />
            <Directions key={node.location.id} location={node.location} />
          </>
        )}
        {node.links.map((l) =>
          l.url.startsWith('/') ? (
            <Link key={l.url} to={l.url} className="btn-secondary w-full">
              {t(l.label)}
            </Link>
          ) : (
            <a
              key={l.url}
              href={l.url}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary w-full"
            >
              {t(l.label)} ↗
            </a>
          ),
        )}

        {node.type === 'question' && <Answers edges={edges} onAnswer={go} />}
        {node.type === 'step' && (
          <button
            type="button"
            onClick={() => go()}
            className="btn-primary min-h-16 w-full text-xl"
          >
            {edges[0]?.label ? t(edges[0].label) : ui('journey.next')}
            <Icon name="chevron" className="size-8" />
          </button>
        )}
        {node.type === 'end' && (
          <div className="grid gap-3">
            <Link to="/help" className="btn-secondary w-full">
              <Pictogram name="help_desk" className="size-7" />
              {ui('home.helpDesk')}
            </Link>
            <a
              href={`tel:${config.emergencyNumber}`}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-red-700 px-5 text-lg font-bold text-white"
            >
              <Icon name="call" />
              {ui('header.emergency')} {config.emergencyNumber}
            </a>
            <Link to="/" className="btn-primary w-full">
              <Pictogram name="home" className="size-7" />
              {ui('nav.home')}
            </Link>
            <button type="button" onClick={restart} className="btn-secondary w-full">
              {ui('journey.restart')}
            </button>
          </div>
        )}

        {node.type !== 'end' && <HelpButton />}
      </div>
    </article>
  );
}

const TONES = {
  yes: 'border-green-700 bg-green-50 text-green-900',
  no: 'border-red-700 bg-red-50 text-red-900',
  neutral: 'border-slate-300 bg-white text-slate-900',
};

/** Answer buttons: icon + text + colour (never colour alone). Two yes/no answers sit side by side. */
function Answers({ edges, onAnswer }: { edges: FlowEdgeDto[]; onAnswer: (to: string) => void }) {
  const { t } = useConfig();
  const sideBySide = edges.length === 2 && edges.every((e) => e.tone !== 'neutral');
  return (
    <div className={sideBySide ? 'grid grid-cols-2 gap-3' : 'grid gap-3'}>
      {edges.map((e) => (
        <button
          key={e.to}
          type="button"
          onClick={() => onAnswer(e.to)}
          className={`flex min-h-20 items-center gap-3 rounded-2xl border-4 p-4 text-xl font-bold active:scale-[0.98] ${
            sideBySide ? 'min-h-36 flex-col justify-center' : ''
          } ${TONES[e.tone]}`}
        >
          <Pictogram
            name={e.pictogram ?? 'question'}
            className={sideBySide ? 'size-16' : 'size-12'}
          />
          <span className={sideBySide ? 'text-2xl' : 'text-left'}>{t(e.label)}</span>
        </button>
      ))}
    </div>
  );
}

/** Big "Sunein" button when the step has a recording. Never autoplays. */
function AudioButton({ node }: { node: FlowNodeDto }) {
  const { t, ui, isEnabled } = useConfig();
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const src = t(node.audio);
  if (!src || !isEnabled('audio')) return null;
  const toggle = () => {
    const audio = ref.current;
    if (!audio) return;
    if (audio.paused) void audio.play();
    else audio.pause();
  };
  return (
    <>
      <audio
        ref={ref}
        src={src}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      <button type="button" onClick={toggle} className="btn-secondary min-h-16 w-full text-xl">
        <Pictogram name="audio" className="size-8 text-brand" />
        {playing ? ui('journey.stopListening') : ui('journey.listen')}
      </button>
    </>
  );
}

/** "Madad chahiye": the nearest help desk on the map, or the help page if none is pinned. */
function HelpButton() {
  const { ui } = useConfig();
  const { locations } = usePlaces();
  const desk = locations && nearestHelpDesk(locations, getHereId());
  return (
    <Link to={desk ? `/map?loc=${desk.id}` : '/help'} className="btn-secondary w-full">
      <Pictogram name="help_desk" className="size-7" />
      {ui('journey.needHelp')}
    </Link>
  );
}
