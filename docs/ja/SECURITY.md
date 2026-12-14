# セキュリティポリシー

[English](../../SECURITY.md) | 日本語

## 脆弱性の報告

脆弱性は、公開の Issue や Pull Request に書かないでください。リポジトリの Security タブにある「Report a vulnerability」（[報告フォーム](https://github.com/Sh1n1230/now-playing-embed/security/advisories/new)）から、非公開で報告してください。英語でも受け付けます（Reports in English are welcome.）。

再現の手順、確かめたコミット、想定される影響を書いてください。認証情報と、Spotify から取得した実際のデータは載せないでください。

個人で保守しているので、返答の期日は決めていません。修正してから Security Advisory を公開します。

## 対象

修正するのは `main` の最新のコミットだけです。

このリポジトリのコードと、GitHub Actions のワークフローが対象です。次のものは対象外です。

- Worker の URL を知っている人が、再生中の曲や最後に聴いた曲を見られること（[プライバシー](privacy.md)で説明している動作）
- Spotify、Cloudflare、GitHub のサービスの問題

## 認証情報が漏れたとき

自分の Client Secret や refresh token が漏れたときは、[認証情報の扱い](credentials.md#漏れたときの対応)の手順で対応してください。
