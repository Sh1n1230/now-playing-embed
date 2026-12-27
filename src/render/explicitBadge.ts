/**
 * The badge of explicit tracks: "19" in a red circle, right after the title.
 *
 * Spotify's Design & Branding Guidelines ("Displaying explicit content") require a badge next to the title of explicit tracks
 * for viewers in South Korea, and show this mark (the age mark of South Korea) as the sample. A card cannot tell where its
 * viewers are, so it always shows the badge (docs/display-rules.md). The shape and the colors follow the two samples
 * of the guidelines, one for a white background and one for a dark one.
 */
import { STRINGS } from './strings.js';
import type { ThemeName } from './theme.js';

interface BadgeColors {
  disc: string;
  ring: string;
  text: string;
}

/** Measured from the samples: a red ring around dark text on white, and white text on a filled red circle on dark */
export const BADGE_COLORS = {
  light: { disc: '#ffffff', ring: '#e22134', text: '#231f20' },
  dark: { disc: '#aa1725', ring: '#aa1725', text: '#ffffff' },
} satisfies Record<ThemeName, BadgeColors>;

export interface BadgeBox {
  diameter: number;
  /** From the end of the title to the badge (px) */
  gap: number;
  /** Width of the ring (px). The ring of the sample takes a tenth of its diameter */
  ring: number;
  fontSize: number;
}

/** Size of the badge after a title of this font size (px). About as tall as the capitals and the descenders of the title */
export function explicitBadgeBox(titleSize: number): BadgeBox {
  const diameter = Math.round(titleSize * 1.05);
  return {
    diameter,
    gap: Math.round(titleSize * 0.35),
    ring: diameter / 10,
    fontSize: Math.round(diameter * 0.55 * 10) / 10,
  };
}

/** Room that the title leaves for the badge (px) */
export function explicitBadgeSpace(titleSize: number): number {
  const { diameter, gap } = explicitBadgeBox(titleSize);
  return gap + diameter;
}

/**
 * SVG of the badge after a title line that ends at x. Hidden from screen readers, because the speech of the card already says
 * "explicit". The colors are those of the theme in the attributes, and explicitBadgeLightRules() switches them for auto.
 */
export function renderExplicitBadge(x: number, baseline: number, titleSize: number, theme: ThemeName): string {
  const { diameter, gap, ring, fontSize } = explicitBadgeBox(titleSize);
  const colors = BADGE_COLORS[theme];
  const r = diameter / 2;
  const cx = x + gap + r;
  // The middle of the capitals of the title
  const cy = baseline - titleSize * 0.35;
  return `<g aria-hidden="true">
      <circle class="now-playing-badge-disc" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(r - ring / 2).toFixed(2)}" fill="${colors.disc}" stroke="${colors.ring}" stroke-width="${ring}"/>
      <text class="now-playing-badge-text" x="${cx.toFixed(1)}" y="${(cy + fontSize * 0.36).toFixed(1)}" font-size="${fontSize}" font-weight="800" text-anchor="middle" fill="${colors.text}">${STRINGS.explicitBadge}</text>
    </g>`;
}

/** CSS rules for a card with auto when the viewer uses light. prefix limits them to such cards. */
export function explicitBadgeLightRules(prefix: string): string[] {
  const { disc, ring, text } = BADGE_COLORS.light;
  return [
    `${prefix} .now-playing-badge-disc { fill: ${disc}; stroke: ${ring}; }`,
    `${prefix} .now-playing-badge-text { fill: ${text}; }`,
  ];
}
