/**
 * Fixed text of the card, in English (lang="en"). public/embed.js is a static file that skips the build and cannot import this,
 * so it has the same text (a spec checks that they match).
 */
export const STRINGS = {
  nowPlaying: 'NOW PLAYING',
  lastPlayed: 'LAST PLAYED',
  nothingPlaying: 'NOTHING PLAYING',
  unavailableLabel: 'UNAVAILABLE',
  idle: 'Nothing is playing right now',
  unavailable: 'Could not load the track',
  speechPlaying: 'Now playing',
  speechLastPlayed: 'Last played',
  noArt: 'no art',
} as const;
