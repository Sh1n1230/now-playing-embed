# 変更履歴

[English](../../CHANGELOG.md) | 日本語

利用者から見た変更を、版ごとに記録します。版の付け方は[バージョンの付け方](versioning.md)にあります。

## [Unreleased]

- GitHub の README で、画像のカードが数分前のまま表示されることがあったのを直しました（`/badge.svg` が `max-age=0` を返す）

## [0.1.0] - 2026-12-14

最初の版です。

- サイトに貼るカード（`embed.js` と `/embed`）。JavaScript が動かない `/embed` では、画像のカードを出します
- `embed.js` のカードは同じタブで、`/embed` のカードは新しいタブで Spotify を開きます
- README に貼る画像のカード（`/badge.svg`）と、曲の Spotify のページへの転送（`/open`）
- 再生していないときは、最後に聴いた曲と時刻を表示。画像のカードの時刻のタイムゾーンは `TIME_ZONE` で選べます（既定は UTC）
- カード、`npm run setup`、ログの文言は英語
- 認証情報を取る `npm run setup` と、登録もまとめて行う `npm run deploy`
