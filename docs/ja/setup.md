# セットアップの詳細

[English](../setup.md) | 日本語

基本の手順は、README の[クイックスタート](README.md#quick-start)にあります。この文書では、ほかの始め方と設定を説明します。

## Cloudflare のボタンから始める

クイックスタートの手順1の代わりに、次のボタンからも始められます。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Sh1n1230/now-playing-embed)

このリポジトリのコピーがあなたの GitHub に作られ、`main` に push するたびに Cloudflare がデプロイするようになります。Worker の名前は `now-playing-embed` のままにしてください。

最初のデプロイは、Spotify の認証情報がまだ無いので失敗します。作られたリポジトリを手元に clone し、クイックスタートの手順2から4を続けると動きます。

## GitHub Actions からデプロイする

`main` に統合するたびに、検査がすべて通ったあとで自動でデプロイできます。既定では動きません。Cloudflare のボタンから始めた場合は Cloudflare がデプロイするので、この設定は要りません。

先に手元で `npm run deploy` を1回実行し、Spotify の認証情報を Cloudflare に登録してください。GitHub Actions は Spotify の認証情報を扱いません。

1. Cloudflare で、Worker を編集する権限だけを持つ [API トークン](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/)を作る
2. GitHub のリポジトリの Settings で `production` という Environment を作り、デプロイできるブランチを `main` だけにする
3. その Environment の secrets に `CLOUDFLARE_API_TOKEN` と `CLOUDFLARE_ACCOUNT_ID` を登録する
4. リポジトリの Actions の variables に `DEPLOY_TO_CLOUDFLARE` を作り、値を `true` にする

デプロイされるのは `main` の `cloudflare.config.ts` の設定です。手元だけで変えた設定は反映されません。タイムゾーンだけは、Actions の variables に `TIME_ZONE` を作ると、ファイルを変えずに指定できます。

## 設定

`cloudflare.config.ts` の `env` に書き、`npm run deploy` でデプロイすると反映されます。

| 名前 | 値 | 既定 |
|---|---|---|
| `CORS_ORIGIN` | [script タグ](embedding.md#サイトscript-タグ)で貼るサイトのオリジン。複数あるときはカンマで区切る（例: `https://a.example,https://b.example`） | 空（どのサイトからも読めない） |
| `TIME_ZONE` | 画像のカードに出す時刻のタイムゾーン（例: `Asia/Tokyo`） | `UTC` |

`TIME_ZONE` は、デプロイするときの環境変数でも指定できます（例: `TIME_ZONE=Asia/Tokyo npm run deploy`）。環境変数があれば、ファイルの値より優先します。次に環境変数なしでデプロイすると、ファイルの値に戻ります。

## 自分の README に直す

fork やコピーの README の冒頭には、作者のカードが残っています。[自分のカード](embedding.md#github-の-readme)に置き換えるか、消してください。
