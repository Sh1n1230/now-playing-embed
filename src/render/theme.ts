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
 * - Spotify の Developer Policy（Section VI の Visual Differentiation）は、自社の製品と誤解される配色を禁じている。以前の #1db954 は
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

/** ロゴの画像のように、1つの色で描くもののテーマ。 */
export function resolveTheme(name: string | undefined): ThemeName {
  return name === 'light' ? 'light' : 'dark';
}

/**
 * カードに指定できるテーマ。auto（既定）は、見る人のダーク・ライトの設定に合わせる。
 * 貼り方（embed.js・/embed・/badge.svg）で既定が違うと同じカードが別の色で出るので、すべて auto にそろえる。
 */
export type ThemeOption = ThemeName | 'auto';

export function resolveThemeOption(name: string | undefined): ThemeOption {
  return name === 'light' || name === 'dark' ? name : 'auto';
}

/**
 * 日本語が確実に出るフォントスタック。SVGは閲覧者の環境で描画されるため、
 * ここで指定できるのはあくまで優先順位。
 */
export const FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Hiragino Sans', 'Noto Sans JP', 'Segoe UI', 'Yu Gothic UI', sans-serif";

/**
 * SVG の時刻のタイムゾーン。画像は見る人の時刻を知れないので、1つに決める（embed.js は見る人の端末の時刻で出す）。
 * 日本以外で使うなら、ここを変える。
 */
const TIME_ZONE = 'Asia/Tokyo';

const DATETIME_FORMAT = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/**
 * 「10/16 21:04」のような日時（TIME_ZONE の時刻）。年は now と違うときだけ付ける（「2025/10/16 21:04」）。
 * 付けないと、何か月も前の日時が今年の日付に見える。
 */
export function formatDateTimeJa(date: Date, now: Date = new Date()): string {
  const partsOf = (value: Date) => DATETIME_FORMAT.formatToParts(value);
  const parts = partsOf(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
  const yearNow = Number.isNaN(now.getTime()) ? '' : (partsOf(now).find((p) => p.type === 'year')?.value ?? '');
  const year = yearNow !== '' && part('year') !== yearNow ? `${part('year')}/` : '';
  return `${year}${part('month')}/${part('day')} ${part('hour')}:${part('minute')}`;
}
