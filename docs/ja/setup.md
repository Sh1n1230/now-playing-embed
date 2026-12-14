# セットアップの詳細

[English](../setup.md) | 日本語

基本の手順は、README の[クイックスタート](README.md#quick-start)にあります。この文書では、ほかの始め方と設定を説明します。

## Cloudflare のボタンから始める

クイックスタートの手順1の代わりに、次のボタンからも始められます。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Sh1n1230/now-playing-embed)

このリポジトリのコピーがあなたの GitHub に作られ、`main` に push するたびに Cloudflare がデプロイするようになります。Worker の名前は `now-playing-embed` のままにしてください。

最初のデプロイは、Spotify の認証情報がまだ無いので失敗します。作られたリポジトリを手元に clone し、クイックスタートの手順2から4を続けると動きます。

## 設定

`cloudflare.config.ts` の `env` に書き、`npm run deploy` でデプロイすると反映されます。

| 名前 | 値 | 既定 |
|---|---|---|
| `CORS_ORIGIN` | [script タグ](embedding.md#サイトscript-タグ)で貼るサイトのオリジン。複数あるときはカンマで区切る（例: `https://a.example,https://b.example`） | 空（どのサイトからも読めない） |
| `TIME_ZONE` | 画像のカードに出す時刻のタイムゾーン（例: `Asia/Tokyo`） | `UTC` |

## 自分の README に直す

fork やコピーの README の冒頭には、作者のカードが残っています。[自分のカード](embedding.md#github-の-readme)に置き換えるか、消してください。
