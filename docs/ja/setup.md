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

デプロイされるのは `main` の `cloudflare.config.ts` の設定です。手元だけで変えた設定は反映されません。ただし `TIME_ZONE` と `CARD_WIDTH` は、同じ名前の変数を Actions の variables に作ると、ファイルを変えずに指定できます。

## 設定

`cloudflare.config.ts` の `env` に書き、`npm run deploy` でデプロイすると反映されます。

| 名前 | 値 | 既定 |
|---|---|---|
| `TIME_ZONE` | 画像のカードに出す時刻のタイムゾーン（例: `Asia/Tokyo`） | `UTC` |
| `CARD_WIDTH` | 画像のカードの幅。280〜800の整数（px） | `460` |

どちらも、デプロイするときの環境変数でも指定できます（例: `TIME_ZONE=Asia/Tokyo npm run deploy`）。環境変数があれば、ファイルの値より優先します。次に環境変数なしでデプロイすると、ファイルの値に戻ります。使えない値を書くと、既定の値を使い、そのことをログに出します。

## ロゴのダウンロード

このリポジトリには、Spotify のロゴを入れていません。規約は使うことを認めていますが、その許可を、リポジトリをコピーする人に渡すことまでは認めていないためです。最初の `npm run dev`、`npm run build`、`npm run deploy` が、Spotify の [Design & Branding Guidelines](https://developer.spotify.com/documentation/design) のページで配っているロゴをダウンロードし、`.spotify-logo.svg` に保存します。次からは、このファイルを使います。Git には入れないでください。

ダウンロードできないときや、ロゴの形が変わっていたときは、エラーを出して止まります。公開中のカードはそのまま動きます。手元でロゴを用意するときは、同じページから「Download Full Logo」の zip を取り、中の `Full_Logo_White_RGB.svg` を、リポジトリの直下に `.spotify-logo.svg` という名前で置いてください。

## 自分の README に直す

fork やコピーの README の冒頭には、作者のカードが残っています。[自分のカード](embedding.md#github-の-readme)に置き換えるか、消してください。
