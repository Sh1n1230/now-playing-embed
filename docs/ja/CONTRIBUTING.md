# コントリビューションの手引き

[English](../../CONTRIBUTING.md) | 日本語

## AI を使った開発と責任

下の「[AI に渡してよいもの](#ai-に渡してよいもの)」の条件を満たすなら、Issue、Pull Request、レビューに AI ツールを使って構いません。使わなくても構いません。

ただし、あなたの名前で出したものの責任は、AI ではなくあなたにあります。AI がほとんどを書いたときも、作者が出すときも同じです。この考え方は [No Meat Proxy](https://nomeatproxy.com/ja/) に沿っています。人と AI の間で文章を中継するだけの人にならないように、という呼びかけです。

### 出す前にすること

- 変更を全部読み、何をするものか、なぜそう書いたかを、自分の言葉で説明できるようにしてください。説明できない部分が残るときは、どこが分からないかを Pull Request に書いてください。
- AI が「確認した」と答えても、[手元での検査](#手元での検査)は自分で実行し、結果を見てください。
- AI が挙げた仕様や規約は、元の文書を開いて確かめてください。文書へのリンクを Pull Request に書くと、レビューする人も確かめられます。
- AI が書いた長い文章は、そのまま貼らないでください。読む人に必要なことだけを残してください。

### やりとりするとき

質問やレビューのコメントには、自分で理解した内容を答えてください。「AI がそう書いたから」は、理由の説明になりません。分からないときは、分からないと答えて構いません。翻訳や文章の下書きに AI を使うのも構いません。

### AI に渡してよいもの

[Spotify Developer Terms](https://developer.spotify.com/terms) の IV.4 は、開発に使う AI ツールに条件を付けています。このリポジトリへの変更は Spotify の API を使うアプリの開発に当たるので、保守する人が規約を守れるように、変更を出す人にも同じ条件をお願いします。

AI ツールに入れてよい Spotify のものは、Spotify の開発者向けの文書、サンプル、API の仕様だけです。目的も、このリポジトリの開発に限ります。それ以外の Spotify のものは、目的を問わず入れられません。曲名やアーティスト名、ジャケット、API の応答、自分の再生履歴、README の冒頭のカード（作者の実データ）が当たります。

ツールは、送ったものについて次の3つを全部満たすものだけを使ってください。

- その処理のセッションが終わったら、保持も利用もされない
- モデルの学習や改良に使われない
- ほかの第三者に開示されない

学習を止める設定だけでは、1つ目を満たせないことがあります。会話を削除まで保存するプランが多いためです。このリポジトリには Spotify の文書をもとにした説明が入っているので、AI ツールにリポジトリを読ませるだけでも、この条件がかかるものとして扱います。

保守する人は、2027-01-07 から、このリポジトリの開発に使う AI を、手元で動かし外部に送信しないモデルに限ります。手元のモデルなら提供者への送信が起きず、上の3つの条件に触れないと読めるためです。これは条文の解釈で、Spotify に確かめたものではありません。公式の説明が出たら見直します。手元のモデルでも、入れてよいものの範囲は変わりません。

Spotify から求められたときは、使ったツール、用途、条件を満たすことを示す資料を出す義務があります。後から答えられるように、ツールの名前、プラン（または契約）、用途を Pull Request に書いてください。

## 変えてよい範囲

2027-01-07 からは[メンテナンスモード](README.md)に入り、次の変更だけを受け付けます。

- 不具合とセキュリティの修正
- 依存の更新
- Spotify の規約や API の変更への対応
- 文書の誤りの修正

新しい機能の提案は受け付けません。必要なときは、fork して自由に作ってください。返信には時間がかかることがあります。

それまでは、見た目、貼り方、セットアップ、テスト、文書も、自由に試して提案してください。Issue と Pull Request は、日本語でも英語でも書けます。

次のものは Spotify の規約に関わるため、時期によらず、提案されても入れられません。

- 曲の情報を LLM などの AI に渡す機能
- 曲の履歴の保存や集計
- 再生の操作
- ほかの音楽サービスの曲や歌詞との組み合わせ

カードの表示を変えるときは、[表示の決まり](display-rules.md)と、Spotify の [Design & Branding Guidelines](https://developer.spotify.com/documentation/design) を確認してください。ロゴを必ず添え、ジャケットは切り抜かず、何も重ねず、ぼかしません。

## 載せてはいけないもの

Issue、Pull Request、テスト、スクリーンショットに、次のものを載せないでください。

- `.dev.vars` の中身（Client Secret、refresh token）
- Spotify から取得した実際のデータ（API の応答、実際の曲のカード、曲名を含むログ）

例には `src/spec/support.ts` のような架空の曲を使います。同じデータは AI ツールにも入れられません（[AI に渡してよいもの](#ai-に渡してよいもの)）。

## 手元での検査

CI（`.github/workflows/ci.yml`）と同じ検査を、手元でも実行できます。認証情報は要りません。

必要なものは次の2つです。

- Node.js。`package.json` の `engines` にある版で動きます。`.nvmrc` の版を使うと、CI のバンドルの検査とデプロイにそろいます
- Python 3.9 以降。`npm run lint:ja` だけで使います

```sh
npm ci --ignore-scripts
npm run typecheck
npm run lint
npm run format:check
npm run test:coverage
npm run build
npx cf deploy --prebuilt --dry-run
npx playwright install --only-shell chromium
npm run test:e2e
npm run lint:ja
npm run lint:en
```

`build` と `cf deploy` は、デプロイするものと同じバンドルを作り、アップロードせずに検査します。`build` は Spotify のロゴも[ダウンロードします](setup.md#ロゴのダウンロード)。最後の2つは文書の検査で、[文書と言語](#文書と言語)で説明します。

コードの整形には [Prettier](https://prettier.io/) を使います。`format:check` が失敗したら、`npm run format` で直せます。文書と HTML は対象外です（理由は `.prettierignore` にあります）。

### ブラウザでのテスト

`npm run test:e2e` は、ビルドした Worker を手元で動かし、カードを Chromium で開きます（`e2e/`）。Spotify の応答は架空の曲に、ロゴは架空の形に差し替えてあり、`.dev.vars` は読みません。このときのビルド（`npm run build -- --mode e2e`）はデプロイしないでください。初回だけ、`npx playwright install --only-shell chromium` で Chromium を入れてください。CI では、ロゴの大きさを測るテストを Firefox と WebKit でも動かします。

細かい振る舞いのテストは `src/spec/` に書きます。`e2e/` に足すのは、CSP や iframe のように、本物のブラウザでしか確かめられないものだけです。

### 静的ファイルのヘッダー

`npm run dev` では `public/_headers` が効きません。デモ画面（`/`）の CSP や `embed-refresh.js` の `Cache-Control` は付かないので、変えたときはデプロイしてから確かめてください。

```sh
curl -I https://your-worker.example/
curl -I https://your-worker.example/embed-refresh.js
```

| パス | 確かめるヘッダー |
|---|---|
| `/` | `Content-Security-Policy`、`X-Frame-Options`、`X-Content-Type-Options` |
| `/embed-refresh.js` | `Cache-Control` |

値が `public/_headers` と同じならかまいません。CSP を変えたときは、ブラウザでデモ画面を開き、コンソールに CSP のエラーが出ないことも確かめてください。`/embed` など Worker を通るパスのヘッダーは、`npm run dev` でも付きます。

### カードの部品

README 用の画像（`src/render/card.ts`）と、サイトに貼るカード（`src/render/htmlCard.ts`）は、描き方だけが違います。文言、時刻、色、寸法、再生中の棒は `src/render/` の同じ部品を使うので、変えるときは部品の方を直してください。両方の文言と時刻が同じになることを、`src/spec/browser.test.ts` で確かめています。

サイトに貼るカードを更新する `public/embed-refresh.js` は、`npm run dev`、`npm run build`、`npm run deploy` のたびに `src/embed/` から作られます。Git には入れず、手で直さないでください。

### カバレッジ

`vitest.config.ts` の `thresholds` を下回ると、CI が失敗します。テストの無い経路を大きく足す変更を止めるための値で、実測より4ポイントほど下に置いています。変えるときは、実測値と理由を Pull Request に書いてください。

Pull Request に差分を表示する [GitHub のカバレッジ機能](https://docs.github.com/en/code-security/how-tos/maintain-quality-code/set-up-code-coverage)は、Code Quality を有効にする必要があります。2026-12-14 の時点で、このリポジトリでは有効にできません。使えるようになったら、成果物に残している `coverage/cobertura-coverage.xml` を `actions/upload-code-coverage` で送ります。

## 文書と言語

コード、コメント、テスト名、カードとログの文言は英語で書きます。文書は日本語と英語の両方を置きます。

日本語の文書（`docs/ja/`）が正本で、英語の文書（リポジトリの直下と `docs/`）はその翻訳です。`docs/ja/README.md` のように大文字の名前の文書は直下に、ほかは `docs/` に、同じ名前の英語版があります。内容が食い違うときは、日本語の方が正しいものとします。保守する人の母語が日本語で、規約やプライバシーの細かい違いを正確に書けるためです。Issue と Pull Request のテンプレートは、1つのファイルに両方の言語を書きます。

### 文書を変えるとき

1. 日本語の文書（`docs/ja/`）を直す
2. 同じ変更を、同じ名前の英語の文書に入れる
3. `npm run docs:stamp` を実行する

`docs:stamp` は、どの内容の日本語から訳したかを、英語の文書の末尾に記録します。日本語だけを変えると記録と合わなくなり、`npm test` が失敗します。見出し、箇条書き、表、コード、リンクが両方の言語でそろっているかも調べますが、訳の意味が正しいかは分かりません。記録する前に読み比べてください。

日本語を書けないときは、英語の文書だけを直し、そのことを Pull Request に書いてください。保守する人が日本語に反映します。それまで `npm test` が失敗していても構いません。

### 文章の検査

| コマンド | 対象 | 使うもの |
|---|---|---|
| `npm run lint:ja` | 日本語の文書 | [yomiyasu](https://github.com/nanaism/yomiyasu)（Python 3.9 以降が必要） |
| `npm run lint:en` | 英語の文書 | [Vale](https://vale.sh/) と、[Google の文書のスタイルガイド](https://developers.google.com/style)に沿った規則 |

日本語の文章は、[日本語技術文書の文章規範](https://gist.github.com/k16shikano/fd287c3133457c4fd8f5601d34aa817d)に沿って書きます。1つの段落に1つの話題だけを置くこと、確かめていないことを断定しないこと、中身の無い決まり文句や比喩を使わないことなどを定めたものです。検査では見つけられないものが多いので、自分で読み直してください。

どちらのコマンドも、CI が失敗するのは error だけです。そのほかの指摘は、直した方が読みやすくなるときだけ直してください。プライバシーと Spotify の規約についての文は、指摘に合わせて具体性を落とさないでください。

正しい語が指摘されるときは、日本語なら `.yomiyasu-words/allow.txt`、英語なら `.vale/styles/config/vocabularies/NowPlayingEmbed/accept.txt` に足します。英語の1か所だけを除くときは、`<!-- vale Google.Passive = NO -->` と `<!-- vale Google.Passive = YES -->` のように、規則の名前を書いて囲みます。

リンク切れと、ロゴをダウンロードできるかは、`.github/workflows/links.yml` が週に1回調べます。GitHub は、60日間活動の無い公開リポジトリの定期実行を自動で止めます。しばらく間が空いたあとは、Actions の Check links を開き、止まっていたら有効に戻してください。

yomiyasu は `.claude/skills/yomiyasu` に入れてあり、Claude Code から推敲のスキルとしても使えます。中身は書き換えず、更新するときは `gh skill install nanaism/yomiyasu yomiyasu --agent claude-code --scope project --force --pin <版>` で入れ直します。

## 開発の流れ

[GitHub フロー](https://docs.github.com/ja/get-started/using-github/github-flow)に沿って進めます。

1. 自分の fork（保守する人はこのリポジトリ）に、短くて内容の分かる名前のブランチを作る（例: `fix/retry-after`）。関係のない変更は、別のブランチに分ける
2. 変更する。1つのコミットには、まとまった1つの変更だけを入れる
3. [手元での検査](#手元での検査)を通す
4. Pull Request を作り、変更の内容と、解決する問題を書く。関係する Issue があればリンクする。途中で意見を聞きたいときは、下書き（draft）で作る
5. レビューのコメントに答え、直したものを同じブランチに push する
6. 検査が通り、指摘が解決したら、保守する人がマージする

### Pull Request

`main` へは Pull Request だけで変更を入れ、[squash merge](https://docs.github.com/ja/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/configuring-commit-squashing-for-pull-requests) します。この決まりは [ルールセット](https://docs.github.com/ja/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)で設定してあり、作者にも適用されます。タイトルがそのまま `main` のコミットメッセージになるので、[Conventional Commits](https://www.conventionalcommits.org/ja/v1.0.0/) の形（例: `fix: do not call Spotify during a 429`）にしてください。

タイトルとコミットメッセージは、なるべく英語で書いてください。検査はしていないので、英語が難しければ日本語でもかまいません。本文はどちらの言語でも書けます。

CI のジョブの名前や Node.js の版を変えるときは、`main` のルールセットの必須のチェックも確かめてください。名前が食い違うと、Pull Request をマージできなくなります。

利用者から見て変わることは、`docs/ja/CHANGELOG.md` と `CHANGELOG.md` の `[Unreleased]` に書いてください。[公開 API](versioning.md#公開-api) の互換性を壊すときは、`feat!:` のようにタイトルの型に `!` を付け、利用者が直す方法も書いてください。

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

Pull Request で依存を足したり上げたりすると、`.github/workflows/dependency-review.yml` が既知の脆弱性を調べます。深刻度が moderate 以上のものが新しく入るときは失敗します。開発用の依存も対象です。

Dependabot が、npm の minor と patch、GitHub Actions の更新を週に1回提案します。公開から7日たった版だけが対象です。脆弱性の修正は、この待ち時間やメジャー更新の除外とは関係なく提案されます。yomiyasu、Vale の規則（`.vale.ini`）、actionlint は Dependabot の対象外なので、手で上げます。

npm のメジャー更新は提案されません。破壊的変更を1つずつ確かめる必要があるためです。四半期に一度（1・4・7・10月）、`npm outdated` で洗い出して手で上げます。`cloudflare.config.ts` の `compatibilityDate` も、このとき見直します。

## 参考にしている文書

この手引きと設計の判断は、次の文書をもとにしています。書かれていることを全部採り入れているわけではありません。Spotify の規約とほかの文書が食い違うときは、規約に従います。

| 文書 | もとにしているところ |
|---|---|
| [No Meat Proxy](https://nomeatproxy.com/ja/) | AI を使うときの責任 |
| [GitHub フロー](https://docs.github.com/ja/get-started/using-github/github-flow) | ブランチと Pull Request の進め方 |
| [Conventional Commits](https://www.conventionalcommits.org/ja/v1.0.0/) | Pull Request のタイトル |
| [Conventional Comments](https://conventionalcomments.org/) | レビューのコメント |
| [Semantic Versioning](https://semver.org/) | [バージョンの付け方](versioning.md) |
| [Spotify Developer Terms](https://developer.spotify.com/terms)、[Developer Policy](https://developer.spotify.com/policy) | 入れられない機能、データの扱い |
| [Spotify の Design & Branding Guidelines](https://developer.spotify.com/documentation/design) | [表示の決まり](display-rules.md) |
| [Build with Agents](https://developer.spotify.com/personal/documentation/web-api/tutorials/building-with-ai) | AI に渡す資料と、見直す項目 |
| [日本語技術文書の文章規範](https://gist.github.com/k16shikano/fd287c3133457c4fd8f5601d34aa817d) | 日本語の文章 |
| [Google の文書のスタイルガイド](https://developers.google.com/style) | 英語の文章 |
| [GitHub の README の説明](https://docs.github.com/ja/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes) | README に書く内容 |
| [Brutalist Web Design](https://brutalist-web.design/)、[Motherfucking Website](https://motherfuckingwebsite.com/) | 軽さ、読みやすさ、リンクの見せ方、「戻る」が使えること |
| [Just for Fun. No, Really.](https://justforfunnoreally.dev/) | 利用者数や収益を目標にしない姿勢 |
