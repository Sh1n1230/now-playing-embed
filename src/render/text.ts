/**
 * Text handling for SVG.
 *
 * <text> in SVG does not wrap. <foreignObject> would allow HTML
 * wrapping, but GitHub's camo proxy does not draw foreignObject,
 * so it does not work in READMEs. Instead, estimate text widths here and decide where to break lines.
 */

/** Titles and artist names come from outside, so always pass them through this before putting them in an SVG. */
export function escapeXml(value: string): string {
  return (
    value
      // First drop control characters that XML cannot represent (tabs and newlines count as one character)
      // eslint-disable-next-line no-control-regex -- intended, to remove control characters that XML does not allow
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
      // Also drop U+FFFE and U+FFFF, which are not valid in XML, and unpaired surrogates
      .replace(/[\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '')
      .replace(/[&<>"']/g, (c) => {
        switch (c) {
          case '&':
            return '&amp;';
          case '<':
            return '&lt;';
          case '>':
            return '&gt;';
          case '"':
            return '&quot;';
          default:
            return '&apos;';
        }
      })
  );
}

/**
 * Suffix for ids in an SVG. A short hash (32-bit FNV-1a) of the content, so that ids do not collide
 * when several SVGs are inlined in one page. The same content gives the same value.
 */
export function svgIdSuffix(...parts: string[]): string {
  let hash = 0x811c9dc5;
  for (const character of parts.join('\u0000')) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

/**
 * Splits text into grapheme clusters (what looks like one character). ZWJ emoji sequences, flags, skin tone modifiers,
 * and combining characters use several code points for one character. Counting or cutting by code point
 * would misjudge the width and turn them into other characters. Works on both Node 22 and Cloudflare Workers.
 */
const graphemeSegmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

function graphemes(text: string): string[] {
  return Array.from(graphemeSegmenter.segment(text), (s) => s.segment);
}

/**
 * Estimates the width of text in em.
 * Full-width characters (CJK, kana, full-width symbols, emoji) are 1em, and half-width ones are grouped roughly by shape (halfWidth).
 * Exact advances depend on the font, so this is only an approximation for wrapping. It errs on the large side to avoid overflow.
 */
export function visualWidth(text: string): number {
  let width = 0;
  for (const cluster of graphemes(text)) width += clusterWidth(cluster);
  return width;
}

/**
 * Width of one character (grapheme cluster). Decided by the first code point, and sequences shown as emoji
 * (ZWJ sequences, the variation selector U+FE0F, the keycap U+20E3) count as one full-width character.
 */
function clusterWidth(cluster: string): number {
  if (isFullWidth(cluster)) return 1;
  return /\u200d|\ufe0f|\u20e3/.test(cluster) ? 1 : halfWidth(cluster);
}

/**
 * Width of a half-width character (em), based on the largest bold advance in the fonts that viewers really get, which are
 * San Francisco (macOS and iOS), Segoe UI (Windows), and Arial. They differ, and the SVG cannot know which one draws it.
 * render.test.ts has the measured values.
 */
function halfWidth(cluster: string): number {
  const base = cluster.normalize('NFD')[0] ?? cluster;
  return (HALF_WIDTHS.find(([pattern]) => pattern.test(base))?.[1] ?? 0.71) * FONT_ALLOWANCE;
}

/**
 * No font has the largest advance for every character, so adding them up leaves too much space on the right of ordinary titles.
 * Even for a line with only the widest characters, the part that this takes away stays within the padding of the card.
 */
const FONT_ALLOWANCE = 0.96;

/** The first pattern that matches decides. Anything else, such as symbols, is 0.71. */
const HALF_WIDTHS: readonly (readonly [RegExp, number])[] = [
  [/[Iijl.,:;'\u2018\u2019!| \u00b7]/, 0.34],
  [/[tfr()[\]{}/\\]/, 0.45],
  [/[*`-]/, 0.5],
  [/["\u201c\u201d]/, 0.55],
  [/[W%@\u2014\u2026]/, 1.02],
  [/[\u00c6\u0152\u0416\u0428\u0429\u042e]/, 1.14],
  [/[Mm\u00e6\u0153]/, 0.98],
  [/[w&\u03a6\u0436\u0448\u0449\u044b\u044e\u03c8\u03c9]/, 0.9],
  [/[EFJLPSTYZ]/, 0.69],
  [/[ABCDKRUVX]/, 0.75],
  [/\p{Lu}/u, 0.81],
  [/[acekvxyz]/, 0.6],
  [/s/, 0.57],
  [/\p{Nd}|\p{Ll}/u, 0.67],
];

/** Characters shown as emoji by default (⚡ ☕ 🫠, regional indicators of flags, and so on). Does not include # * 0-9. */
const EMOJI_PRESENTATION = /^\p{Emoji_Presentation}/u;

/** Whether the first code point is full width (W or F in East Asian Width). */
function isFullWidth(text: string): boolean {
  const code = text.codePointAt(0);
  if (code === undefined) return false;
  return (
    (code >= 0x1100 && code <= 0x115f) || // Hangul Jamo
    (code >= 0x2e80 && code <= 0x303e) || // CJK radicals and symbols
    (code >= 0x3041 && code <= 0x33ff) || // Kana and CJK compatibility
    (code >= 0x3400 && code <= 0x4dbf) || // CJK Extension A
    (code >= 0x4e00 && code <= 0x9fff) || // CJK Unified Ideographs
    (code >= 0xa000 && code <= 0xa4cf) ||
    (code >= 0xac00 && code <= 0xd7a3) || // Hangul syllables
    (code >= 0xf900 && code <= 0xfaff) || // CJK compatibility ideographs
    (code >= 0xfe30 && code <= 0xfe6f) ||
    (code >= 0xff00 && code <= 0xff60) || // Full-width letters, digits, and symbols
    (code >= 0xffe0 && code <= 0xffe6) ||
    (code >= 0x1f300 && code <= 0x1f9ff) || // Emoji
    (code >= 0x1fa70 && code <= 0x1faff) || // Emoji (Symbols and Pictographs Extended-A)
    (code >= 0x20000 && code <= 0x2fffd) || // CJK Extension B and later (variants in names of people and places, for example)
    (code >= 0x30000 && code <= 0x3fffd) ||
    EMOJI_PRESENTATION.test(text)
  );
}

/** Truncates the end to fit the width (em). Never cuts inside a character (grapheme cluster). */
export function truncateToWidth(text: string, maxWidthEm: number): string {
  if (visualWidth(text) <= maxWidthEm) return text;

  const ellipsis = '…';
  const [head] = splitAtWidth(text, maxWidthEm - visualWidth(ellipsis));
  // Do not leave a space, as in "def …", when the cut falls between words
  return head.trimEnd() + ellipsis;
}

/** Splits text into the head that fits maxWidthEm and the rest. Never cuts inside a character (grapheme cluster). */
function splitAtWidth(text: string, maxWidthEm: number): [string, string] {
  const clusters = graphemes(text);
  let width = 0;
  let i = 0;
  for (; i < clusters.length; i++) {
    const next = width + clusterWidth(clusters[i] ?? '');
    if (next > maxWidthEm) break;
    width = next;
  }
  return [clusters.slice(0, i).join(''), clusters.slice(i).join('')];
}

/**
 * Wraps text at the given width (em) and returns the lines.
 * If there are more than maxLines lines, the last one ends with an ellipsis.
 *
 * Japanese has no word boundaries, so half-width text breaks between words and full-width text between any two characters.
 * A half-width word wider than a line (a title like a URL, a remix name joined with _) is split between characters,
 * like overflow-wrap: anywhere in CSS (SVG has no clipping here, so it would run out of the frame).
 */
export function wrapToWidth(rawText: string, maxWidthEm: number, maxLines: number): string[] {
  // Leading and trailing spaces are not shown. If they stayed, only the first line would have them, and the positions counted by remainderAfter() would shift and lose characters
  const text = rawText.trim();
  const all = wrapUnbounded(text, maxWidthEm);
  if (all.length <= maxLines) return all;

  // Put everything that does not fit into the last line and end it with an ellipsis. Joining the lines would lose the spaces at the breaks
  // and run words together ("bbbbc…"), so take the part of the original string after the kept lines
  const kept = all.slice(0, maxLines);
  kept[maxLines - 1] = truncateToWidth(remainderAfter(text, all.slice(0, maxLines - 1)), maxWidthEm);
  return kept;
}

/** What follows the wrapped leading lines in the original string. Each line is a part of the original string (without surrounding spaces). */
function remainderAfter(text: string, lines: string[]): string {
  let position = 0;
  for (const line of lines) {
    while (position < text.length && /\s/.test(text[position] ?? '')) position += 1;
    position += line.length;
  }
  return text.slice(position).trimStart();
}

/**
 * Whether this is a character of a half-width word: letters, combining marks, and digits that are not full width (Latin, but also Greek, Cyrillic, Vietnamese, and so on),
 * plus symbols and spaces that appear inside words. A run of them is one word that is not split (words end right after a space).
 */
function isHalfWidthWordChar(cluster: string): boolean {
  if (isFullWidth(cluster) || /\u200d|\ufe0f|\u20e3/.test(cluster)) return false;
  return /^[\p{L}\p{M}\p{N} '’\-.,!?&()]/u.test(cluster);
}

/**
 * Splits text into units for wrapping. Runs of half-width characters (English words, numbers) stay together and end right after a space.
 * Full-width characters stand alone. Neither is cut inside a grapheme cluster.
 */
function wrapPieces(text: string): string[] {
  const pieces: string[] = [];
  let word = '';
  for (const cluster of graphemes(text)) {
    if (isHalfWidthWordChar(cluster)) {
      word += cluster;
      if (cluster === ' ') {
        pieces.push(word);
        word = '';
      }
      continue;
    }
    if (word) pieces.push(word);
    word = '';
    pieces.push(cluster);
  }
  if (word) pieces.push(word);
  return pieces;
}

function wrapUnbounded(text: string, maxWidthEm: number): string[] {
  const lines: string[] = [];
  let current = '';

  for (const piece of wrapPieces(text)) {
    if (current !== '' && visualWidth(current + piece) > maxWidthEm) {
      lines.push(current.trimEnd());
      current = piece.trimStart();
    } else {
      current += piece;
    }

    // If a single word is wider than the line, end the line where it fits and continue with the rest
    while (visualWidth(current.trimEnd()) > maxWidthEm) {
      let [line, rest] = splitAtWidth(current, maxWidthEm);
      if (line === '') {
        // Always advance by at least one character, so that a width too small for any character does not loop forever
        const first = graphemes(current)[0] ?? '';
        [line, rest] = [first, current.slice(first.length)];
      }
      lines.push(line.trimEnd());
      current = rest.trimStart();
    }
  }

  if (current.trimEnd() !== '') lines.push(current.trimEnd());
  return lines;
}
