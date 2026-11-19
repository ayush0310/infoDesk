import { useConfig } from '../lib/config';
import { Icon } from './Icon';

export function Loading() {
  const { ui } = useConfig();
  return (
    <p role="status" className="py-10 text-center text-slate-600">
      {ui('app.loading')}
    </p>
  );
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  const { ui } = useConfig();
  return (
    <div
      role="alert"
      className="my-6 rounded-2xl border-2 border-red-200 bg-red-50 p-5 text-center"
    >
      <p>{ui('app.loadError')}</p>
      <button type="button" onClick={onRetry} className="btn-primary mt-4">
        {ui('app.retry')}
      </button>
    </div>
  );
}

export function StaleBanner() {
  const { ui } = useConfig();
  return (
    <p
      role="status"
      className="mb-4 flex items-center gap-2 rounded-xl bg-amber-100 p-3 text-amber-950"
    >
      <Icon name="offline" className="size-6 shrink-0" />
      {ui('app.offline')}
    </p>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl bg-slate-100 p-5 text-center text-slate-700">{children}</p>;
}

/** Renders loading / error / content for a useApi() result. */
export function ApiView<T>({
  state,
  children,
}: {
  state: {
    data: T | undefined;
    loading: boolean;
    error: boolean;
    stale: boolean;
    reload: () => void;
  };
  children: (data: T) => React.ReactNode;
}) {
  if (state.data === undefined) {
    return state.error ? <LoadError onRetry={state.reload} /> : <Loading />;
  }
  return (
    <>
      {state.stale && <StaleBanner />}
      {children(state.data)}
    </>
  );
}
