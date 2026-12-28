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

This deploys the settings in `cloudflare.config.ts` on `main`. Settings that you changed only on your machine aren't applied. However, you can set `TIME_ZONE` and `CARD_WIDTH` without changing the file, by creating variables of the same names under the Actions variables.

## Settings

Write them in `env` in `cloudflare.config.ts`, and deploy with `npm run deploy` to apply them.

| Name | Value | Default |
|---|---|---|
| `TIME_ZONE` | Time zone of the time on the image card (for example, `Asia/Tokyo`) | `UTC` |
| `CARD_WIDTH` | Width of the image card. A whole number from 280 to 800 (px) | `460` |

You can also set both as environment variables when you deploy (for example, `TIME_ZONE=Asia/Tokyo npm run deploy`). The environment variable takes precedence over the value in the file. If you deploy without it the next time, the value in the file applies again. If a value can't be used, the default applies and the log says so.

## Download of the logo

This repository doesn't contain the Spotify logo. The terms allow you to use it, but they don't allow passing that permission on to people who copy the repository. The first `npm run dev`, `npm run build`, or `npm run deploy` downloads the logo that Spotify offers on the page of its [Design & Branding Guidelines](https://developer.spotify.com/documentation/design), and saves it as `.spotify-logo.svg`. After that, this file is used. Don't add it to Git.

If the logo can't be downloaded, or if its shape has changed, the command stops with an error. The card that you already published keeps working. To provide the logo yourself, get the zip file from "Download Full Logo" on the same page, and put the `Full_Logo_White_RGB.svg` in it at the root of the repository, with the name `.spotify-logo.svg`.

## Update the README of your copy

The README of your fork or copy still shows the author's card at the top. Replace it with [your own card](embedding.md#github-readme), or remove it.

<!-- Translated from docs/ja/setup.md (sha256: 2b886b7bde6eb9c1). Run `npm run docs:stamp` after updating. -->
