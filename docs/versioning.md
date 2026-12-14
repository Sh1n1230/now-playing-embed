# Versioning

English | [日本語](ja/versioning.md)

This project follows [Semantic Versioning 2.0.0](https://semver.org/). The version number tells you whether an upgrade requires changes to the cards you added or to your configuration.

## Public API

The public API is what users add to their pages or configure. Compatibility is judged only by what is in the following table.

| Item | What is promised |
|---|---|
| URLs | The paths and roles of `/embed.js`, `/embed`, `/badge.svg`, `/open`, and `/api/now-playing` |
| Attributes of `embed.js` | The names, accepted values, and defaults of `data-target`, `data-theme`, `data-max-width`, `data-transparent`, and `data-refresh` |
| Query of `/embed` | The names, accepted values, and defaults of `theme`, `max_width`, `transparent`, and `refresh` |
| Query of `/badge.svg` | The name, accepted values, and default of `theme` |
| JSON of `/api/now-playing` | The names and types of the fields in a successful response (`NowPlayingResponse` in `src/types/index.ts`) |
| Configuration | The names and meanings of `CORS_ORIGIN`, `TIME_ZONE`, `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, and `SPOTIFY_REFRESH_TOKEN` |
| Commands | `npm run setup` and `npm run deploy` |
| Runtime | The Node.js versions in `engines` in `package.json` |

The following are internal and can change in any version.

- Modules and functions in `src/`, and URLs that aren't in the table (`/health`, `/spotify-logo.svg`, and the demo page)
- The structure of the HTML, CSS, and SVG inside the card, and its colors and text
- The body of error responses, logs, cache durations, and rate limits
- Commands and dependencies for development

## Current stage (0.y.z)

The version is 0.y.z, which means initial development. The public API isn't stable and can change in any version. Check the [changelog](../CHANGELOG.md) before you upgrade.

At this stage, version numbers change as follows.

- A change that breaks the public API, or a new feature: minor (0.1.0 → 0.2.0)
- Only bug fixes that keep compatibility: patch (0.1.0 → 0.1.1)

The version becomes 1.0.0 once the project has been running continuously with a real Spotify account and no changes that break the public API are planned.

## From 1.0.0 on

| Change | Number to raise |
|---|---|
| Breaks the public API | major |
| Adds features to the public API while keeping compatibility, or deprecates a part of it | minor |
| Fixes bugs while keeping compatibility | patch |

The amount of work or how much the appearance changes doesn't matter. Changes made to follow Spotify's terms or API use the same table. In that case, the changelog says that the reason is an external change.

## Deprecation

1. Write in the documents and the changelog that the item is deprecated and what replaces it, and release a new minor version.
2. After at least one minor version with the deprecation notice, remove the item in the next major version.

These steps might be skipped when a change can't wait, for example to follow Spotify's terms. Even then, compatibility decides the version number, and the changelog gives the reason for skipping them.

## Release steps

A version is the `version` in `package.json` and a Git tag that starts with `v` (for example, `v0.1.0`). People who use a fork can check their version in their own `package.json`.

1. Change `[Unreleased]` in `docs/ja/CHANGELOG.md` and `CHANGELOG.md` to the heading of the version (for example, `## [0.1.0] - 2026-01-31`), and run `npm run docs:stamp`.
2. Update `package.json` and `package-lock.json` with `npm version <version> --no-git-tag-version`, and merge this into `main` together with step 1 in a pull request.
3. Tag that commit on `main` and create a GitHub release.

A released version never changes, and its tag is never moved. Mistakes are fixed in a new version.

Pre-releases (such as `1.0.0-rc.1`) and build metadata (`+` and what follows) aren't used.

<!-- Translated from docs/ja/versioning.md (sha256: 6273a5904b966d13). Run `npm run docs:stamp` after updating. -->
