/** Colors and fonts of the card. */

export interface Theme {
  bg: string;
  fg: string;
  /** Text on the placeholder */
  sub: string;
  /** Artist name and label */
  muted: string;
  accent: string;
  border: string;
  /** Placeholder for artwork that could not be fetched */
  placeholder: string;
}

/**
 * The accent ("NOW PLAYING" and the bars next to it) is blue so that the card is not mistaken for a Spotify product.
 *
 * - Spotify's Developer Policy (Visual Differentiation in Section VI) forbids color schemes that look like its own products. The former #1db954
 *   is Spotify's brand green, which is especially confusing on a card that also shows the official logo.
 * - Blue is clearly different from green, and small text stays readable on both backgrounds (contrast 10.2 in dark, 5.2 in light;
 *   WCAG AA requires 4.5).
 *
 * Do not go back to green when changing colors.
 */
export const THEMES = {
  dark: {
    bg: '#0e1013',
    fg: '#f2f4f7',
    sub: '#c7cdd6',
    muted: '#8b95a1',
    accent: '#7cc4ff',
    border: '#232931',
    placeholder: '#1e242b',
  },
  light: {
    bg: '#ffffff',
    fg: '#11151a',
    sub: '#39424d',
    muted: '#6b7681',
    accent: '#0969da',
    border: '#e4e8ed',
    placeholder: '#eceff3',
  },
} satisfies Record<string, Theme>;

export type ThemeName = keyof typeof THEMES;

/** Theme for things drawn in a single color, like the logo image. */
export function resolveTheme(name: string | undefined): ThemeName {
  return name === 'light' ? 'light' : 'dark';
}

/**
 * Themes that a card accepts. auto (the default) follows the viewer's dark or light setting.
 * With different defaults, the same card would change color depending on how it is embedded (embed.js, /embed, /badge.svg), so all of them use auto.
 */
export type ThemeOption = ThemeName | 'auto';

export function resolveThemeOption(name: string | undefined): ThemeOption {
  return name === 'light' || name === 'dark' ? name : 'auto';
}

/**
 * Font stack that can always show Japanese. The viewer's environment renders the SVG,
 * so this only sets the order of preference.
 */
export const FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', 'Segoe UI', 'Yu Gothic UI', sans-serif";
