# Display rules

English | [日本語](ja/display-rules.md)

This document explains what the card shows, how it shows it, and why. Before you change the display, also check Spotify's [Design & Branding Guidelines](https://developer.spotify.com/documentation/design) and [Developer Policy](https://developer.spotify.com/policy).

## What the card shows

- It's only for Spotify. Features that combine it with tracks or lyrics from other music services aren't accepted.
- It doesn't use AI. Spotify's terms forbid passing track information to AI.
- It doesn't show podcasts or audiobooks. While one is playing, the card shows the last played track as "LAST PLAYED" with its time, so it can't be taken for what is playing now.
- Track information is only shown as a card with the Spotify logo and a link to the track, never as data such as JSON. Spotify's Developer Policy forbids offering track information or artwork as a service of its own (II.4) and making data transferable to other services (III.9).

## Colors and size

However you add the card, its colors follow the dark or light setting of the viewer's OS. An image can't know the theme of the page that it's on, so following the GitHub theme takes [different markup](embedding.md#github-readme). The image for READMEs also paints its own background. The background color of the page is unknown, and without one, the text could blend into it and become unreadable.

The image for READMEs always has the same size. If it shrank to fit its content, the layout of the README would move each time the track changes. A short title leaves empty space on the right. The size is also the same without a track and when the track couldn't be loaded. You can change the width with `CARD_WIDTH` ([Settings](setup.md#settings)).

The card on a site shrinks to fit its content, so that a short title doesn't leave empty space on the right. Whoever adds the iframe chooses its size, so the page doesn't move when the card shrinks.

When a card on a site is narrow, the artwork shrinks so that the text stays at least 120px wide. The whole artwork shrinks in proportion and is never cropped. If the text became narrower first, it would break in the middle of words and be hard to read.

When the iframe is less than 238px wide and the artwork and the text no longer fit side by side even with the smaller artwork, the artwork moves to the top, with the text below it. The artwork is not hidden, and the logo stays 80px wide. Below 118px, the logo no longer fits, so neither the track information nor the logo is shown, and the card shows "Too small to show the track" instead. This is the same as the smallest size of the image for READMEs.

The card also switches to this text when the iframe is not high enough for the whole card. With its bottom cut off, the card would lose the text of the link to Spotify, or the logo. The height that it needs depends on the length of the title and on the width, so the script inside the iframe measures the card.

The Spotify logo is never shown less than 70px wide, which is the minimum size in the Design & Branding Guidelines. In a narrow place, such as a column of a table or a phone, the image for READMEs shrinks together with its logo and text. So the card switches its layout to suit the size at which the image is really shown.

| Size shown (compared with the original size) | Layout |
|---|---|
| About 92% or more | The normal layout |
| About 68–91% | The logo and the text are larger, and the title and the artist take one line each. When the time doesn't fit, "LAST PLAYED" and the time shrink together, down to their size in the normal layout, and the time is left out only if it still doesn't fit. The bars are left out when they don't fit |
| Less than that | Neither the track, the logo, nor the artwork, only "Too small to show the track" |

The guidelines allow the artwork to be left out where space is limited, but the card has no layout that drops the artwork to make the logo larger. Without the artwork the card loses its appeal, so sizes small enough to drop it aren't supported. In a narrow column of a table or on a small screen, even the title can't be seen, and that is intended. At the smallest size the track is left out, because track information is never shown without the logo.

The artwork has a corner radius of 4px. The Design & Branding Guidelines ask for 4px on small and medium devices and 8px on large ones. An image in a README can't change its corners to suit the viewer's screen, and the artwork is only 112px wide, so every card uses 4px.

The title is never underlined. The border changes color while the pointer is over the card, and an outline appears around the card while it has keyboard focus.

## Playing indicator

While a track is playing, three bars next to "NOW PLAYING" move. The text alone conveys the meaning, but the bars stay because they let viewers tell at a glance whether the track is playing or was the last one played. For viewers whose OS is set to reduce motion, the bars are shown without moving.

## Explicit tracks

Tracks that Spotify marks as explicit get a badge right after the title: "19" in a red circle. The Design & Branding Guidelines require a badge next to the title of explicit tracks when they're shown to users in South Korea, and they show this mark (the age mark of South Korea) as the sample. Its shape and colors follow the samples of the guidelines for a white background and for a dark one. Anyone can see a card, and it can't be shown differently by the viewer's country, so the badge appears whatever the country.

Which tracks get it follows `explicit` in Spotify's response. The card never hides it or adds it by its own judgment. Without the value, there's no badge.

When the title wraps, the badge follows its last line. In every layout, the badge has the same size as next to the title of the normal layout. Screen readers hear "explicit" at the end of the description of the track.

## Link to Spotify

A card with a track is a link to Spotify as a whole. The card on a site goes to the page of the track, and the image in a README goes there through `/open`, which you add to it. The Design & Branding Guidelines ask that a link to Spotify uses OPEN SPOTIFY, PLAY ON SPOTIFY, or LISTEN ON SPOTIFY as its text. So the card has a divider at the bottom, and below it "LISTEN ON SPOTIFY" with an arrow, aligned right.

It's in the color of the artist, so that it stands out less than the track. In the image for READMEs, the smaller a layout is shown, the larger this text is. A card without a track doesn't have it, because it shows no data from Spotify. Screen readers skip this band, because the description of the link ("opens in Spotify") says the same thing.

The guidelines also ask that people can see the whole text of metadata that is truncated. The image for READMEs truncates the title and the artist with "…" when they don't fit. The way to see the whole text is the Spotify page of the track, which opens when you click the card. The card on a site never truncates them, and wraps them instead.

## Times

The time on the README card is in the time zone set by `TIME_ZONE` in `cloudflare.config.ts`, which is UTC by default. This is because an image can't know the viewer's local time.

The time on cards added to a site is in the time zone of the viewer's device. The Worker draws the card with the time in `TIME_ZONE`, and a script inside the iframe rewrites it in the viewer's time zone. Where JavaScript doesn't run, it stays in `TIME_ZONE`.

The time when a track was last played is cut down to the minute before it's used. The card only shows minutes, and a more exact time would only help someone guess the owner's daily routine. The `datetime` attribute in the HTML also has the time only to the minute.

Both cards add a name such as "UTC" or "GMT+9" to tell which time zone they use. These are the names that browsers and Cloudflare have for English. In English, abbreviations such as "JST" exist only for some regions. The cards use the available names as they are, so that nobody has to maintain a table of regions by hand.

Months are written as English abbreviations such as Sep. In a date like 9/10, whether the month or the day comes first depends on the country.

## How soon a new track appears

The Worker reuses Spotify's response for up to 30 seconds. Calling Spotify for every view would make it easy to exceed the number of calls that it allows. This is roughly how long it takes until a new track appears on the card.

| Where the card is | When it changes |
|---|---|
| GitHub README | When the page is reloaded. The card can show the track from up to about 30 seconds ago |
| Card on a site | Within about 1 minute while the page stays open (30 seconds of reuse and 30 seconds between updates). A longer `refresh` adds to the delay |

These are estimates from the settings in the code. They don't include the time that Spotify takes to report a change, or the time for the requests. If GitHub has stored the image, the card in a README is even later. The card is sent with headers that ask not to store it, but there's no guarantee that it isn't stored.

A card in a hidden tab isn't updated until the tab is visible again. When Cloudflare runs the Worker in several places, each place reuses its own response, so the card and the redirect of `/open` can differ for a short time.

The link in a README can't change with the track, so `/open` redirects to the track at the time of the click. In these cases, it opens a different page from the track on the card.

- If the track changes between the display of the card and the click, the page of the new track opens. This is more likely while an old image that GitHub has stored is shown
- If the track can't be loaded from Spotify, or if the rate limit of this Worker (per IP address) is exceeded and there's no response to reuse, the Spotify home page opens. Then the card from the same place doesn't show a track either. They differ only while an old image that GitHub has stored is shown

## Language

The fixed text on the card is in English and marked with `lang="en"`. Spotify's responses don't tell the language of track and artist names, so they have `lang=""`, which means unknown. The description for screen readers (`aria-label`) contains both and can't have a single language, so it's unknown too.

## Why "NOW PLAYING" is blue

Green is Spotify's brand color, and using it makes the card easier to mistake for a Spotify product. Section VI (Visual Differentiation) of the [Developer Policy](https://developer.spotify.com/policy) forbids color schemes that cause this confusion. This blue is clearly different from green and is readable on both light and dark backgrounds.

The official logo is white or black, as the guidelines require.

"Using our colors" in the Design & Branding Guidelines says not to introduce colors outside Spotify's brand palette. This project reads that section as describing how Spotify uses the colors of its own brand, not as limiting the colors of the screens of apps that connect to it. The guidelines don't draw this line.

## Background color

The background of the card is a near-black gray in dark and white in light. It doesn't take colors from the artwork.

"Playing views" in the Design & Branding Guidelines recommends (as a DO) a background in a color taken from the artwork for views of what's playing, or Spotify's #191414 if that isn't possible. This is a recommendation, not a requirement. A background in the color of the artwork would make the text easier or harder to read depending on the track. #191414 would bring the card closer to the colors of Spotify's products. The card also shows the official logo, so Visual Differentiation comes first, and it uses neither.

<!-- Translated from docs/ja/display-rules.md (sha256: 841da8e4931fbb06). Run `npm run docs:stamp` after updating. -->
