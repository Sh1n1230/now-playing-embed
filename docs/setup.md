# Setup details

English | [日本語](ja/setup.md)

The basic steps are in the [quick start](../README.md#quick-start) in the README. This document explains another way to start, and the settings.

## Start from the Cloudflare button

Instead of step 1 of the quick start, you can also start from this button.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Sh1n1230/now-playing-embed)

It creates a copy of this repository in your GitHub account, and Cloudflare deploys it each time you push to `main`. Keep `now-playing-embed` as the name of the Worker.

The first deployment fails, because there are no Spotify credentials yet. Clone the new repository and continue with steps 2 to 4 of the quick start to make it work.

## Settings

Write them in `env` in `cloudflare.config.ts`, and deploy with `npm run deploy` to apply them.

| Name | Value | Default |
|---|---|---|
| `CORS_ORIGIN` | Origin of the site where you add the card with a [script tag](embedding.md#site-script-tag). Separate several origins with commas (for example, `https://a.example,https://b.example`) | Empty (no site can read it) |
| `TIME_ZONE` | Time zone of the time on the image card (for example, `Asia/Tokyo`) | `UTC` |

## Update the README of your copy

The README of your fork or copy still shows the author's card at the top. Replace it with [your own card](embedding.md#github-readme), or remove it.

<!-- Translated from docs/ja/setup.md (sha256: 203c59d56e04dc6a). Run `npm run docs:stamp` after updating. -->
