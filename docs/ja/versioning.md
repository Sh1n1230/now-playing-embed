# バージョンの付け方

[English](../versioning.md) | 日本語

このプロジェクトは [Semantic Versioning 2.0.0](https://semver.org/) に従います。バージョン番号は、新しい版に上げたときに、貼ったカードや設定を直す必要があるかを表します。

## 公開 API

利用者が貼ったり設定したりするものを、公開 API とします。互換性を判断する対象は、次の表にあるものだけです。

| 対象 | 約束する内容 |
|---|---|
| URL | `/embed.js`、`/embed`、`/badge.svg`、`/open`、`/api/now-playing` のパスと役割 |
| `embed.js` の属性 | `data-target`、`data-theme`、`data-max-width`、`data-transparent`、`data-refresh` の名前、使える値、既定値 |
| `/embed` のクエリ | `theme`、`max_width`、`transparent`、`refresh` の名前、使える値、既定値 |
| `/badge.svg` のクエリ | `theme` の名前、使える値、既定値 |
| `/api/now-playing` の JSON | 成功したときのフィールドの名前と型（`src/types/index.ts` の `NowPlayingResponse`） |
| 設定 | `CORS_ORIGIN`、`TIME_ZONE`、`SPOTIFY_CLIENT_ID`、`SPOTIFY_CLIENT_SECRET`、`SPOTIFY_REFRESH_TOKEN` の名前と意味 |
| コマンド | `npm run setup` と `npm run deploy` |
| 実行環境 | `package.json` の `engines` にある Node.js の版 |

次のものは内部の実装なので、どの版でも変えることがあります。

- `src/` のモジュールと関数、上の表に無い URL（`/health`、`/spotify-logo.svg`、デモ画面）
- カードの中の HTML、CSS、SVG の構造と、色や文言
- エラーの応答の本文、ログ、キャッシュの秒数、回数制限の値
- 開発用のコマンドと依存

## 今の段階（0.y.z）

今は 0.y.z で、初期の開発の段階です。公開 API は安定しておらず、どの版でも変わることがあります。版を上げる前に、[変更履歴](CHANGELOG.md)を確認してください。

この段階では、次のように上げます。

- 公開 API の互換性を壊す変更、または機能の追加: minor（0.1.0 → 0.2.0）
- 互換性を保つ不具合の修正だけ: patch（0.1.0 → 0.1.1）

1.0.0 にするのは、実際の Spotify のアカウントで継続して動いていて、公開 API を壊す変更の予定が無いときです。

## 1.0.0 からの上げ方

| 変更 | 上げる番号 |
|---|---|
| 公開 API の互換性を壊す | major |
| 互換性を保って公開 API に機能を足す。公開 API の一部を廃止予定にする | minor |
| 互換性を保つ不具合の修正 | patch |

作業の量や見た目の変化の大きさでは決めません。Spotify の規約や API の変更に合わせるための変更も、同じ表で決めます。その場合は、理由が外部の変更であることを変更履歴に書きます。

## 廃止するときの手順

1. 文書と変更履歴に、廃止予定であることと代わりの方法を書き、minor を上げて出す
2. 廃止予定を載せた minor の版を少なくとも1つ出してから、次の major で消す

Spotify の規約への対応などで待てないときは、この手順を省くことがあります。その場合も番号は互換性で決め、省いた理由を変更履歴に書きます。

## リリースの手順

版は `package.json` の `version` と、`v` を付けた Git のタグ（例: `v0.1.0`）で表します。フォークして使う人は、手元の `package.json` でどの版かを確かめられます。

1. `docs/ja/CHANGELOG.md` と `CHANGELOG.md` の `[Unreleased]` を、その版の見出し（例: `## [0.1.0] - 2026-01-31`）に変え、`npm run docs:stamp` を実行する
2. `npm version <版> --no-git-tag-version` で `package.json` と `package-lock.json` をそろえ、1 と合わせて Pull Request で `main` に入れる
3. `main` のそのコミットにタグを付け、GitHub Release を作る

出した版の内容は変えません。タグも付け直しません。誤りがあれば、新しい版で直します。

プレリリース（`1.0.0-rc.1` など）とビルドメタデータ（`+` 以降）は使いません。
