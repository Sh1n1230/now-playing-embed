/**
 * What the card says. The SVG card and the HTML card only decide how to draw it, so the same state always has the same text,
 * time, and description for screen readers.
 */
import type { NowPlayingResponse, TrackSummary } from '../types/index.js';
import { formatDateTime } from './dateTime.js';
import { STRINGS } from './strings.js';

export interface CardContent {
  playing: boolean;
  label: string;
  /** Time of the last played track. Empty while playing, or if it is not known */
  when: string;
  track: TrackSummary | null;
  /** Shown in place of the track. Empty if there is one */
  message: string;
  /** The whole card for screen readers */
  speech: string;
}

/** Between the label and the time */
export const LABEL_SEPARATOR = ' · ';

/**
 * @param nowPlaying null if it could not be loaded
 * @param timeZone IANA name. undefined means the time zone of the device that runs this
 */
export function describeCard(nowPlaying: NowPlayingResponse | null, timeZone?: string): CardContent {
  if (!nowPlaying) return withoutTrack(STRINGS.unavailableLabel, STRINGS.unavailable);
  const { track, is_playing: playing, played_at: playedAt } = nowPlaying;
  if (!track) return withoutTrack(STRINGS.nothingPlaying, STRINGS.idle);

  const when = playing ? '' : formatIfDate(playedAt, timeZone);
  const state = playing ? STRINGS.speechPlaying : `${STRINGS.speechLastPlayed}${when && ` (${when})`}`;
  return {
    playing,
    label: playing ? STRINGS.nowPlaying : STRINGS.lastPlayed,
    when,
    track,
    message: '',
    // Without an artist, do not end with "by"
    speech: `${state}: ${track.artist ? `${track.name} by ${track.artist}` : track.name}${track.explicit ? STRINGS.speechExplicit : ''}`,
  };
}

const withoutTrack = (label: string, message: string): CardContent => ({
  playing: false,
  label,
  when: '',
  track: null,
  message,
  speech: message,
});

function formatIfDate(iso: string | null, timeZone: string | undefined): string {
  const date = new Date(iso ?? NaN);
  return Number.isNaN(date.getTime()) ? '' : formatDateTime(date, timeZone);
}
