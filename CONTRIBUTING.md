# コントリビューションの手引き

## 変えてよい範囲

見た目、貼り方、セットアップ、テスト、文書は、自由に試して提案してください。

次のものは Spotify の規約に関わるため、提案されても入れられません。

- 曲の情報を LLM などの AI に渡す機能
- 曲の履歴の保存や集計
- 再生の操作
- ほかの音楽サービスの曲や歌詞との組み合わせ

カードの表示を変えるときは、[表示の決まり](docs/display-rules.md)と、Spotify の [Design & Branding Guidelines](https://developer.spotify.com/documentation/design) を確認してください。ロゴを必ず添え、ジャケットは切り抜かず、何も重ねず、ぼかしません。

## 載せてはいけないもの

Issue、Pull Request、テスト、スクリーンショットに、次のものを載せないでください。

- `.dev.vars` の中身（Client Secret、refresh token）
- Spotify から取得した実際のデータ（API の応答、実際の曲のカード、曲名を含むログ）

Spotify から取得したデータは、AI のツールにも読ませないでください（[Spotify Developer Terms](https://developer.spotify.com/terms) で禁止されています）。例には `src/spec/support.ts` のような架空の曲を使います。

## 手元での検査

CI（`.github/workflows/ci.yml`）と同じ検査を、手元でも実行できます。認証情報は要りません。

```sh
npm ci --ignore-scripts
npm run typecheck
npm run lint
npm run test:coverage
npm run build
npx cf deploy --prebuilt --dry-run
```

最後の2つは、デプロイするものと同じバンドルを作り、アップロードせずに検査します。

### カバレッジ

`vitest.config.ts` の `thresholds` を下回ると、CI が失敗します。テストの無い経路を大きく足す変更を止めるための値で、実測より4ポイントほど下に置いています。変えるときは、実測値と理由を Pull Request に書いてください。

`public/embed.js` は、この集計に入りません。jsdom の上で文字列として動かしているため、行ごとの記録が取れないからです。振る舞いは `src/spec/browser.test.ts` で確かめています。

Pull Request に差分を表示する [GitHub のカバレッジ機能](https://docs.github.com/en/code-security/how-tos/maintain-quality-code/set-up-code-coverage)は、Code Quality を有効にする必要があります。2026-12-14 の時点で、このリポジトリでは有効にできません。使えるようになったら、成果物に残している `coverage/cobertura-coverage.xml` を `actions/upload-code-coverage` で送ります。

## Pull Request

`main` へは Pull Request で変更を入れ、squash merge します。タイトルがそのまま `main` のコミットメッセージになるので、[Conventional Commits](https://www.conventionalcommits.org/ja/v1.0.0/) の形（例: `fix: 429 の間は Spotify を呼ばない`）にしてください。

CI のジョブの名前や Node.js の版を変えるときは、`main` のルールセットの必須のチェックも確かめてください。名前が食い違うと、Pull Request をマージできなくなります。

利用者から見て変わることは、`CHANGELOG.md` の `[Unreleased]` に書いてください。[公開 API](docs/versioning.md#公開-api) の互換性を壊すときは、`feat!:` のようにタイトルの型に `!` を付け、利用者が直す方法も書いてください。

## レビューのコメント

指摘の重さが伝わるように、[Conventional Comments](https://conventionalcomments.org/) のラベルを先頭に付けます。

| ラベル | 使うとき |
|---|---|
| `praise:` | 良いところを伝える |
| `issue:` | 直すべき問題。直し方の案（`suggestion:`）も書く |
| `suggestion:` | 改善の提案。理由も書く |
| `todo:` | 小さいが必要な変更 |
| `question:` | 問題かどうか分からず、確かめたい |
| `nitpick:` | 好みの範囲。直さなくてよい |
| `note:` | 知らせるだけで、対応は要らない |

マージの前に直すものは `issue (blocking):`、後でもよいものは `suggestion (non-blocking):` のように書きます。

レビューには、良いと思ったところを `praise:` で少なくとも1つ書きます。見つからないときに、無理に書く必要はありません。`issue:` には、直し方の案を `suggestion:` で添えます。

## 依存の更新

Dependabot が、npm の minor と patch、GitHub Actions の更新を週に1回提案します。公開から7日たった版だけが対象です。脆弱性の修正は、この待ち時間やメジャー更新の除外とは関係なく提案されます。

npm のメジャー更新は提案されません。破壊的変更を1つずつ確かめる必要があるためです。四半期に一度（1・4・7・10月）、`npm outdated` で洗い出して手で上げます。`cloudflare.config.ts` の `compatibilityDate` も、このとき見直します。
