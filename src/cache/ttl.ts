/**
 * How long the Worker reuses a playback state. Shorter gets close to Spotify's limits, and longer makes "now playing" stale.
 * The card of /embed is not updated more often than this, because it would only get the same answer (src/render/embedOptions.ts).
 * It is in its own file so that the options do not depend on the caches.
 *
 * This value is also the minimum and the default of refresh in /embed, which is part of the public API (docs/versioning.md).
 * Changing it is a change to the public API, so write it in CHANGELOG.md.
 */
export const NOW_PLAYING_TTL_SECONDS = 30;
