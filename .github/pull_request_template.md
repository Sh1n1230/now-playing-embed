<!--
本文は日本語でも英語でも書けます。タイトルはなるべく英語で、Conventional Commits の形にする（例: fix: do not call Spotify during a 429）。squash merge で main のコミットメッセージになる
Write the description in Japanese or English. Write the title in English if you can, in the form of Conventional Commits (for example, fix: do not call Spotify during a 429). It becomes the commit message on main through a squash merge
-->

## 変更内容 / Changes

## 確認したこと / Checks

- [ ] `npm run typecheck && npm run lint && npm run format:check && npm test`
- [ ] 振る舞いを変えたなら、それを表すテストを足した<br>If the behavior changed, I added a test that shows it
- [ ] 表示を変えたなら、`docs/ja/display-rules.md` と Spotify の Design & Branding Guidelines を確かめた<br>If the display changed, I checked `docs/display-rules.md` and Spotify's Design & Branding Guidelines
- [ ] 文書を変えたなら、日本語と英語の両方を直し、読み比べてから `npm run docs:stamp` を実行した（日本語を書けなければ、その旨を書く）<br>If documents changed, I updated both Japanese and English, compared them, and ran `npm run docs:stamp` (if you can't write Japanese, say so)
- [ ] 利用者から見て変わることを `docs/ja/CHANGELOG.md` と `CHANGELOG.md` の `[Unreleased]` に書いた（無ければ不要）<br>I wrote changes that matter to users under `[Unreleased]` in both changelogs (if there are any)
- [ ] 認証情報と、Spotify から取得した実際のデータ（曲名・ログ・スクリーンショット）を含んでいない<br>This contains no credentials and no real data from Spotify (track titles, logs, screenshots)
