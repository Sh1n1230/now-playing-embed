/**
 * The official Spotify logo (full logo). Track information must always carry it as attribution.
 *
 * The logo is a trademark of Spotify AB and is not covered by the MIT license of this repository. Keep its shape and proportions, and use only white or black.
 * The repository does not contain its shape. The build gets it from https://developer.spotify.com/documentation/design (tools/spotifyLogo.ts).
 */
import PATHS from 'virtual:spotify-logo';
import { LOGO_WIDTH } from './layout.js';
import type { ThemeName } from './theme.js';

/** Part of the hash in tools/spotifyLogo.ts, so it always fits the downloaded shape. */
const VIEW_BOX = { width: 823.46, height: 225.25 };

const heightFor = (width: number) => (width * VIEW_BOX.height) / VIEW_BOX.width;

export const LOGO_HEIGHT = heightFor(LOGO_WIDTH);

/** Height, and the clear space that the guidelines require on all sides (half the height of the icon, which is a little less than the logo). */
export function logoBox(width: number): { height: number; clearSpace: number } {
  const height = heightFor(width);
  return { height, clearSpace: height / 2 };
}

/** White on dark backgrounds and black on light ones. Green is only allowed on pure black or white. */
export const LOGO_COLORS: Record<ThemeName, string> = { dark: '#fff', light: '#000' };

/** attributes is for things like the position (x and y) when placed inside another SVG. */
export function renderSpotifyLogo(theme: ThemeName, attributes = '', width: number = LOGO_WIDTH): string {
  const paths = PATHS.map((d) => `<path d="${d}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" ${attributes} width="${width}" height="${heightFor(width).toFixed(2)}" viewBox="0 0 ${VIEW_BOX.width} ${VIEW_BOX.height}" fill="${LOGO_COLORS[theme]}" aria-hidden="true">${paths}</svg>`;
}
