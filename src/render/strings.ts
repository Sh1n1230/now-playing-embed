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
  /** Added to the speech of an explicit track, which the badge shows only visually */
  speechExplicit: ', explicit',
  /** In the badge of explicit tracks, as in the sample of Spotify's guidelines (the age mark of South Korea) */
  explicitBadge: '19',
  /** In the band at the bottom of a card with a track. One of the texts that Spotify's guidelines allow for a link to Spotify */
  listenOnSpotify: 'LISTEN ON SPOTIFY',
  /** Added for screen readers where the card is a link */
  openInSpotify: ' (opens in Spotify)',
  noArt: 'no art',
  /** In place of the track where the image is shown too small for the logo. One string for each line */
  tooSmall: ['Too small to', 'show the track'],
} as const;
