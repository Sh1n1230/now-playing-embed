# コントリビューションの手引き

[English](../../CONTRIBUTING.md) | 日本語

## AI を使った開発と責任

このリポジトリは、AI を使った開発を前提にしています。Issue、Pull Request、レビューに AI を使って構いません。使わなくても構いません。

ただし、あなたの名前で出したものの責任は、AI ではなくあなたにあります。AI がほとんどを書いたときも、作者が出すときも同じです。この考え方は [No Meat Proxy](https://nomeatproxy.com/ja/) に沿っています。人と AI の間で文章を中継するだけの人にならないように、という呼びかけです。

### 出す前にすること

- 変更を全部読み、何をするものか、なぜそう書いたかを、自分の言葉で説明できるようにしてください。説明できない部分が残るときは、どこが分からないかを Pull Request に書いてください。
- AI が「確認した」と答えても、[手元での検査](#手元での検査)は自分で実行し、結果を見てください。
- AI が挙げた仕様や規約は、元の文書を開いて確かめてください。文書へのリンクを Pull Request に書くと、レビューする人も確かめられます。
- AI が書いた長い文章は、そのまま貼らないでください。読む人に必要なことだけを残してください。

### やりとりするとき

質問やレビューのコメントには、自分で理解した内容を答えてください。「AI がそう書いたから」は、理由の説明になりません。分からないときは、分からないと答えて構いません。翻訳や文章の下書きに AI を使うのも構いません。

### AI に渡してよいもの

AI ツールに渡してよい Spotify のものは、公開されている文書と API の仕様だけです。実際の曲のデータは、どんな目的でも渡せません（[載せてはいけないもの](#載せてはいけないもの)）。Spotify は、AI に渡す資料と、作ったものを見直す項目を [Build with Agents](https://developer.spotify.com/personal/documentation/web-api/tutorials/building-with-ai) にまとめています。

[Spotify Developer Terms](https://developer.spotify.com/terms) の IV.4 は、AI ツールに送ったものが学習に使われず、処理の後に残らないようにすることも、開発者に求めています。使うツールの設定を確かめてください。Spotify から求められたときは、使ったツールと用途を答える義務もあります。後から答えられるように、どちらも Pull Request に書いてください。

## 変えてよい範囲

見た目、貼り方、セットアップ、テスト、文書は、自由に試して提案してください。Issue と Pull Request は、日本語でも英語でも書けます。

次のものは Spotify の規約に関わるため、提案されても入れられません。

- 曲の情報を LLM などの AI に渡す機能
- 曲の履歴の保存や集計
- 再生の操作
- ほかの音楽サービスの曲や歌詞との組み合わせ

カードの表示を変えるときは、[表示の決まり](display-rules.md)と、Spotify の [Design & Branding Guidelines](https://developer.spotify.com/documentation/design) を確認してください。ロゴを必ず添え、ジャケットは切り抜かず、何も重ねず、ぼかしません。

## 載せてはいけないもの

Issue、Pull Request、テスト、スクリーンショットに、次のものを載せないでください。

- `.dev.vars` の中身（Client Secret、refresh token）
- Spotify から取得した実際のデータ（API の応答、実際の曲のカード、曲名を含むログ）

Spotify から取得したデータは、AI のツールにも読ませないでください（[Spotify Developer Terms](https://developer.spotify.com/terms) で禁止されています）。例には `src/spec/support.ts` のような架空の曲を使います。README の冒頭のカードは作者の実データなので、AI ツールに画像や転送先を読み込ませないでください。

## 手元での検査

CI（`.github/workflows/ci.yml`）と同じ検査を、手元でも実行できます。認証情報は要りません。

```sh
npm ci --ignore-scripts
npm run typecheck
npm run lint
npm run test:coverage
npm run build
npx cf deploy --prebuilt --dry-run
npm run lint:ja
npm run lint:en
```

`build` と `cf deploy` は、デプロイするものと同じバンドルを作り、アップロードせずに検査します。最後の2つは文書の検査で、[文書と言語](#文書と言語)で説明します。

### カードの部品

README 用の画像（`src/render/card.ts`）と、サイトに貼るカード（`src/embed/`）は、描き方だけが違います。文言、時刻、色、寸法、再生中の棒は `src/render/` の同じ部品を使うので、変えるときは部品の方を直してください。両方の文言と時刻が同じになることを、`src/spec/browser.test.ts` で確かめています。

サイトに配る `public/embed.js` は、`npm run dev`、`npm run build`、`npm run deploy` のたびに `src/embed/` から作られます。Git には入れず、手で直さないでください。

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
| `npm run lint:ja` | 日本語の文書 | [yomiyasu](https://github.com/nanaism/yomiyasu)（Python 3 が必要） |
| `npm run lint:en` | 英語の文書 | [Vale](https://vale.sh/) と、[Google の文書のスタイルガイド](https://developers.google.com/style)に沿った規則 |

日本語の文章は、[日本語技術文書の文章規範](https://gist.github.com/k16shikano/fd287c3133457c4fd8f5601d34aa817d)に沿って書きます。1つの段落に1つの話題だけを置くこと、確かめていないことを断定しないこと、中身の無い決まり文句や比喩を使わないことなどを定めたものです。検査では見つけられないものが多いので、自分で読み直してください。

どちらのコマンドも、CI が失敗するのは error だけです。そのほかの指摘は、直した方が読みやすくなるときだけ直してください。プライバシーと Spotify の規約についての文は、指摘に合わせて具体性を落とさないでください。

正しい語が指摘されるときは、日本語なら `.yomiyasu-words/allow.txt`、英語なら `.vale/styles/config/vocabularies/NowPlayingEmbed/accept.txt` に足します。英語の1か所だけを除くときは、`<!-- vale Google.Passive = NO -->` と `<!-- vale Google.Passive = YES -->` のように、規則の名前を書いて囲みます。

yomiyasu は `.claude/skills/yomiyasu` に入れてあり、Claude Code から推敲のスキルとしても使えます。中身は書き換えず、更新するときは `gh skill install nanaism/yomiyasu yomiyasu --agent claude-code --scope project --force --pin <版>` で入れ直します。

## 開発の流れ

[GitHub フロー](https://docs.github.com/ja/get-started/using-github/github-flow)に沿って進めます。

1. 自分の fork に、短くて内容の分かる名前のブランチを作る（例: `fix-retry-after`）。関係のない変更は、別のブランチに分ける
2. 変更する。1つのコミットには、まとまった1つの変更だけを入れる
3. [手元での検査](#手元での検査)を通す
4. Pull Request を作り、変更の内容と、解決する問題を書く。関係する Issue があればリンクする。途中で意見を聞きたいときは、下書き（draft）で作る
5. レビューのコメントに答え、直したものを同じブランチに push する
6. 検査が通り、指摘が解決したら、保守する人がマージする

### Pull Request

`main` へは Pull Request だけで変更を入れ、[squash merge](https://docs.github.com/ja/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/configuring-commit-squashing-for-pull-requests) します。この決まりは [ルールセット](https://docs.github.com/ja/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)で設定してあり、作者にも適用されます。タイトルがそのまま `main` のコミットメッセージになるので、[Conventional Commits](https://www.conventionalcommits.org/ja/v1.0.0/) の形（例: `fix: 429 の間は Spotify を呼ばない`）にしてください。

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
