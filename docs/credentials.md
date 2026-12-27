# Handling credentials

English | [日本語](ja/credentials.md)

With your Client Secret and refresh token, someone else can read the playback state of your account. This document explains where the credentials are stored, what to do if they leak, and when to renew them.

## Where they're stored

`npm run setup` writes the credentials to `.dev.vars` on your machine. Git ignores this file. `npm run deploy` registers the same values as secrets in Cloudflare.

These credentials are never registered with GitHub. If you turn on [deploying from GitHub Actions](setup.md#deploy-from-github-actions), you register only a Cloudflare API token and account ID there.

Don't include the contents of `.dev.vars` in issues, pull requests, or screenshots.

## If they leak

Follow these steps in order.

1. Rotate the Client Secret in the Spotify Dashboard.
2. On [Spotify's page for managing apps](https://www.spotify.com/account/apps/), remove the access of the app you created.
3. **Within 24 hours**, contact security@spotify.com. Spotify's terms require this.
4. Run `npm run setup` and `npm run deploy` again.

## Renew every 6 months

Spotify's authorization expires after 6 months. Before it expires, run `npm run setup` and `npm run deploy` again. `npm run setup` shows the deadline at the end.

To stop using the card, follow the steps in [Privacy](privacy.md#disconnect).

<!-- Translated from docs/ja/credentials.md (sha256: 98b12e642288aaa8). Run `npm run docs:stamp` after updating. -->
