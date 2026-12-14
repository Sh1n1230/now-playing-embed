# Security policy

English | [日本語](docs/ja/SECURITY.md)

## Report a vulnerability

Don't describe vulnerabilities in public issues or pull requests. Report them privately through "Report a vulnerability" in the Security tab of the repository ([report form](https://github.com/Sh1n1230/now-playing-embed/security/advisories/new)). You can write in English or Japanese.

Include the steps to reproduce the problem, the commit you checked, and the impact you expect. Don't include credentials or real data from Spotify.

One person maintains this project, so there is no promised response time. A security advisory is published after the fix.

## Scope

Only the latest commit on `main` receives fixes.

The code and the GitHub Actions workflows in this repository are in scope. The following are out of scope:

- That anyone who knows the URL of the Worker can see the track being played or the last played track. [Privacy](docs/privacy.md) describes this behavior.
- Problems in the services of Spotify, Cloudflare, or GitHub.

## If your credentials leak

If your own Client Secret or refresh token leaks, follow the steps in [Handling credentials](docs/credentials.md#if-they-leak).

<!-- Translated from docs/ja/SECURITY.md (sha256: 4445a10058337259). Run `npm run docs:stamp` after updating. -->
