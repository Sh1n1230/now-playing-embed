# 貼り方

[English](../embedding.md) | 日本語

カードを貼る3つの方法と、それぞれで変えられるところを説明します。`https://your-worker.example` を、デプロイした Worker の URL に置き換えてください。

## GitHub の README

```markdown
[![Now playing on Spotify](https://your-worker.example/badge.svg)](https://your-worker.example/open)
```

`/open` は、カードに出ている曲の Spotify のページへ転送します。画像を表示した後に曲が変わると、転送先は新しい曲になります。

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

最後に聴いた時刻は UTC で出ます。変えるときは、`cloudflare.config.ts` の `TIME_ZONE` に `Asia/Tokyo` のようなタイムゾーンの名前を書いてデプロイしてください。ファイルを変えずに指定する方法は、[設定](setup.md#設定)にあります。

## サイト（script タグ）

```html
<script src="https://your-worker.example/embed.js"></script>
```

先に `cloudflare.config.ts` の `CORS_ORIGIN` に、貼るサイトのオリジン（例: `https://yoursite.example`）を書いてデプロイしてください。書かないと「Could not load the track」と表示されます。

`async` や `defer` を付けても動きます。`type="module"` では動きません。

| 属性 | 値 | 既定 |
|---|---|---|
| `data-target` | カードを入れる要素の CSS セレクタ | スクリプトの直後 |
| `data-theme` | `auto`（閲覧者の OS の設定に合わせる）/ `dark` / `light` | `auto` |
| `data-max-width` | カードの最大幅。240〜1920（px）/ `full`（親の幅まで広げる） | `460` |
| `data-transparent` | `true` で背景を透過 | なし |
| `data-refresh` | 更新の間隔（秒）。30〜3600。30未満は30として扱います。Worker が結果を30秒使い回すためです | `30` |

## サイト（iframe）

```html
<iframe src="https://your-worker.example/embed" width="468" height="200" style="border:0" title="Now playing" loading="lazy" referrerpolicy="no-referrer"></iframe>
```

`theme`、`max_width`、`transparent`、`refresh` を指定できます（値は上の表と同じ）。`CORS_ORIGIN` の設定は要りません。JavaScript が動かないときは、README と同じ画像のカードを出します。この画像は自動では更新されません。
