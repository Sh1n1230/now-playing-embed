# 変更履歴

[English](../../CHANGELOG.md) | 日本語

利用者から見た変更を、版ごとに記録します。版の付け方は[バージョンの付け方](versioning.md)にあります。

## [Unreleased]

- トークンの更新が重なったときに、有効な refresh token を捨てて、カードが「Could not load the track」のままになることがある不具合を修正
- ログにジャケットの URL と Spotify の応答の本文を出さないように変更。認証の失敗の直し方は、公開の応答には出さず、ログだけに出します
- サイトに貼るカードの曲名に、カーソルを乗せたときとキーボードで選んだときの下線を付けないように変更
- カードが同時に何度も表示されたとき、その数だけ Spotify を呼ばず、1回にまとめるように変更。Cloudflare が Worker を複数の場所で動かしているときは、それぞれで1回です
- GitHub の README で、画像のカードが数分前のまま表示されることがあったのを直しました（`/badge.svg` が `private` と `max-age=0` を返す）
- Spotify に 403 で断られたときのログで、アプリの所有者の Premium と、Dashboard の User Management を先に確かめるように案内
- 認証情報を登録していないとき、カードが表示されるたびに同じエラーをログに出さないように変更

## [0.1.0] - 2026-12-14

最初の版です。

- サイトに貼るカード（`embed.js` と `/embed`）。JavaScript が動かない `/embed` では、画像のカードを出します
- `embed.js` のカードは同じタブで、`/embed` のカードは新しいタブで Spotify を開きます
- README に貼る画像のカード（`/badge.svg`）と、曲の Spotify のページへの転送（`/open`）
- 再生していないときは、最後に聴いた曲と時刻を表示。画像のカードの時刻のタイムゾーンは `TIME_ZONE` で選べます（既定は UTC）
- カード、`npm run setup`、ログの文言は英語
- 認証情報を取る `npm run setup` と、登録もまとめて行う `npm run deploy`
