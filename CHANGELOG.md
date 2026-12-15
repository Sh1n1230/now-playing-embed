# Changelog

English | [日本語](docs/ja/CHANGELOG.md)

Changes that matter to users, by version. [Versioning](docs/versioning.md) explains how versions are numbered.

## [Unreleased]

- Fixed a bug where overlapping token refreshes could discard a valid refresh token and leave the card at "Could not load the track"
- Logs no longer contain artwork URLs or the body of Spotify's responses. The advice for fixing failed authentication now appears only in the log, not in the public response
- On cards for sites, the title is no longer underlined on hover or keyboard focus
- When the card is shown many times at once, the Worker now calls Spotify once instead of once per view. If Cloudflare runs the Worker in several places, each of them calls once
- In GitHub READMEs, the image card could stay several minutes old. `/badge.svg` now returns `private` and `max-age=0`
- When Spotify is slow, the README card is now returned after about 8 seconds at most. If that isn't enough time, it shows the track without artwork, or "Could not load the track"

## [0.1.0] - 2026-12-14

The first version.

- Cards for sites (`embed.js` and `/embed`). Where JavaScript doesn't run, `/embed` shows the card as an image
- Cards from `embed.js` open Spotify in the same tab, and cards from `/embed` open it in a new tab
- An image card for READMEs (`/badge.svg`), and a redirect to the Spotify page of the track (`/open`)
- The last played track and its time when nothing is playing. `TIME_ZONE` sets the time zone on the image card (UTC by default)
- Text in English on the card, in `npm run setup`, and in logs
- `npm run setup` to get credentials, and `npm run deploy`, which also registers them

<!-- Translated from docs/ja/CHANGELOG.md (sha256: 4a60c0520961bfaa). Run `npm run docs:stamp` after updating. -->
