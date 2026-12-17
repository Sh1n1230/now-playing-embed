# :musical_note: now-playing-embed

[English](../../README.md) | 日本語

Spotify で聴いている曲のカードを、自分のサイトや GitHub の README に出すツールです。再生していないときは、最後に聴いた曲を出します。

<p align="center">
  <a href="https://now-playing-embed.sh1n1230.workers.dev/open"><picture><source media="(prefers-color-scheme: dark)" srcset="https://now-playing-embed.sh1n1230.workers.dev/badge.svg?theme=dark"><img src="https://now-playing-embed.sh1n1230.workers.dev/badge.svg?theme=light" alt="作者が Spotify で聴いている曲のカード"></picture></a>
  <br><sub>作者が今聴いている曲か、最後に聴いた曲です。このツールで README に貼っています。</sub>
</p>

[![CI](https://github.com/Sh1n1230/now-playing-embed/actions/workflows/ci.yml/badge.svg)](https://github.com/Sh1n1230/now-playing-embed/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/github/license/Sh1n1230/now-playing-embed)](../../LICENSE)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/Sh1n1230/now-playing-embed/badge)](https://scorecard.dev/viewer/?uri=github.com/Sh1n1230/now-playing-embed)
[![justforfunnoreally.dev badge](https://img.shields.io/badge/justforfunnoreally-dev-9ff)](https://justforfunnoreally.dev)

[リリース](https://github.com/Sh1n1230/now-playing-embed/releases) ・ [変更履歴](CHANGELOG.md)

## :sparkles: 特長

- :arrows_counterclockwise: カードは表示のたびに Cloudflare Workers が作ります。曲が変わっても、サイトや README を書き換える必要はありません。
- :pushpin: GitHub の README には画像で、サイトには script タグか iframe で貼れます。
- :package: 曲の情報はデータベースにもファイルにも保存しないので、Worker のほかに用意するサーバーはありません。

## :balance_scale: Spotify の規約への配慮

Spotify の[規約](https://developer.spotify.com/terms)と[デザインのガイドライン](https://developer.spotify.com/documentation/design)に沿うことを目指して作っています。Spotify の承認や、Spotify との提携はありません。

- **ロゴ**: 曲を出すカードには、Spotify のロゴをアイコンだけにせず、文字まで入った形で添えます。
- **ジャケット**: 角を丸めるほかは加工しません。ぼかしたり、上に文字を重ねたり、色を取り出したりしません。
- **色と名前**: Spotify の製品と間違われないように、[緑を使わず](display-rules.md#now-playingが青い理由)、名前にも Spotify を入れていません。
- **データ**: 曲の情報は最大30秒、ジャケットは最大10分使い回すために、メモリに置くだけです。[期限を過ぎたものは使わず、次のリクエストで消します](privacy.md#運用者の情報)。再生の履歴はためず、AI にも渡しません。

理由は[表示の決まり](display-rules.md)と[プライバシー](privacy.md)にあります。

<a id="quick-start"></a>

## :rocket: クイックスタート

Node.js（22.23、24.22、26.12 のいずれか以降）、Cloudflare のアカウント、Spotify Premium のアカウントが必要です。始める前に、次のことを確かめてください。

- **聴いている曲が公開されます。** Worker の URL を知っている人は誰でも、再生中の曲か、最後に聴いた曲とその時刻を見られます。詳しくは[プライバシー](privacy.md)にあります。
- **自分の責任で動かします。** 自分の Spotify アプリを作り、[Developer Terms](https://developer.spotify.com/terms) と [Developer Policy](https://developer.spotify.com/policy) に同意したうえで使ってください。つなぐのは自分のアカウントだけにし、個人の非商用の用途に限ってください（Spotify の[アクセスの区分](https://developer.spotify.com/personal/documentation/web-api/concepts/access-tiers)）。
- **多要素認証が要ります。** Spotify の規約が求めているので、Spotify、Cloudflare、GitHub のアカウントで有効にしてください。
- **6か月ごとに更新が要ります。** Spotify の承認が失効するためです。[更新の手順](credentials.md#6か月ごとの更新)も確かめてください。

1. このリポジトリを [fork](https://github.com/Sh1n1230/now-playing-embed/fork) し、自分の fork を手元に clone する（`your-name` は自分の GitHub のユーザー名に置き換える）

   ```sh
   git clone https://github.com/your-name/now-playing-embed.git
   cd now-playing-embed
   ```

2. [Spotify の Dashboard](https://developer.spotify.com/dashboard) でアプリを作り、Redirect URI に `http://127.0.0.1:8899/callback` を登録する
3. 認証情報を取り、デプロイする（認証情報は `.dev.vars` に保存され、Git には入りません）

   ```sh
   npm install
   npm run setup
   npm run deploy
   ```

4. カードを貼る（`https://your-worker.example` は、デプロイした Worker の URL に置き換える）

   GitHub の README には、次の Markdown を貼ります。

   ```markdown
   [![Now playing on Spotify](https://your-worker.example/badge.svg)](https://your-worker.example/open)
   ```

   サイトには、次の iframe を貼ります。

   ```html
   <iframe src="https://your-worker.example/embed" width="468" height="200" style="border:0" title="Now playing" loading="lazy" referrerpolicy="no-referrer"></iframe>
   ```

   iframe の代わりに script タグでも貼れます。先に `cloudflare.config.ts` の `CORS_ORIGIN` に、貼るサイトのオリジン（例: `https://yoursite.example`）を書き、もう一度 `npm run deploy` を実行してください。

   ```html
   <script src="https://your-worker.example/embed.js"></script>
   ```

色や大きさの変え方など、細かい説明は[貼り方](embedding.md)にあります。

手順1の代わりに、次のボタンからも始められます。最初のデプロイは認証情報が無いので失敗します。先に[続きの手順](setup.md#cloudflare-のボタンから始める)を読んでください。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Sh1n1230/now-playing-embed)

## :question: 困ったとき

[困ったとき](troubleshooting.md)の文書を見ても解決しないときや、質問があるときは、[Issue](https://github.com/Sh1n1230/now-playing-embed/issues) に日本語か英語で書いてください。個人で保守しているので、返答の期日は決めていません。脆弱性は公開の Issue に書かず、[セキュリティポリシー](SECURITY.md)の手順で報告してください。

## :books: ドキュメント

| 文書 | 内容 |
|---|---|
| [貼り方](embedding.md) | README、script タグ、iframe での貼り方と、変えられるところ |
| [セットアップの詳細](setup.md) | Cloudflare のボタンから始める手順、設定 |
| [困ったとき](troubleshooting.md) | カードが出ないときに確かめること |
| [認証情報の扱い](credentials.md) | 保存される場所、漏れたときの対応、6か月ごとの更新 |
| [プライバシー](privacy.md) | 公開・保存される情報、連携をやめる手順 |
| [表示の決まり](display-rules.md) | カードに表示する内容、色、時刻、言語とその理由 |
| [バージョンの付け方](versioning.md) | 互換性の対象、番号の上げ方、リリースの手順 |

今は初期の開発の段階（0.y.z）なので、版を上げる前に[変更履歴](CHANGELOG.md)を確認してください。

## :computer: 開発と貢献

[@Sh1n1230](https://github.com/Sh1n1230) が、自分のサイトと README に貼るために作り、管理しています。利用者数や収益は目標にしていません。実験的な提案や寄り道も歓迎します。始め方と、入れられない機能は [CONTRIBUTING.md](CONTRIBUTING.md) にあります。

## :scroll: ライセンス

[MIT License](../../LICENSE)

Spotify のロゴ（`src/render/spotifyLogo.ts` と、カードの中）は Spotify AB の商標で、MIT ライセンスの対象外です。Spotify から取得する曲の情報とジャケットも対象外です。使うときは Spotify の [Design & Branding Guidelines](https://developer.spotify.com/documentation/design) に従ってください。

このプロジェクトは Spotify とは関係がなく、Spotify の承認や後援を受けたものではありません。
