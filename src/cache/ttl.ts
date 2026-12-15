/**
 * How long the Worker reuses a playback state. Shorter gets close to Spotify's limits, and longer makes "now playing" stale.
 * embed.js does not ask more often than this, because it would only get the same answer. It is in its own file so that the
 * bundle of embed.js does not include the caches.
 */
export const NOW_PLAYING_TTL_SECONDS = 30;
