# 貼り方

[English](../embedding.md) | 日本語

カードを貼る3つの方法と、それぞれで変えられるところを説明します。`https://your-worker.example` を、デプロイした Worker の URL に置き換えてください。

## GitHub の README

```markdown
[![Now playing on Spotify](https://your-worker.example/badge.svg)](https://your-worker.example/open)
```

`/open` は、カードに出ている曲の Spotify のページへ転送します。画像を表示した後に曲が変わると、転送先は新しい曲になります。

画像は、必ず `/open` へのリンクを付けて貼ってください。Spotify の曲の情報には、Spotify へ戻るリンクを付ける決まりがあるためです（Design & Branding Guidelines）。画像だけを貼ると、リンクのないカードになります。

色は見る人の OS のダーク・ライトの設定に合わせます。固定するときは `badge.svg?theme=dark` か `badge.svg?theme=light` にしてください。

GitHub のテーマを OS と違う設定にしている人には、周りと逆の色のカードが出ます。GitHub のテーマに合わせるときは、代わりに次の HTML を貼ってください。

```html
<a href="https://your-worker.example/open">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://your-worker.example/badge.svg?theme=dark">
    <img alt="Now playing on Spotify" src="https://your-worker.example/badge.svg?theme=light">
  </picture>
</a>
```

画像は元の大きさの約68%より小さく表示されると（幅と高さのどちらかで）、曲の情報もジャケットも出さず、「Too small to show the track」とだけ出します。表の狭い列やスマートフォンでは、ここまで縮むことがあります。それより小さい表示は対応外です（[表示の決まり](display-rules.md)）。

画像の大きさは、曲によらず幅460px、高さ174pxです。曲がないときも、読み込めないときも変わりません。幅は `CARD_WIDTH` で変えられます（[設定](setup.md#設定)）。狭くすると、長い曲名が早く切り詰められます。

最後に聴いた時刻は UTC で出ます。変えるときは、`cloudflare.config.ts` の `TIME_ZONE` に `Asia/Tokyo` のようなタイムゾーンの名前を書いてデプロイしてください。ファイルを変えずに指定する方法は、[設定](setup.md#設定)にあります。

## サイト（iframe）

```html
<iframe src="https://your-worker.example/embed" width="468" height="240" style="border:0" title="Now playing" loading="lazy" referrerpolicy="no-referrer"></iframe>
```

クエリで次のことを変えられます（例: `https://your-worker.example/embed?theme=dark&max_width=400`）。

| クエリ | 値 | 既定 |
|---|---|---|
| `theme` | `auto`（閲覧者の OS の設定に合わせる）/ `dark` / `light` | `auto` |
| `max_width` | カードの最大幅。240〜1920（px）/ `full`（iframe の幅まで広げる） | `460` |
| `transparent` | `true` で背景を透過 | なし |
| `refresh` | 更新の間隔（秒）。30〜3600。30未満は30として扱います。Worker が結果を30秒使い回すためです | `30` |

カードは Worker が描き、iframe の中のスクリプトが更新します。JavaScript が動かないときは、開いたときのカードのまま更新されません。

カード全体が iframe に収まらないときは、曲を表示せず、「Too small to show the track」と出します（[表示の決まり](display-rules.md#色と大きさ)）。必要な高さは、ブラウザのコンソールにエラーとして出ます。曲名が長いほどカードは高くなるので、例の大きさ（幅468、高さ240）以上にしてください。幅が238px未満だと、ジャケットが文字の上に移ってさらに高くなります。118px未満では、高さによらず曲を表示しません。JavaScript が動かないときは、幅238px、高さ240pxのどちらかに足りなければ、曲を表示しません。

以前の版にあった script タグの貼り方（`embed.js`）は、なくしました。曲の情報を、ロゴと曲へのリンクのないデータとして渡さないためです（[変更履歴](CHANGELOG.md)）。
