# 困ったとき

[English](../troubleshooting.md) | 日本語

## 「Could not load the track」と出る

次のことを確かめてください。

| 出る場所 | 確かめること |
|---|---|
| どのカードにも | 認証情報の期限が切れていないか（[更新の手順](credentials.md#6か月ごとの更新)）、Spotify を呼べる回数を超えていないか。ログに「403」とあるときは、アプリの所有者が Spotify Premium か、つないだアカウントが Dashboard の User Management に登録されているか |

## Spotify を呼べる回数を超えたとき

Spotify を呼べる回数は、同じ開発者アカウントのアプリ全体で共有されます。この Worker は取得した結果を 30 秒使い回し、上限を超えたら Spotify が指定した時間（`Retry-After`）まで呼びません。その間、カードには曲ではなく「Could not load the track」と出ます。サイトに貼ったカードがこの表示に切り替わるのは、待ち時間が更新の間隔より長いときはすぐ、短いときは続けて3回失敗してからです。それまでは前の曲を残します。

ログには、短い時間の回数の制限なら「Short-term rate limit exceeded」、1日などの上限（クォータ）なら「Quota exceeded」と出ます。どちらも、指定の時間が過ぎたら、次にカードが表示されたときに自動で呼び出しを再開します。Spotify の [Quotas & Rate Limits](https://developer.spotify.com/personal/documentation/web-api/concepts/rate-limits-personal) は、クォータを超えたら自動で再試行せず、指定の時間が過ぎるまで待つよう求めており、この Worker は指定の時間までを待つ期間と読んでいます。

待つ時間は、Worker のメモリに置きます。Cloudflare が Worker を複数の場所で動かしているときは、場所ごとに一度ずつ Spotify から断られてから止まります。Worker が作り直されたときも、もう一度断られるまで呼びます。

クォータを超えたときは、同じ開発者アカウントのほかのアプリが Spotify を呼びすぎていないかも確かめてください。

## 解決しないとき

[Issue](https://github.com/Sh1n1230/now-playing-embed/issues) に、日本語か英語で書いてください。認証情報と、実際の曲名が入ったログやスクリーンショットは載せないでください。
