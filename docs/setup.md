# Setup details

English | [日本語](ja/setup.md)

The basic steps are in the [quick start](../README.md#quick-start) in the README. This document explains another way to start, and the settings.

## Start from the Cloudflare button

Instead of step 1 of the quick start, you can also start from this button.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Sh1n1230/now-playing-embed)

It creates a copy of this repository in your GitHub account, and Cloudflare deploys it each time you push to `main`. Keep `now-playing-embed` as the name of the Worker.

The first deployment fails, because there are no Spotify credentials yet. Clone the new repository and continue with steps 2 to 4 of the quick start to make it work.

## Deploy from GitHub Actions

Each time something is merged into `main`, it can be deployed automatically after all checks pass. This is off by default. If you started from the Cloudflare button, Cloudflare deploys for you and you don't need this.

First, run `npm run deploy` once on your machine to register your Spotify credentials with Cloudflare. GitHub Actions doesn't handle the Spotify credentials.

1. In Cloudflare, create an [API token](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/) that can only edit Workers.
2. In the settings of your GitHub repository, create an environment named `production`, and allow only the `main` branch to deploy to it.
3. Add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` to the secrets of that environment.
4. Under the Actions variables of the repository, create `DEPLOY_TO_CLOUDFLARE` with the value `true`.

This deploys the settings in `cloudflare.config.ts` on `main`. Settings that you changed only on your machine aren't applied. Only the time zone can be set without changing the file, by creating `TIME_ZONE` under the Actions variables.

## Settings

Write them in `env` in `cloudflare.config.ts`, and deploy with `npm run deploy` to apply them.

| Name | Value | Default |
|---|---|---|
| `CORS_ORIGIN` | Origin of the site where you add the card with a [script tag](embedding.md#site-script-tag). Separate several origins with commas (for example, `https://a.example,https://b.example`) | Empty (no site can read it) |
| `TIME_ZONE` | Time zone of the time on the image card (for example, `Asia/Tokyo`) | `UTC` |

You can also set `TIME_ZONE` as an environment variable when you deploy (for example, `TIME_ZONE=Asia/Tokyo npm run deploy`). The environment variable takes precedence over the value in the file. If you deploy without it the next time, the value in the file applies again.

## Update the README of your copy

The README of your fork or copy still shows the author's card at the top. Replace it with [your own card](embedding.md#github-readme), or remove it.

<!-- Translated from docs/ja/setup.md (sha256: 9e02aafc4207c152). Run `npm run docs:stamp` after updating. -->
