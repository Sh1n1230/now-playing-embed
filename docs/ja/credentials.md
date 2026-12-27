# 認証情報の扱い

[English](../credentials.md) | 日本語

Client Secret と refresh token があると、ほかの人が運用者のアカウントの再生状況を読めます。この文書は、保存される場所、漏れたときの対応、更新の時期を説明します。

## 保存される場所

`npm run setup` は、認証情報を手元の `.dev.vars` に書きます。このファイルは Git に入りません。`npm run deploy` は、同じ内容を Cloudflare の Secrets に登録します。

これらの認証情報は GitHub には登録しません。[GitHub Actions からのデプロイ](setup.md#github-actions-からデプロイする)を有効にしたときに GitHub へ登録するのは、Cloudflare の API トークンとアカウント ID だけです。

`.dev.vars` の中身は、Issue、Pull Request、スクリーンショットに載せないでください。

## 漏れたときの対応

次の順に対応してください。

1. Spotify の Dashboard で Client Secret を作り直す
2. [Spotify のアプリの管理画面](https://www.spotify.com/account/apps/) で、作ったアプリのアクセス権を削除する
3. **24時間以内に** security@spotify.com へ連絡する（規約で決まっています）
4. `npm run setup` と `npm run deploy` をもう一度実行する

## 6か月ごとの更新

Spotify の承認は6か月で失効します。失効する前に `npm run setup` と `npm run deploy` をもう一度実行してください。期限の日付は、`npm run setup` の最後に表示されます。

使うのをやめるときの手順は、[プライバシー](privacy.md#連携をやめる) にあります。
