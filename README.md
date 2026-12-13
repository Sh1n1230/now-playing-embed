# now-playing-embed

A now-playing card for Spotify.

Spotify で聴いている曲のカードを、自分のサイトや GitHub の README に出します。Cloudflare Workers で動きます。再生していないときは、最後に聴いた曲を出します。

## 使い方

`https://your-worker.example` は、デプロイした Worker の URL に置き換えてください。

### サイトに貼る

```html
<script src="https://your-worker.example/embed.js" data-theme="auto"></script>
```

先に `wrangler.jsonc` の `CORS_ORIGIN` に、貼るサイトのオリジン（例: `https://yoursite.example`）を書いてデプロイしてください。書かないと「取得できませんでした」と表示されます。

| 属性 | 値 | 既定 |
|---|---|---|
| `data-target` | カードを入れる要素の CSS セレクタ | スクリプトの直後 |
| `data-theme` | `dark` / `light` / `auto`（閲覧者の設定に合わせる） | `dark` |
| `data-max-width` | 240〜1920（px）/ `full` | `460` |
| `data-transparent` | `true` で背景を透過 | なし |
| `data-refresh` | 更新の間隔（秒）。10〜3600 | `30` |

### iframe で貼る

```html
<iframe src="https://your-worker.example/embed?theme=auto" width="492" height="200" style="border:0" title="Now playing"></iframe>
```

`theme`、`max_width`、`transparent`、`refresh` を指定できます（値は上の表と同じ）。`CORS_ORIGIN` の設定は要りません。JavaScript を禁止した iframe では表示されません。

### README に貼る

```markdown
[![Now playing on Spotify](https://your-worker.example/badge.svg)](https://your-worker.example/open)
```

`/open` は、カードに出ている曲の Spotify のページへ転送します。画像を表示した後に曲が変わると、転送先は新しい曲になります。明るい背景には `badge.svg?theme=light` を使ってください。

## セットアップ

Node.js 22 以上、Cloudflare のアカウント、Spotify Premium のアカウントが必要です。

自分の Spotify アプリを作り、自分のアカウントだけを、個人の非商用の用途でつないでください。ほかの人のアカウントをつないで公開しないでください。Spotify の[アクセスの区分](https://developer.spotify.com/personal/documentation/web-api/concepts/access-tiers)も確認してください。

1. [Spotify の Dashboard](https://developer.spotify.com/dashboard) でアプリを作り、Redirect URI に `http://127.0.0.1:8899/callback` を登録する
2. 認証情報を取る（`.dev.vars` に保存され、Git には入りません）

   ```sh
   npm install
   npm run setup
   ```

3. デプロイし、認証情報を登録する

   ```sh
   npm run deploy
   npx wrangler secret bulk .dev.vars
   ```

Spotify の承認は6か月で失効します。失効する前に `npm run setup` と `npx wrangler secret bulk .dev.vars` をもう一度実行してください。

Spotify を呼べる回数は、同じ開発者アカウントのアプリ全体で共有されます。取得した結果は 30 秒使い回し、上限を超えたら Spotify が指定した時間まで呼びません。その間は「取得できませんでした」と表示します。

## 公開される情報

この Worker の URL を知っている人は誰でも、再生中の曲か、最後に聴いた曲とその時刻を見られます。詳しくは [プライバシー](docs/privacy.md) を読んでください。

`.dev.vars` の中身（Client Secret や refresh token）は、Issue やスクリーンショットに載せないでください。載せてしまったら、すぐに Spotify の Dashboard で Client Secret を作り直してください。

## 開発

```sh
npm run dev        # 手元で動かす
npm run typecheck && npm run lint && npm test
```

テストには架空の曲だけを使います。Spotify から取得した実際のデータを、リポジトリに入れたり AI のツールに読ませたりしないでください（[Spotify Developer Terms](https://developer.spotify.com/terms) で禁止されています）。

`main` へは Pull Request で変更を入れ、squash merge します。Pull Request のタイトルは Conventional Commits の形にします。

## ライセンス

[MIT](LICENSE)

Spotify のロゴ（`src/render/spotifyLogo.ts`）は Spotify AB の商標で、MIT ライセンスの対象外です。使うときは Spotify の [Design & Branding Guidelines](https://developer.spotify.com/documentation/design) に従ってください。

このプロジェクトは Spotify とは関係がなく、Spotify の承認や後援を受けたものではありません。
