# プライバシー

[English](../privacy.md) | 日本語

now-playing-embed は、デプロイした人（運用者）が Spotify で聴いている曲を公開するためのものです。この文書は、このリポジトリのままデプロイしたときの動作を説明しています。デプロイする人は、自分のサイトに合わせて書き直し、問い合わせ先を加えて公開してください。

## 運用者の情報

**Spotify から受け取るもの**: 再生中の曲と、最近再生した曲（`user-read-currently-playing` と `user-read-recently-played`）。パスワードやメールアドレスは受け取りません。

**公開するもの**: 再生中の曲、または最後に聴いた曲の、曲名、アーティスト、ジャケット、Spotify へのリンクと、最後に聴いた時刻（分まで）。Worker の URL を知っている人は誰でも、カードで見られます。曲の情報は、Spotify のロゴと曲へのリンクのあるカードとしてだけ出し、JSON などのデータとしては出しません。

**保存するもの**は、次の2つです。

- 曲の情報とジャケットの画像は、Worker のメモリに置き、曲の情報は最大30秒、ジャケットは最大10分使い回します。期限を過ぎたものは使わず、同じ場所の Worker に次のリクエストが届いたときに消します。Cloudflare が Worker を複数の場所で動かしているときは、場所ごとにメモリが分かれているので、その場所にリクエストが届かない間は、Cloudflare がメモリを破棄するまで残ることがあります。データベースやファイルには保存せず、ログにも出しません。
- Spotify の認証情報は、運用者の Cloudflare の Secrets と、手元の `.dev.vars` に保存します。

GitHub の README に貼ったカードは、GitHub が画像を一時的に保存することがあります。

## カードを見る人の情報

- Cookie や解析ツールは使いません。
- 回数の制限のために、接続元の IP アドレスを Cloudflare の機能に渡します。このプロジェクトは IP アドレスを保存しません。
- Cloudflare は、Worker へのリクエストの記録（Workers Logs）を残します。止めるには、`cloudflare.config.ts` の `observability` の `enabled` を `false` にします。
- サイトに貼ったカード（`/embed`）は、ジャケットを Spotify の CDN から読み込みます。このとき、見る人の IP アドレスが Spotify に伝わります。どのサイトに貼ったカードかは伝えません。

## 公開する前に知っておくこと

- 聴いている時間から、生活のリズムや在宅の様子を推測されることがあります。
- 見た人が保存した内容は、公開をやめても消せません。
- 確実に隠したいときは、Worker を止めてください。Spotify のプライベートセッション中の曲が出ないことは、保証されていません。

## 連携をやめる

1. [Spotify のアプリの管理画面](https://www.spotify.com/account/apps/) で、作ったアプリのアクセス権を削除する
2. `npx cf workers delete now-playing-embed` で Worker を消す
3. 手元の `.dev.vars` を消す
4. Spotify の Dashboard で、作ったアプリを消す
5. README からカードを外す。GitHub に古い画像が残っていたら、[GitHub の手順](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/about-anonymized-urls)で消す

使うのをやめたら、すぐに全部消してください（Spotify の規約で決まっています）。
