# Add the card

English | [日本語](ja/embedding.md)

This document explains the three ways to add the card, and what you can change in each. Replace `https://your-worker.example` with the URL of the Worker you deployed.

## GitHub README

```markdown
[![Now playing on Spotify](https://your-worker.example/badge.svg)](https://your-worker.example/open)
```

`/open` redirects to the Spotify page of the track on the card. If the track changes after the image was displayed, the redirect goes to the new track.

The colors follow the dark or light setting of the viewer's OS. To fix them, use `badge.svg?theme=dark` or `badge.svg?theme=light`.

The time of the last played track is in UTC. To change it, set `TIME_ZONE` in `cloudflare.config.ts` to the name of a time zone, such as `Asia/Tokyo`, and deploy.

## Site (script tag)

```html
<script src="https://your-worker.example/embed.js"></script>
```

First, set `CORS_ORIGIN` in `cloudflare.config.ts` to the origin of your site (for example, `https://yoursite.example`) and deploy. Otherwise, the card shows "Could not load the track" instead of the track.

You can add `async` or `defer` to the tag. `type="module"` isn't supported.

| Attribute | Value | Default |
|---|---|---|
| `data-target` | CSS selector of the element to put the card in | Right after the script |
| `data-theme` | `auto` (follows the setting of the viewer's OS) / `dark` / `light` | `auto` |
| `data-max-width` | Maximum width of the card. 240 to 1920 (px) / `full` (as wide as the parent) | `460` |
| `data-transparent` | `true` for a transparent background | None |
| `data-refresh` | Seconds between updates. 30 to 3600. It can't be shorter, because the Worker reuses each result for 30 seconds | `30` |

## Site (iframe)

```html
<iframe src="https://your-worker.example/embed" width="468" height="180" style="border:0" title="Now playing" loading="lazy" referrerpolicy="no-referrer"></iframe>
```

You can set `theme`, `max_width`, `transparent`, and `refresh`, with the same values as in the preceding table. You don't need to set `CORS_ORIGIN`. Where JavaScript doesn't run, the iframe shows the same image as in a README. That image doesn't update by itself.

<<<<<<< HEAD
<!-- Translated from docs/ja/embedding.md (sha256: cfc69723c73ce6be). Run `npm run docs:stamp` after updating. -->
=======
<!-- Translated from docs/ja/embedding.md (sha256: f89a0af13bca79c7). Run `npm run docs:stamp` after updating. -->
>>>>>>> origin/main

<!-- Translated from docs/ja/embedding.md (sha256: 97d6d6fa344d73c7). Run `npm run docs:stamp` after updating. -->
