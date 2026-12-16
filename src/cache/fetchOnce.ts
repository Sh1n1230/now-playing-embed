/**
 * Lets one request fetch a value while the others that need it wait for the cache.
 *
 * Requests must not await each other's Promises (src/cache/index.ts explains why), so all they share is a mark that says
 * a fetch is in progress. The others look at the cache again and again, with timers of their own.
 */

/**
 * How long a mark counts. The client of the fetching request may disconnect, and Workers may then stop that request without
 * running its `finally`, so a mark cannot be trusted forever. Fetches normally take about a second. If Spotify is slower
 * than this, one more request calls it, but not all of them.
 */
export const MARK_TTL_MS = 3_000;

const POLL_INTERVAL_MS = 50;

/** Fetches in progress. The object tells whether a mark is still the one that a request has set. */
const marks = new Map<string, { expiresAt: number }>();

/** For tests. Forgets the fetches in progress. */
export function resetFetchOnce(): void {
  marks.clear();
}

/**
 * @param read Returns the cached value, or undefined if there is none. Throws to pass on a remembered failure
 * @param fetchAndCache Fetches the value and puts it where `read` finds it. A failure that it does not remember reaches
 *   only its own request, and the next one tries again
 */
export async function fetchOnce<T>(
  key: string,
  read: () => T | undefined,
  fetchAndCache: () => Promise<T>,
): Promise<T> {
  for (;;) {
    const cached = read();
    if (cached !== undefined) return cached;
    // Nothing is awaited between this check and setting the mark, so only one request gets past it
    if (Date.now() >= (marks.get(key)?.expiresAt ?? 0)) break;
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }

  const mark = { expiresAt: Date.now() + MARK_TTL_MS };
  marks.set(key, mark);
  try {
    return await fetchAndCache();
  } finally {
    if (marks.get(key) === mark) marks.delete(key);
  }
}
