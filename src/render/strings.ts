/** Fixed text of the card, in English (lang="en"). */
export const STRINGS = {
  nowPlaying: 'NOW PLAYING',
  lastPlayed: 'LAST PLAYED',
  nothingPlaying: 'NOTHING PLAYING',
  unavailableLabel: 'UNAVAILABLE',
  idle: 'Nothing is playing right now',
  unavailable: 'Could not load the track',
  speechPlaying: 'Now playing',
  speechLastPlayed: 'Last played',
  /** In the band at the bottom of a card with a track. One of the texts that Spotify's guidelines allow for a link to Spotify */
  listenOnSpotify: 'LISTEN ON SPOTIFY',
  /** Added for screen readers where the card is a link */
  openInSpotify: ' (opens in Spotify)',
  noArt: 'no art',
  /** In place of the track where the image is shown too small for the logo. One string for each line */
  tooSmall: ['Too small to', 'show the track'],
} as const;
