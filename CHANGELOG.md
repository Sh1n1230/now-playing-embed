# Changelog

English | [日本語](docs/ja/CHANGELOG.md)

Changes that matter to users, by version. [Versioning](docs/versioning.md) explains how versions are numbered.

## [0.1.0] - 2026-12-14

The first version.

- Cards for sites (`embed.js` and `/embed`). Where JavaScript doesn't run, `/embed` shows the card as an image
- Cards from `embed.js` open Spotify in the same tab, and cards from `/embed` open it in a new tab
- An image card for READMEs (`/badge.svg`), and a redirect to the Spotify page of the track (`/open`)
- The last played track and its time when nothing is playing. `TIME_ZONE` sets the time zone on the image card (UTC by default)
- Text in English on the card, in `npm run setup`, and in logs
- `npm run setup` to get credentials, and `npm run deploy`, which also registers them

<!-- Translated from docs/ja/CHANGELOG.md (sha256: 50198f2e5d28d356). Run `npm run docs:stamp` after updating. -->
