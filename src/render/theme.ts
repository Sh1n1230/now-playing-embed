/** カードの色とフォント。public/embed.js も同じ値を持つ（一致は spec で確かめている）。 */

export interface Theme {
  bg: string;
  fg: string;
  /** 枠（placeholder）の上の文字 */
  sub: string;
  /** アーティスト名・見出し */
  muted: string;
  accent: string;
  border: string;
  /** ジャケットが取得できなかったときのプレースホルダ */
  placeholder: string;
}

/**
 * accent（「NOW PLAYING」とその横の棒）が青なのは、Spotify の製品だと誤解されないため。
 *
 * - Spotify の Developer Policy VI.4 は、自社の製品と誤解される配色を禁じている。以前の #1db954 は
 *   Spotify のブランドの緑で、公式ロゴと同じカードに並ぶと、とくに紛らわしい。
 * - 青は緑とはっきり見分けられ、どちらの背景でも小さい文字を読める（コントラスト比は dark 10.2、light 5.2。
 *   WCAG AA の基準は 4.5）。
 *
 * 色を変えるときも、緑には戻さない。public/embed.js にも同じ値がある。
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

export function resolveTheme(name: string | undefined): ThemeName {
  return name === 'light' ? 'light' : 'dark';
}

/**
 * iframe 用ページ（/embed）のテーマ。auto は閲覧者の OS（iframe では埋め込み元の要素の color-scheme）の
 * ダーク・ライトに合わせる。SVG は1枚の中で切り替えないので、auto は受け付けない（resolveTheme は dark にする）。
 */
export type PageThemeName = ThemeName | 'auto';

export function resolvePageTheme(name: string | undefined): PageThemeName {
  return name === 'auto' ? 'auto' : resolveTheme(name);
}

/**
 * 日本語が確実に出るフォントスタック。SVGは閲覧者の環境で描画されるため、
 * ここで指定できるのはあくまで優先順位。
 */
export const FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', 'Segoe UI', 'Yu Gothic UI', sans-serif";

const DATETIME_FORMAT_JST = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Tokyo',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/**
 * 「10/16 21:04」のような日時（日本時間）。年は now と違うときだけ付ける（「2025/10/16 21:04」）。
 * 付けないと、何か月も前の日時が今年の日付に見える。
 */
export function formatDateTimeJa(date: Date, now: Date = new Date()): string {
  const partsOf = (value: Date) => DATETIME_FORMAT_JST.formatToParts(value);
  const parts = partsOf(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
  const yearNow = Number.isNaN(now.getTime()) ? '' : (partsOf(now).find((p) => p.type === 'year')?.value ?? '');
  const year = yearNow !== '' && part('year') !== yearNow ? `${part('year')}/` : '';
  return `${year}${part('month')}/${part('day')} ${part('hour')}:${part('minute')}`;
}
