# :musical_note: now-playing-embed

[English](../../README.md) | 日本語

Spotify で聴いている曲のカードを、自分のサイトや GitHub の README に出すツールです。再生していないときは、最後に聴いた曲を出します。

<p align="center">
  <a href="https://now-playing-embed.sh1n1230.workers.dev/open"><img src="https://now-playing-embed.sh1n1230.workers.dev/badge.svg" alt="作者が Spotify で聴いている曲のカード"></a>
  <br><sub>作者が今聴いている曲か、最後に聴いた曲です。このツールで README に貼っています。</sub>
</p>

[![CI](https://github.com/Sh1n1230/now-playing-embed/actions/workflows/ci.yml/badge.svg)](https://github.com/Sh1n1230/now-playing-embed/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/github/license/Sh1n1230/now-playing-embed)](../../LICENSE)
[![justforfunnoreally.dev badge](https://img.shields.io/badge/justforfunnoreally-dev-9ff)](https://justforfunnoreally.dev)

[リリース](https://github.com/Sh1n1230/now-playing-embed/releases) ・ [変更履歴](CHANGELOG.md)

## :sparkles: 特長

- :arrows_counterclockwise: カードは表示のたびに Cloudflare Workers が作ります。曲が変わっても、サイトや README を書き換える必要はありません。
- :pushpin: GitHub の README には画像で、サイトには script タグか iframe で貼れます。
- :package: 曲の情報はデータベースにもファイルにも保存しないので、Worker のほかに用意するサーバーはありません。

<a id="quick-start"></a>

## :rocket: クイックスタート

Node.js（22.23、24.22、26.12 のいずれか以降）、Cloudflare のアカウント、Spotify Premium のアカウントが必要です。

始める前に、次の2つを確かめてください。

- デプロイすると、聴いている曲が公開されます。誰に何が見えるかは、[公開される情報](#published-information)にあります。
- Spotify の承認は6か月で失効し、そのたびに[更新](credentials.md#6か月ごとの更新)が必要です。

1. このリポジトリを [fork](https://github.com/Sh1n1230/now-playing-embed/fork) し、自分の fork を手元に clone する（`your-name` は自分の GitHub のユーザー名に置き換える）

   ```sh
   git clone https://github.com/your-name/now-playing-embed.git
   cd now-playing-embed
   ```

2. [Spotify の Dashboard](https://developer.spotify.com/dashboard) でアプリを作り、Redirect URI に `http://127.0.0.1:8899/callback` を登録する
3. 認証情報を取る（`.dev.vars` に保存され、Git には入りません）

   ```sh
   npm install
   npm run setup
   ```

4. デプロイする（`.dev.vars` の認証情報も Cloudflare に登録されます）

   ```sh
   npm run deploy
   ```

fork の README の冒頭には、作者のカードが残っています。自分のカードに置き換えるか、消してください。

### Cloudflare のボタンから始める

手順1の代わりに、次のボタンからも始められます。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Sh1n1230/now-playing-embed)

このリポジトリのコピーがあなたの GitHub に作られ、`main` に push するたびに Cloudflare がデプロイするようになります。Worker の名前は `now-playing-embed` のままにしてください。

最初のデプロイは、Spotify の認証情報がまだ無いので失敗します。作られたリポジトリを手元に clone し、手順2から4を続けると動きます。

### 認証情報が漏れたとき

対応の手順は、[認証情報の扱い](credentials.md)にあります。

<a id="embedding"></a>

## :pushpin: 貼り方

`https://your-worker.example` を、デプロイした Worker の URL に置き換えてください。

### GitHub の README

```markdown
[![Now playing on Spotify](https://your-worker.example/badge.svg)](https://your-worker.example/open)
```

`/open` は、カードに出ている曲の Spotify のページへ転送します。画像を表示した後に曲が変わると、転送先は新しい曲になります。

色は見る人の OS のダーク・ライトの設定に合わせます。固定するときは `badge.svg?theme=dark` か `badge.svg?theme=light` にしてください。

最後に聴いた時刻は UTC で出ます。変えるときは、`cloudflare.config.ts` の `TIME_ZONE` に `Asia/Tokyo` のようなタイムゾーンの名前を書いてデプロイしてください。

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

## :handshake: 使う人が守ること

使う人がそれぞれ自分の Spotify アプリを作り、[Developer Terms](https://developer.spotify.com/terms) と [Developer Policy](https://developer.spotify.com/policy) に同意したうえで、自分の責任で動かします。つなぐのは自分のアカウントだけにし、個人の非商用の用途で使ってください。ほかの人のアカウントをつないで公開しないでください。Spotify の[アクセスの区分](https://developer.spotify.com/personal/documentation/web-api/concepts/access-tiers)も確認してください。

Spotify、Cloudflare、GitHub のアカウントで、多要素認証を有効にしてください。Spotify の規約が、開発者のアカウントと管理画面に求めています。

<a id="published-information"></a>

## :eyes: 公開される情報

この Worker の URL を知っている人は誰でも、再生中の曲か、最後に聴いた曲とその時刻を見られます。カードだけでなく、`/api/now-playing` の JSON も誰でも読めます（`CORS_ORIGIN` が制限するのは、ほかのサイトのブラウザからの読み取りだけです）。公開する前に、[プライバシー](privacy.md)を読んでください。

## :question: 困ったとき

カードに「Could not load the track」と出るときは、次のことを確かめてください。

| 出る場所 | 確かめること |
|---|---|
| サイトに script タグで貼ったカードだけ | `CORS_ORIGIN` に、貼ったサイトのオリジンがあるか |
| どのカードにも | 認証情報の期限が切れていないか（[更新の手順](credentials.md#6か月ごとの更新)）、Spotify を呼べる回数を超えていないか |

Spotify を呼べる回数は、同じ開発者アカウントのアプリ全体で共有されます。この Worker は取得した結果を 30 秒使い回し、上限を超えたら Spotify が指定した時間まで呼びません。

解決しないときや質問は、[Issue](https://github.com/Sh1n1230/now-playing-embed/issues) に日本語か英語で書いてください。個人で保守しているので、返答の期日は決めていません。脆弱性は公開の Issue に書かず、[セキュリティポリシー](SECURITY.md)の手順で報告してください。

## :books: ドキュメント

| 文書 | 内容 |
|---|---|
| [認証情報の扱い](credentials.md) | 保存される場所、漏れたときの対応、6か月ごとの更新 |
| [プライバシー](privacy.md) | 公開・保存される情報、連携をやめる手順 |
| [表示の決まり](display-rules.md) | カードに表示する内容、色、時刻、言語とその理由 |
| [バージョンの付け方](versioning.md) | 互換性の対象、番号の上げ方、リリースの手順 |
| [変更履歴](CHANGELOG.md) | 版ごとの変更 |

今は初期の開発の段階（0.y.z）で、URL、属性、JSON の形などが変わることがあります。版を上げる前に変更履歴を確認してください。

## :computer: 開発と貢献

[@Sh1n1230](https://github.com/Sh1n1230) が、自分のサイトと README に貼るために作り、管理しています。同じものが欲しい人も使えるように公開しています。利用者数や収益は目標にしていません。

実験的な提案や寄り道も歓迎します。手元で動かすには `npm run dev` を実行してください。変更を送る手順と、入れられない機能は [CONTRIBUTING.md](CONTRIBUTING.md) にあります。

## :scroll: ライセンス

[MIT License](../../LICENSE)

Spotify のロゴ（`src/render/spotifyLogo.ts` と、カードの中）は Spotify AB の商標で、MIT ライセンスの対象外です。Spotify から取得する曲の情報とジャケットも対象外です。使うときは Spotify の [Design & Branding Guidelines](https://developer.spotify.com/documentation/design) に従ってください。

このプロジェクトは Spotify とは関係がなく、Spotify の承認や後援を受けたものではありません。
