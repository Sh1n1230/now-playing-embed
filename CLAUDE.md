# CLAUDE.md

The original of this file is the Japanese docs/ja/CLAUDE.md, and CLAUDE.md in the root is its English translation. README.md describes the structure and usage, and code comments describe what each module promises.

- **Don't read real data from Spotify.** API responses, cards made from real tracks or screenshots of them, and logs that contain track titles must not be given to AI tools (Spotify Developer Terms IV.4). To test and to check the appearance, use fictional tracks like the ones in `src/spec/support.ts`. The card at the top of the README is real data of the author, so don't fetch its image (`/badge.svg`) or the page it links to (`/open`), and don't read screenshots of it.
- **From 2027-01-07, don't develop this repository with AI tools that send data outside.** Use only models that run locally. Don't open Spotify's terms, guidelines, or API specification with external AI tools either. "What you can give to an AI" in CONTRIBUTING.md explains why.
- Don't read `.dev.vars`.
- Don't add features that pass Spotify data to an LLM, that store or aggregate the playback history, or that control playback.
- When changing the display of the card, follow the rules in docs/display-rules.md (always include the logo, and never crop, cover, or blur the artwork).
- Write code, comments, test names, the text of the card and the logs, commit messages, and the titles of pull requests in English. The Japanese documents (`docs/ja/`) are the originals, so edit the Japanese first, carry the change over to the English document of the same name (in the root for names in capitals, in `docs/` for the others), and run `npm run docs:stamp`. Don't edit only the English, and don't stamp without comparing both texts.
- After a change, make `npm run typecheck && npm run lint && npm run format:check && npm test` pass. After changing documents, also make `npm run lint:ja && npm run lint:en` pass.
- Label review comments as described in "Review comments" in CONTRIBUTING.md.

<!-- Translated from docs/ja/CLAUDE.md (sha256: ffb5b779083873e7). Run `npm run docs:stamp` after updating. -->
