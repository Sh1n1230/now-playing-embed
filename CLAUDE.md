# CLAUDE.md

構成と使い方は README.md、各モジュールの約束はコードのコメントにある。

- **Spotify の実データを読まない。** API の応答、実際の曲で作ったカードやその画面、曲名を含むログは、AI ツールに入力できない（Spotify Developer Terms IV.4）。テストと見た目の確認には `src/spec/support.ts` のような架空の曲を使う。
- `.dev.vars` を読まない。
- Spotify のデータを LLM に渡す機能、曲の履歴の保存や集計、再生の操作は入れない。
- カードの表示を変えるときは、Spotify の [Design & Branding Guidelines](https://developer.spotify.com/documentation/design) を守る（ロゴを必ず添える、ジャケットを切り抜かない・重ねない・ぼかさない）。
- 変更したら `npm run typecheck && npm run lint && npm test` を通す。
- レビューのコメントは、CONTRIBUTING.md の「レビューのコメント」のラベルを付けて書く。
