# :musical_note: now-playing-embed

English | [日本語](docs/ja/README.md)

Show a card with the track you are playing on Spotify. Put it on your site or in a GitHub README. When nothing is playing, the card shows the last track you played.

<p align="center">
  <a href="https://now-playing-embed.sh1n1230.workers.dev/open"><img src="https://now-playing-embed.sh1n1230.workers.dev/badge.svg" alt="Card with the track that the author is playing on Spotify"></a>
  <br><sub>The track the author is playing now, or the last one they played. This README shows it with this tool.</sub>
</p>

[![CI](https://github.com/Sh1n1230/now-playing-embed/actions/workflows/ci.yml/badge.svg)](https://github.com/Sh1n1230/now-playing-embed/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/github/license/Sh1n1230/now-playing-embed)](LICENSE)
[![justforfunnoreally.dev badge](https://img.shields.io/badge/justforfunnoreally-dev-9ff)](https://justforfunnoreally.dev)

[Releases](https://github.com/Sh1n1230/now-playing-embed/releases) · [Changelog](CHANGELOG.md)

## :sparkles: Features

- :arrows_counterclockwise: Cloudflare Workers draws the card each time it's displayed. You don't have to edit your site or README when the track changes.
- :pushpin: Add it to a GitHub README as an image, or to a site with a script tag or an iframe.
- :package: Track information is never saved to a database or a file, so you don't need any server besides the Worker.

<a id="quick-start"></a>

## :rocket: Quick start

You need Node.js (22.23, 24.22, or 26.12, or a later release of one of them), a Cloudflare account, and a Spotify Premium account.

Check these two points before you start.

- Deploying makes what you listen to public. For who can see what, see [Published information](#published-information).
- Spotify's authorization expires after 6 months, and you have to [renew it](docs/credentials.md#renew-every-6-months) each time.

1. [Fork](https://github.com/Sh1n1230/now-playing-embed/fork) this repository and clone your fork. Replace `your-name` with your GitHub username.

   ```sh
   git clone https://github.com/your-name/now-playing-embed.git
   cd now-playing-embed
   ```

2. Create an app in the [Spotify Dashboard](https://developer.spotify.com/dashboard) and register `http://127.0.0.1:8899/callback` as a Redirect URI.
3. Get your credentials. They're saved to `.dev.vars`, which Git ignores.

   ```sh
   npm install
   npm run setup
   ```

4. Deploy. This also registers the credentials in `.dev.vars` with Cloudflare.

   ```sh
   npm run deploy
   ```

The README of your fork still shows the author's card at the top. Replace it with your own, or remove it.

### Start from the Cloudflare button

Instead of step 1, you can also start from this button.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Sh1n1230/now-playing-embed)

It creates a copy of this repository in your GitHub account, and Cloudflare deploys it each time you push to `main`. Keep `now-playing-embed` as the name of the Worker.

The first deployment fails, because there are no Spotify credentials yet. Clone the new repository and continue with steps 2 to 4 to make it work.

### If your credentials leak

For the steps to take, see [Handling credentials](docs/credentials.md).

<a id="embedding"></a>

## :pushpin: Add the card

Replace `https://your-worker.example` with the URL of the Worker you deployed.

### GitHub README

```markdown
[![Now playing on Spotify](https://your-worker.example/badge.svg)](https://your-worker.example/open)
```

`/open` redirects to the Spotify page of the track on the card. If the track changes after the image was displayed, the redirect goes to the new track.

The colors follow the dark or light setting of the viewer's OS. To fix them, use `badge.svg?theme=dark` or `badge.svg?theme=light`.

The time of the last played track is in UTC. To change it, set `TIME_ZONE` in `cloudflare.config.ts` to the name of a time zone, such as `Asia/Tokyo`, and deploy.

### Site (script tag)

```html
<script src="https://your-worker.example/embed.js"></script>
```

First, set `CORS_ORIGIN` in `cloudflare.config.ts` to the origin of your site (for example, `https://yoursite.example`) and deploy. Otherwise, the card shows "Could not load the track" instead of the track.

| Attribute | Value | Default |
|---|---|---|
| `data-target` | CSS selector of the element to put the card in | Right after the script |
| `data-theme` | `auto` (follows the setting of the viewer's OS) / `dark` / `light` | `auto` |
| `data-max-width` | Maximum width of the card. 240 to 1920 (px) / `full` (as wide as the parent) | `460` |
| `data-transparent` | `true` for a transparent background | None |
| `data-refresh` | Seconds between updates. 10 to 3600 | `30` |

### Site (iframe)

```html
<iframe src="https://your-worker.example/embed" width="468" height="180" style="border:0" title="Now playing"></iframe>
```

You can set `theme`, `max_width`, `transparent`, and `refresh`, with the same values as in the preceding table. You don't need to set `CORS_ORIGIN`. Where JavaScript doesn't run, the iframe shows the same image as in a README. That image doesn't update by itself.

## :handshake: Your responsibilities

Each user creates their own Spotify app, agrees to the [Developer Terms](https://developer.spotify.com/terms) and the [Developer Policy](https://developer.spotify.com/policy), and runs this project at their own risk. Connect only your own account, and use it only for personal, non-commercial purposes. Don't connect and publish anyone else's account. Also check Spotify's [access tiers](https://developer.spotify.com/personal/documentation/web-api/concepts/access-tiers).

Turn on multi-factor authentication for your Spotify, Cloudflare, and GitHub accounts. Spotify's terms require it for developer accounts and management consoles.

<a id="published-information"></a>

## :eyes: Published information

Anyone who knows the URL of your Worker can see the track you are playing, or the last track you played and when you played it. This applies to the JSON at `/api/now-playing` as well as the card. `CORS_ORIGIN` only restricts reads from browsers on other sites. Before you publish the card, read [Privacy](docs/privacy.md).

## :question: Troubleshooting

When you see "Could not load the track" on a card, check the following.

| Where it appears | What to check |
|---|---|
| Only on cards added to a site with a script tag | Whether `CORS_ORIGIN` contains the origin of that site |
| On every card | Whether your credentials have expired ([how to renew them](docs/credentials.md#renew-every-6-months)), and whether you have exceeded the number of calls that Spotify allows |

All apps of the same developer account share the number of calls that Spotify allows. This Worker reuses each result for 30 seconds. Once the limit is exceeded, it doesn't call Spotify until the time that Spotify specifies.

For questions and problems you can't solve, open an [issue](https://github.com/Sh1n1230/now-playing-embed/issues). English and Japanese are both welcome. One person maintains this project, so there is no promised response time. Don't report vulnerabilities in a public issue. Follow the [security policy](SECURITY.md) instead.

## :books: Documentation

| Document | Contents |
|---|---|
| [Handling credentials](docs/credentials.md) | Where they're stored, what to do if they leak, and renewing them every 6 months |
| [Privacy](docs/privacy.md) | What is published and stored, and how to disconnect |
| [Display rules](docs/display-rules.md) | What the card shows, its colors, times, and language, and the reasons |
| [Versioning](docs/versioning.md) | What compatibility covers, how version numbers change, and how to release |
| [Changelog](CHANGELOG.md) | Changes in each version |

This project is in initial development (0.y.z), so URLs, attributes, the JSON format, and so on can change. Check the changelog before you upgrade.

## :computer: Development and contributing

[@Sh1n1230](https://github.com/Sh1n1230) made this project to put the card on their own site and README, and maintains it. It's public so that anyone who wants the same thing can use it. Gaining users or revenue isn't a goal.

Experimental proposals and detours are welcome too. To run it locally, use `npm run dev`. For how to submit changes, and for features that can't be accepted, see [CONTRIBUTING.md](CONTRIBUTING.md).

## :scroll: License

[MIT License](LICENSE)

The Spotify logo (in `src/render/spotifyLogo.ts` and on the card) is a trademark of Spotify AB and isn't covered by the MIT License. Neither are the track information and artwork that come from Spotify. When you use them, follow Spotify's [Design & Branding Guidelines](https://developer.spotify.com/documentation/design).

This project isn't affiliated with, endorsed by, or sponsored by Spotify.

<!-- Translated from docs/ja/README.md (sha256: fa4acc6d33e7320a). Run `npm run docs:stamp` after updating. -->
