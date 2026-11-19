/** Current time. Tests replace it with `setNow()` to make "today" deterministic. */
let override: (() => Date) | null = null;

export function now(): Date {
  return override ? override() : new Date();
}

export function setNow(fn: (() => Date) | null): void {
  override = fn;
}
