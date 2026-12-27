# Add the card

English | [日本語](ja/embedding.md)

This document explains the three ways to add the card, and what you can change in each. Replace `https://your-worker.example` with the URL of the Worker you deployed.

## GitHub README

```markdown
[![Now playing on Spotify](https://your-worker.example/badge.svg)](https://your-worker.example/open)
```

`/open` redirects to the Spotify page of the track on the card. If the track changes after the image was displayed, the redirect goes to the new track.

Always add the image with the link to `/open`. Track information from Spotify has to link back to Spotify (Design & Branding Guidelines). The image alone makes a card without a link.

The colors follow the dark or light setting of the viewer's OS. To fix them, use `badge.svg?theme=dark` or `badge.svg?theme=light`.

People whose GitHub theme differs from the setting of their OS see a card in the opposite colors of the page. To follow the GitHub theme, add this HTML instead.

```html
<a href="https://your-worker.example/open">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://your-worker.example/badge.svg?theme=dark">
    <img alt="Now playing on Spotify" src="https://your-worker.example/badge.svg?theme=light">
  </picture>
</a>
```

When the image is shown at less than about 68% of its original size (in either width or height), it shows only "Too small to show the track" and neither the track nor the artwork. A narrow column of a table or a phone can shrink it that much. Smaller sizes aren't supported ([Display rules](display-rules.md)).

The image is always 460px wide and 174px high, whatever the track is, and also when there is no track or it couldn't be loaded. You can change the width with `CARD_WIDTH` ([Settings](setup.md#settings)). In a narrower card, long titles are truncated sooner.

The time of the last played track is in UTC. To change it, set `TIME_ZONE` in `cloudflare.config.ts` to the name of a time zone, such as `Asia/Tokyo`, and deploy. To set it without changing the file, see [Settings](setup.md#settings).

## Site (iframe)

```html
<iframe src="https://your-worker.example/embed" width="468" height="240" style="border:0" title="Now playing" loading="lazy" referrerpolicy="no-referrer"></iframe>
```

You can change the following with the query (for example, `https://your-worker.example/embed?theme=dark&max_width=400`).

| Query | Value | Default |
|---|---|---|
| `theme` | `auto` (follows the setting of the viewer's OS) / `dark` / `light` | `auto` |
| `max_width` | Maximum width of the card. 240 to 1920 (px) / `full` (as wide as the iframe) | `460` |
| `transparent` | `true` for a transparent background | None |
| `refresh` | Seconds between updates. 30 to 3600. Values below 30 count as 30, because the Worker reuses each result for 30 seconds | `30` |

The Worker draws the card, and a script inside the iframe updates it. Where JavaScript doesn't run, the card stays as it was when the page opened.

When the whole card doesn't fit in the iframe, the track is not shown, and the iframe says "Too small to show the track" ([display rules](display-rules.md#colors-and-size)). The height that the card needs appears as an error in the browser console. Longer titles make the card taller, so make the iframe at least as large as in the example (468 wide and 240 high). Below a width of 238px, the artwork moves to the top, with the text below it, which makes the card even taller. Below 118px, the track is not shown at any height. Where JavaScript doesn't run, the track is not shown if the iframe is less than 238px wide or 240px high.

The script tag (`embed.js`) of earlier versions has been removed, so that track information is never passed on as data without the logo and a link to the track ([Changelog](../CHANGELOG.md)).

<!-- Translated from docs/ja/embedding.md (sha256: be3379e34337760d). Run `npm run docs:stamp` after updating. -->
