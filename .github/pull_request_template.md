<!-- タイトルは Conventional Commits の形にする（例: fix: 429 の間は Spotify を呼ばない）。squash merge で main のコミットメッセージになる -->

## 変更内容

## 確認したこと

- [ ] `npm run typecheck && npm run lint && npm test`
- [ ] 振る舞いを変えたなら、それを表すテストを足した
- [ ] 表示を変えたなら、`docs/display-rules.md` と Spotify の Design & Branding Guidelines を確かめた
- [ ] 利用者から見て変わることを `CHANGELOG.md` の `[Unreleased]` に書いた（無ければ不要）
- [ ] 認証情報と、Spotify から取得した実際のデータ（曲名・ログ・スクリーンショット）を含んでいない
