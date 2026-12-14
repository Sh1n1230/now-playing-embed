# now-playing-embed

A now-playing card for Spotify.

Spotify で聴いている曲のカードを、自分のサイトや GitHub の README に出します。再生していないときは、最後に聴いた曲を出します。

カードは表示のたびに Cloudflare Workers が作ります。曲が変わっても、サイトや README を書き換える必要はありません。曲の情報はデータベースにもファイルにも保存しないので、Worker のほかに用意するサーバーはありません。

## カードの貼り方

先に[デプロイ](#デプロイの手順)を済ませ、`https://your-worker.example` を、デプロイした Worker の URL に置き換えてください。

### GitHub の README

```markdown
[![Now playing on Spotify](https://your-worker.example/badge.svg)](https://your-worker.example/open)
```

`/open` は、カードに出ている曲の Spotify のページへ転送します。画像を表示した後に曲が変わると、転送先は新しい曲になります。色は見る人の OS のダーク・ライトの設定に合わせます。固定するときは `badge.svg?theme=dark` か `badge.svg?theme=light` にしてください。

最後に聴いた時刻は UTC で出ます。変えるときは、`cloudflare.config.ts` の `TIME_ZONE` に `Asia/Tokyo` のような名前を書いてデプロイしてください。

### サイト（script タグ）

```html
<script src="https://your-worker.example/embed.js"></script>
```

先に `cloudflare.config.ts` の `CORS_ORIGIN` に、貼るサイトのオリジン（例: `https://yoursite.example`）を書いてデプロイしてください。書かないと「Could not load the track」と表示されます。

| 属性 | 値 | 既定 |
|---|---|---|
| `data-target` | カードを入れる要素の CSS セレクタ | スクリプトの直後 |
| `data-theme` | `auto`（閲覧者の OS の設定に合わせる）/ `dark` / `light` | `auto` |
| `data-max-width` | カードの最大幅。240〜1920（px）/ `full`（親の幅まで広げる） | `460` |
| `data-transparent` | `true` で背景を透過 | なし |
| `data-refresh` | 更新の間隔（秒）。10〜3600 | `30` |

### サイト（iframe）

```html
<iframe src="https://your-worker.example/embed" width="468" height="180" style="border:0" title="Now playing"></iframe>
```

`theme`、`max_width`、`transparent`、`refresh` を指定できます（値は上の表と同じ）。`CORS_ORIGIN` の設定は要りません。JavaScript が動かないときは、README と同じ画像のカードを出します。この画像は自動では更新されません。

## デプロイの手順

Node.js（22.23、24.22、26.12 のいずれか以降）、Cloudflare のアカウント、Spotify Premium のアカウントが必要です。

1. [Spotify の Dashboard](https://developer.spotify.com/dashboard) でアプリを作り、Redirect URI に `http://127.0.0.1:8899/callback` を登録する
2. 認証情報を取る（`.dev.vars` に保存され、Git には入りません）

   ```sh
   npm install
   npm run setup
   ```

3. デプロイする（`.dev.vars` の認証情報も Cloudflare に登録されます）

   ```sh
   npm run deploy
   ```

Spotify の承認は6か月で失効します。更新の手順と、認証情報が漏れたときの対応は、[認証情報の扱い](docs/credentials.md)にあります。

## 使う人が守ること

使う人がそれぞれ自分の Spotify アプリを作り、[Developer Terms](https://developer.spotify.com/terms) と [Developer Policy](https://developer.spotify.com/policy) に同意したうえで、自分の責任で動かします。つなぐのは自分のアカウントだけにし、個人の非商用の用途で使ってください。ほかの人のアカウントをつないで公開しないでください。Spotify の[アクセスの区分](https://developer.spotify.com/personal/documentation/web-api/concepts/access-tiers)も確認してください。

Spotify、Cloudflare、GitHub のアカウントで、多要素認証を有効にしてください。Spotify の規約が、開発者のアカウントと管理画面に求めています。

## 公開される情報

この Worker の URL を知っている人は誰でも、再生中の曲か、最後に聴いた曲とその時刻を見られます。カードだけでなく、`/api/now-playing` の JSON も誰でも読めます（`CORS_ORIGIN` が制限するのは、ほかのサイトのブラウザからの読み取りだけです）。公開する前に、[プライバシー](docs/privacy.md)を読んでください。

## 「Could not load the track」と表示されるとき

サイトに script タグで貼ったカードだけに出るなら、`CORS_ORIGIN` に貼ったサイトのオリジンがあるかを確かめてください。

どのカードにも出るなら、認証情報の期限切れか、Spotify を呼べる回数の超過が考えられます。回数は、同じ開発者アカウントのアプリ全体で共有されます。この Worker は取得した結果を 30 秒使い回し、上限を超えたら Spotify が指定した時間まで呼びません。

## 困ったときの問い合わせ先

不具合と質問は [Issue](https://github.com/Sh1n1230/now-playing-embed/issues) に書いてください。脆弱性は公開の Issue に書かず、[セキュリティポリシー](SECURITY.md)の手順で報告してください。

[Sh1n1230](https://github.com/Sh1n1230) が個人で保守しているので、返答の期日は決めていません。

## バージョンと互換性

[Semantic Versioning](https://semver.org/) に従います。今は初期の開発の段階（0.y.z）で、URL、属性、JSON の形などが変わることがあります。版を上げる前に[変更履歴](CHANGELOG.md)を確認してください。互換性の対象と番号の上げ方は、[バージョンの付け方](docs/versioning.md)にあります。

## 開発

```sh
npm run dev        # 手元で動かす
npm run typecheck && npm run lint && npm test
```

変更を送る手順と、入れられない機能は [CONTRIBUTING.md](CONTRIBUTING.md)、カードに表示する内容と色の理由は[表示の決まり](docs/display-rules.md)にあります。

## ライセンス

[MIT](LICENSE)

Spotify のロゴ（`src/render/spotifyLogo.ts`）は Spotify AB の商標で、MIT ライセンスの対象外です。使うときは Spotify の [Design & Branding Guidelines](https://developer.spotify.com/documentation/design) に従ってください。

このプロジェクトは Spotify とは関係がなく、Spotify の承認や後援を受けたものではありません。
