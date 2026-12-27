<!--
本文は日本語でも英語でも書けます。タイトルはなるべく英語で、Conventional Commits の形にする（例: fix: do not call Spotify during a 429）。squash merge で main のコミットメッセージになる
Write the description in Japanese or English. Write the title in English if you can, in the form of Conventional Commits (for example, fix: do not call Spotify during a 429). It becomes the commit message on main through a squash merge
-->

## 変更内容 / Changes

<!--
AI ツールを使ったなら、ツールの名前、プラン（または契約）、用途も書く。出したものの責任は、あなたにある（CONTRIBUTING の「AI を使った開発と責任」）
If you used AI tools, also write their names, your plans (or agreements), and what you used them for. You are responsible for what you submit ("Developing with AI, and who is responsible" in CONTRIBUTING)
-->

## 確認したこと / Checks

- [ ] 変更を全部読み、自分の言葉で説明できる<br>I read the whole change and can explain it in my own words
- [ ] `npm run typecheck && npm run lint && npm run format:check && npm test`
- [ ] 振る舞いを変えたなら、それを表すテストを足した<br>If the behavior changed, I added a test that shows it
- [ ] 表示を変えたなら、`docs/ja/display-rules.md` と Spotify の Design & Branding Guidelines を確かめた<br>If the display changed, I checked `docs/display-rules.md` and Spotify's Design & Branding Guidelines
- [ ] 文書を変えたなら、日本語と英語の両方を直し、読み比べてから `npm run docs:stamp` を実行した（日本語を書けなければ、その旨を書く）<br>If documents changed, I updated both Japanese and English, compared them, and ran `npm run docs:stamp` (if you can't write Japanese, say so)
- [ ] 利用者から見て変わることを `docs/ja/CHANGELOG.md` と `CHANGELOG.md` の `[Unreleased]` に書いた（無ければ不要）<br>I wrote changes that matter to users under `[Unreleased]` in both changelogs (if there are any)
- [ ] 認証情報と、Spotify から取得した実際のデータ（曲名・ログ・スクリーンショット）を含んでいない<br>This contains no credentials and no real data from Spotify (track titles, logs, screenshots)
- [ ] AI ツールを使ったなら、CONTRIBUTING の「AI に渡してよいもの」の条件を満たすツールだけを使った<br>If I used AI tools, they all meet the conditions in "What you can give to an AI" in CONTRIBUTING
