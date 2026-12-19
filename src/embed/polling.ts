/**
 * Requests for the card: none while the tab is hidden, one as soon as it is visible again, each aborted after TIMEOUT_MS.
 * The interval doubles after every consecutive failure (up to MAX_DELAY_MS).
 */

const TIMEOUT_MS = 10_000;
const MAX_DELAY_MS = 15 * 60 * 1000;

/** After this many failures in a row, stop showing the previous track and say that it could not be loaded. */
const STALE_AFTER_FAILURES = 3;

export interface Polling<T> {
  url: string;
  refreshMs: number;
  /** Polling ends once this returns false */
  isActive: () => boolean;
  /** Reads a successful response, or a 429, whose page still has a card (src/app.ts). Throwing counts as a failure */
  read: (res: Response) => Promise<T>;
  /** null if the track could not be loaded */
  show: (value: T | null) => void;
}

/** The page already shows a card when this starts, so the first request waits for the interval. */
export function startPolling<T>({ url, refreshMs, isActive, read, show }: Polling<T>): void {
  let failures = 0;
  let loading = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  /** No requests before this time, when Retry-After ends (becoming visible again respects it too) */
  let notBeforeMs = 0;

  async function load(): Promise<T> {
    const controller = new AbortController();
    const abort = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, { headers: { Accept: 'text/html' }, signal: controller.signal });
      if (res.status === 429 || res.status === 503) notBeforeMs = Date.now() + retryAfterMs(res);
      // Over the rate limit of the Worker, the page has the card that the Worker can still draw (the cached track, or
      // "could not load"). Show it, and wait for Retry-After. Other failures have no card worth showing
      if (!res.ok && res.status !== 429) throw new Error(`request failed: ${res.status}`);
      return await read(res);
    } finally {
      clearTimeout(abort);
    }
  }

  async function refresh(): Promise<void> {
    // Cancel a pending timer (keeps a single cycle even when called because the tab became visible)
    if (timer !== null) clearTimeout(timer);
    timer = null;
    if (!isActive()) {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      return;
    }
    // Do not call the API for a card that nobody sees. onVisibilityChange refreshes as soon as it is visible again
    if (document.hidden || loading) return;
    loading = true;
    const value = await load().catch(() => null);
    loading = false;

    failures = value === null ? Math.min(failures + 1, 10) : 0;
    // A single failure keeps the card and leaves it to the next update. After repeated failures, though, say that the track
    // could not be loaded, so that one that ended long ago does not stay "NOW PLAYING" (a success restores it).
    // A Retry-After longer than the interval (such as Spotify's quota) means no more failures for a long time, so say it at once
    const waitsLong = notBeforeMs - Date.now() > refreshMs;
    if (value !== null || failures >= STALE_AFTER_FAILURES || waitsLong) show(value);
    schedule();
  }

  function schedule(): void {
    const delay = Math.min(refreshMs * 2 ** failures, Math.max(refreshMs, MAX_DELAY_MS));
    timer = setTimeout(() => void refresh(), Math.max(delay, notBeforeMs - Date.now()));
  }

  function onVisibilityChange(): void {
    if (document.hidden) return;
    if (Date.now() >= notBeforeMs) void refresh();
    // Do not refresh before Retry-After ends. Keep a pending timer, or start a new one if it fired while hidden
    else if (timer === null && !loading) schedule();
  }

  document.addEventListener('visibilitychange', onVisibilityChange);
  schedule();
}

/** Retry-After (seconds) of a 429 or 503. */
function retryAfterMs(res: Response): number {
  const value = res.headers.get('Retry-After');
  return value !== null && /^\d+$/.test(value) ? Number(value) * 1000 : 0;
}
