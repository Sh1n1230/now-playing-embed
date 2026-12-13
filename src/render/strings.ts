/**
 * カードの固定の文言。public/embed.js はビルドを通さない静的ファイルなので import できず、
 * 同じ文言を持っている（一致は spec で確かめている）。
 */
export const STRINGS = {
  nowPlaying: 'NOW PLAYING',
  lastPlayed: 'LAST PLAYED',
  nothingPlaying: 'NOTHING PLAYING',
  unavailableLabel: 'UNAVAILABLE',
  idle: '再生していません',
  unavailable: '取得できませんでした',
  speechPlaying: '再生中',
  speechLastPlayed: '最後に再生',
  noArt: 'no art',
} as const;
