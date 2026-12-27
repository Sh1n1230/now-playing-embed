# CLAUDE.md

このファイルの正本は日本語の docs/ja/CLAUDE.md で、直下の CLAUDE.md はその英訳。構成と使い方は README.md、各モジュールの約束はコードのコメントにある。

- **Spotify の実データを読まない。** API の応答、実際の曲で作ったカードやその画面、曲名を含むログは、AI ツールに入力できない（Spotify Developer Terms IV.4）。テストと見た目の確認には `src/spec/support.ts` のような架空の曲を使う。README の冒頭のカードは作者の実データなので、画像（`/badge.svg`）と転送先（`/open`）を取得せず、表示した画面も読まない。
- **2027-01-07 からは、外部に送信する AI ツールでこのリポジトリを開発しない。** 手元で動かすモデルだけを使う。Spotify の規約、ガイドライン、API の仕様も、外部の AI ツールでは開かない。理由は CONTRIBUTING.md の「AI に渡してよいもの」にある。
- `.dev.vars` を読まない。
- Spotify のデータを LLM に渡す機能、曲の履歴の保存や集計、再生の操作は入れない。
- カードの表示を変えるときは、docs/ja/display-rules.md の決まりを守る（ロゴを必ず添える、ジャケットを切り抜かない・重ねない・ぼかさない）。
- コード、コメント、テスト名、カードとログの文言、コミットメッセージ、PR のタイトルは英語で書く。文書は日本語（`docs/ja/`）が正本なので、日本語を直してから、同じ名前の英語（大文字の名前は直下、ほかは `docs/`）に反映し、`npm run docs:stamp` を実行する。英語だけを直したり、読み比べずに記録したりしない。
- 変更したら `npm run typecheck && npm run lint && npm run format:check && npm test` を通す。文書を変えたら `npm run lint:ja && npm run lint:en` も通す。
- レビューのコメントは、CONTRIBUTING.md の「レビューのコメント」のラベルを付けて書く。
