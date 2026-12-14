/**
 * Requests for the card: none while the tab is hidden, one as soon as it is visible again, each aborted after TIMEOUT_MS.
 * The interval doubles after every consecutive failure (up to MAX_DELAY_MS).
 */
import type { NowPlayingResponse } from '../types/index.js';

const TIMEOUT_MS = 10_000;
const MAX_DELAY_MS = 15 * 60 * 1000;

/** After this many failures in a row, stop showing the previous track and say that it could not be loaded. */
const STALE_AFTER_FAILURES = 3;

export interface Polling {
  url: string;
  refreshMs: number;
  /** Polling ends once this returns false (for example when navigation in an SPA removed the card) */
  isActive: () => boolean;
  /** null if the track could not be loaded */
  show: (nowPlaying: NowPlayingResponse | null) => void;
}

export function startPolling({ url, refreshMs, isActive, show }: Polling): void {
  let failures = 0;
  let shown = false;
  let loading = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  /** No requests before this time, when Retry-After ends (becoming visible again respects it too) */
  let notBeforeMs = 0;

  async function load(): Promise<NowPlayingResponse> {
    const controller = new AbortController();
    const abort = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
      if (!res.ok) {
        if (res.status === 429 || res.status === 503) notBeforeMs = Date.now() + retryAfterMs(res);
        throw new Error(`request failed: ${res.status}`);
      }
      return (await res.json()) as NowPlayingResponse;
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
    const nowPlaying = await load().catch(() => null);
    loading = false;

    failures = nowPlaying ? 0 : Math.min(failures + 1, 10);
    // A single failure keeps the card and leaves it to the next update. After repeated failures, though, say that the track
    // could not be loaded, so that one that ended long ago does not stay "NOW PLAYING" (a success restores it)
    if (nowPlaying || !shown || failures >= STALE_AFTER_FAILURES) show(nowPlaying);
    shown = true;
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
  void refresh();
}

/** Retry-After (seconds) of a 429 or 503. */
function retryAfterMs(res: Response): number {
  const value = res.headers.get('Retry-After');
  return value !== null && /^\d+$/.test(value) ? Number(value) * 1000 : 0;
}
