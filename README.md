# :musical_note: now-playing-embed

English | [日本語](docs/ja/README.md)

Show a card with the track you are playing on Spotify. Put it on your site or in a GitHub README. When nothing is playing, the card shows the last track you played.

> [!NOTE]
> **This project goes into maintenance mode on 2027-01-07.** It gets no new features, only bug and security fixes, dependency updates, changes needed to follow Spotify's terms or API, and corrections to the documents. The author's card keeps running. If Spotify's terms change in a way that this project can't follow, it may be taken down.

<p align="center">
  <a href="https://now-playing-embed.sh1n1230.workers.dev/open"><picture><source media="(prefers-color-scheme: dark)" srcset="https://now-playing-embed.sh1n1230.workers.dev/badge.svg?theme=dark"><img src="https://now-playing-embed.sh1n1230.workers.dev/badge.svg?theme=light" alt="Card with the track that the author is playing on Spotify"></picture></a>
  <br><sub>The track the author is playing now, or the last one they played. This README shows it with this tool.</sub>
</p>

[![CI](https://github.com/Sh1n1230/now-playing-embed/actions/workflows/ci.yml/badge.svg)](https://github.com/Sh1n1230/now-playing-embed/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/github/license/Sh1n1230/now-playing-embed)](LICENSE)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/Sh1n1230/now-playing-embed/badge)](https://scorecard.dev/viewer/?uri=github.com/Sh1n1230/now-playing-embed)
[![justforfunnoreally.dev badge](https://img.shields.io/badge/justforfunnoreally-dev-9ff)](https://justforfunnoreally.dev)

[Releases](https://github.com/Sh1n1230/now-playing-embed/releases) · [Changelog](CHANGELOG.md)

## :sparkles: Features

- :arrows_counterclockwise: Cloudflare Workers draws the card each time it's displayed. You don't have to edit your site or README when the track changes.
- :pushpin: Add it to a GitHub README as an image, or to a site with an iframe.
- :package: Track information is never saved to a database or a file, so you don't need any server besides the Worker.

## :balance_scale: Respecting Spotify's terms

This project aims to follow Spotify's [terms](https://developer.spotify.com/terms) and [design guidelines](https://developer.spotify.com/documentation/design). It isn't approved by or affiliated with Spotify.

- **Logo**: Cards with a track carry the Spotify logo in its full form with the name, not only the icon.
- **Artwork**: Apart from rounded corners, the artwork isn't altered. It's never blurred or covered with text.
- **Colors and name**: To avoid being mistaken for a Spotify product, the card [doesn't use green](docs/display-rules.md#why-now-playing-is-blue), and the name of the project doesn't contain Spotify.
- **Data**: Track information is kept only in memory, to reuse it for up to 30 seconds, and artwork for up to 10 minutes. [After that, it's never used, and the next request to the same place deletes it](docs/privacy.md#information-about-the-operator). The playback history is never collected, and nothing is passed to AI. Track information is only shown as a card with the logo and a link, never as data.

For the reasons, see [Display rules](docs/display-rules.md) and [Privacy](docs/privacy.md).

<a id="quick-start"></a>

## :rocket: Quick start

You need Node.js (22.23, 24.22, or 26.12, or a later release of one of them), a Cloudflare account, and a Spotify Premium account. Check these points before you start.

- **What you listen to becomes public.** Anyone who knows the URL of your Worker can see the track you are playing, or the last track you played and when you played it. For details, see [Privacy](docs/privacy.md).
- **You run it at your own risk.** Create your own Spotify app, and agree to the [Developer Terms](https://developer.spotify.com/terms) and the [Developer Policy](https://developer.spotify.com/policy). Connect only your own account, and use it only for personal, non-commercial purposes (see Spotify's [access tiers](https://developer.spotify.com/personal/documentation/web-api/concepts/access-tiers)).
- **You need multi-factor authentication.** Spotify's terms require it, so turn it on for your Spotify, Cloudflare, and GitHub accounts.
- **You have to renew it every 6 months.** This is because Spotify's authorization expires. Also check the [steps to renew it](docs/credentials.md#renew-every-6-months).

1. [Fork](https://github.com/Sh1n1230/now-playing-embed/fork) this repository and clone your fork. Replace `your-name` with your GitHub username.

   ```sh
   git clone https://github.com/your-name/now-playing-embed.git
   cd now-playing-embed
   ```

2. Create an app in the [Spotify Dashboard](https://developer.spotify.com/dashboard) and register `http://127.0.0.1:8899/callback` as a Redirect URI.
3. Get your credentials and deploy. The credentials are saved to `.dev.vars`, which Git ignores.

   ```sh
   npm install
   npm run setup
   npm run deploy
   ```

4. Add the card. Replace `https://your-worker.example` with the URL of the Worker you deployed.

   In a GitHub README, paste this Markdown.

   ```markdown
   [![Now playing on Spotify](https://your-worker.example/badge.svg)](https://your-worker.example/open)
   ```

   On a site, paste this iframe.

   ```html
   <iframe src="https://your-worker.example/embed" width="468" height="240" style="border:0" title="Now playing" loading="lazy" referrerpolicy="no-referrer"></iframe>
   ```

For details, such as how to change the colors and size, see [Add the card](docs/embedding.md).

Instead of step 1, you can also start from this button. The first deployment fails, because there are no credentials yet. Read the [steps that follow](docs/setup.md#start-from-the-cloudflare-button) first.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Sh1n1230/now-playing-embed)

## :question: Getting help

See [Troubleshooting](docs/troubleshooting.md) first. For other problems and questions, open an [issue](https://github.com/Sh1n1230/now-playing-embed/issues). English and Japanese are both welcome. One person maintains this project, so there is no promised response time. Don't report vulnerabilities in a public issue. Follow the [security policy](SECURITY.md) instead.

## :books: Documentation

| Document | Contents |
|---|---|
| [Add the card](docs/embedding.md) | Using a README or an iframe, and what you can change |
| [Setup details](docs/setup.md) | Starting from the Cloudflare button, and the settings |
| [Troubleshooting](docs/troubleshooting.md) | What to check when the card doesn't load |
| [Handling credentials](docs/credentials.md) | Where they're stored, what to do if they leak, and renewing them every 6 months |
| [Privacy](docs/privacy.md) | What is published and stored, and how to disconnect |
| [Display rules](docs/display-rules.md) | What the card shows, its colors, times, and language, and the reasons |
| [Versioning](docs/versioning.md) | What compatibility covers, how version numbers change, and how to release |

This project is in initial development (0.y.z), so check the [changelog](CHANGELOG.md) before you upgrade.

## :computer: Development and contributing

[@Sh1n1230](https://github.com/Sh1n1230) made this project to put the card on their own site and README, and maintains it. Gaining users or revenue isn't a goal. Experimental proposals and detours are welcome too. For how to start, and for features that can't be accepted, see [CONTRIBUTING.md](CONTRIBUTING.md).

## :scroll: License

[MIT License](LICENSE)

The Spotify logo on the card is a trademark of Spotify AB and isn't covered by the MIT License. This repository doesn't contain it, and [the build downloads it](docs/setup.md#download-of-the-logo). The track information and artwork that come from Spotify aren't covered by the license either. When you use them, follow Spotify's [Design & Branding Guidelines](https://developer.spotify.com/documentation/design).

This project isn't affiliated with, endorsed by, or sponsored by Spotify.

<!-- Translated from docs/ja/README.md (sha256: 8efa309aa19f8be0). Run `npm run docs:stamp` after updating. -->
