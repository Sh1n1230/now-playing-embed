/**
 * How long the Worker reuses a playback state. Shorter gets close to Spotify's limits, and longer makes "now playing" stale.
 * The card of /embed is not updated more often than this, because it would only get the same answer (src/render/embedOptions.ts).
 * It is in its own file so that the options do not depend on the caches.
 */
export const NOW_PLAYING_TTL_SECONDS = 30;
