# Changelog

English | [日本語](docs/ja/CHANGELOG.md)

Changes that matter to users, by version. [Versioning](docs/versioning.md) explains how versions are numbered.

## [Unreleased]

- Announced that this project goes into maintenance mode on 2027-01-07. It gets no new features, only bug and security fixes, dependency updates, changes needed to follow Spotify's terms or API, and corrections to the documents
- The repository no longer contains the Spotify logo. The first build downloads it from Spotify, and there are [steps](docs/setup.md#download-of-the-logo) for when that isn't possible. The card looks the same
- The README card is now always 460px wide and 174px high. Its width used to change with the length of the title, which moved the layout of the README. The size is also the same without a track and when the track couldn't be loaded. The new setting `CARD_WIDTH` changes the width, from 280 to 800px
- When the card for sites doesn't fit in the height of its iframe, it now says "Too small to show the track" instead of being cut off at the bottom. The height that it needs appears as an error in the browser console
- Removed the layout without the artwork that the README card used at about 46–67% of its original size. Below about 68%, the card now shows "Too small to show the track" instead of the track. Without the artwork the card loses its appeal, so smaller sizes aren't supported
- Fixed a bug where overlapping token refreshes could discard a valid refresh token and leave the card at "Could not load the track"
- Logs no longer contain artwork URLs or the body of Spotify's responses. The advice for fixing failed authentication now appears only in the log, not in the public response
- On cards for sites, the title is no longer underlined on hover or keyboard focus
- When the card is shown many times at once, the Worker now calls Spotify once instead of once per view. If Cloudflare runs the Worker in several places, each of them calls once
- In GitHub READMEs, the image card could stay several minutes old. `/badge.svg` now returns `private` and `max-age=0`
- When Spotify refuses a call with 403, the log now first tells you to check that the app owner has Premium and to check User Management in the Dashboard
- If the credentials aren't registered, the log no longer repeats the same error every time the card is shown
- Track and artist names are no longer marked as English for screen readers. Only the fixed text is
- When Spotify is slow, the README card is now returned after about 8 seconds at most. If that isn't enough time, it shows the track without artwork, or "Could not load the track"
- The corner radius of the artwork is now 4px instead of 8px, to follow Spotify's guidelines
- The artwork is now chosen from the images that Spotify returns, instead of by changing the URL
- On macOS and Windows, English titles with many wide letters, such as W and m, or digits could come too close to the right edge of the README card or run past it
- The README card now shows a long artist name on up to two lines when the title takes one. On sites, when long text makes the card taller, the artwork is now in the vertical middle instead of at the top
- The time zone of the time on the image card can now also be set without changing `cloudflare.config.ts`, with the environment variable `TIME_ZONE` when you deploy or the GitHub Actions variable of the same name. The default is still UTC
- The iframe example is now 200 high instead of 180. When both the title and the artist name were long, the bottom of the card was cut off and the frame scrolled. If you already added the iframe, change its `height` to 200
- On narrow cards for sites (less than about 280px), the artwork now shrinks so that the text no longer breaks into many short lines
- Expired track information and artwork no longer stay in memory until they're read. The next request to the same place deletes them
- **Breaking**: The minimum of `refresh` on `/embed` is now 30 seconds instead of 10. The Worker reuses each result for 30 seconds, so shorter intervals mostly brought the same one. Values below 30 count as 30, so you don't have to change your tags
- The time when a track was last played is now cut down to the minute before it's used. The card looks the same
- **Breaking**: Removed the script tag (`embed.js`), the JSON at `/api/now-playing`, and the `CORS_ORIGIN` setting, so that track information is only shown as a card with the Spotify logo and a link to the track (Spotify's Developer Policy). Add the card to sites with the iframe (`/embed`) instead. The attributes of `embed.js` are available as query parameters of the same names (`max_width` for `data-max-width`). There is nothing like `data-target`. The Worker now draws the card of `/embed`, and calls Spotify when the card is opened. The iframe doesn't grow to fit the card, so choose its `height` yourself. The track opens in a new tab. If you have built or deployed from your own computer, delete the `public/embed.js` that is left there
- Over the rate limit of this Worker (per IP address), `/open` now redirects to the track instead of the Spotify home page if the track was loaded within 30 seconds
- Tracks that Spotify marks as explicit now get a "19" badge next to the title (Spotify's Design & Branding Guidelines)
- Cards with a track now have a band at the bottom with the text LISTEN ON SPOTIFY, which shows that the card links to Spotify (Spotify's Design & Branding Guidelines). The image for READMEs and the card on a site are taller by that much
- The iframe example is now 240 high instead of 200, because the new band makes the card taller. If you already added the iframe, change its `height` to 240
- When the iframe of the card for sites is less than 238px wide, the artwork now moves to the top, with the text below it, so that the card no longer overflows and cuts off the logo. Below 118px, the track is not shown, and the card says "Too small to show the track"
- Over the rate limit of this Worker (per IP address), the card for sites (`/embed`) now shows the track instead of "Could not load the track" if the track was loaded within 30 seconds. A card already on the page is updated to it too, and then waits as long as it is asked to
- On cards for sites, when the Worker asks to wait longer than the update interval (for example, after Spotify's quota is exceeded), the card now says "Could not load the track" at once instead of keeping the previous track
- The README card no longer loses the time of the last played track when it shrinks in a narrow place. The text shrinks a little so that the time fits
- When the README card shrinks in a narrow place, the Spotify logo is no longer shown smaller than the 70px that the guidelines require. The card switches its layout to suit the size at which it's shown, and doesn't show the track when it's too small

## [0.1.0] - 2026-12-14

The first version.

- Cards for sites (`embed.js` and `/embed`). Where JavaScript doesn't run, `/embed` shows the card as an image
- Cards from `embed.js` open Spotify in the same tab, and cards from `/embed` open it in a new tab
- An image card for READMEs (`/badge.svg`), and a redirect to the Spotify page of the track (`/open`)
- The last played track and its time when nothing is playing. `TIME_ZONE` sets the time zone on the image card (UTC by default)
- Text in English on the card, in `npm run setup`, and in logs
- `npm run setup` to get credentials, and `npm run deploy`, which also registers them

<!-- Translated from docs/ja/CHANGELOG.md (sha256: 1f552d956a7227a7). Run `npm run docs:stamp` after updating. -->
