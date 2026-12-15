# 困ったとき

[English](../troubleshooting.md) | 日本語

## 「Could not load the track」と出る

次のことを確かめてください。

| 出る場所 | 確かめること |
|---|---|
| サイトに script タグで貼ったカードだけ | `CORS_ORIGIN` に、貼ったサイトのオリジンがあるか |
| どのカードにも | 認証情報の期限が切れていないか（[更新の手順](credentials.md#6か月ごとの更新)）、Spotify を呼べる回数を超えていないか。ログに「403」とあるときは、アプリの所有者が Spotify Premium か、つないだアカウントが Dashboard の User Management に登録されているか |

Spotify を呼べる回数は、同じ開発者アカウントのアプリ全体で共有されます。この Worker は取得した結果を 30 秒使い回し、上限を超えたら Spotify が指定した時間まで呼びません。

## 解決しないとき

[Issue](https://github.com/Sh1n1230/now-playing-embed/issues) に、日本語か英語で書いてください。認証情報と、実際の曲名が入ったログやスクリーンショットは載せないでください。
