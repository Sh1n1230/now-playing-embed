# Privacy

English | [日本語](ja/privacy.md)

now-playing-embed exists to publish the tracks that the person who deployed it (the operator) listens to on Spotify. This document describes what happens when this repository is deployed without changes. If you deploy it, adapt this document to your own site, add your contact information, and publish it.

## Information about the operator

**Received from Spotify**: the track being played and recently played tracks (`user-read-currently-playing` and `user-read-recently-played`). Passwords and email addresses aren't received.

Recently played tracks are received to show the last played track when nothing is playing. Showing a track even when nothing is playing is part of the purpose of this tool. The tracks are the operator's own, and the operator chooses to publish them. The playback history isn't saved or aggregated, and only the latest track that the card can show and its time are used. Up to 10 entries of the history are received, newest first. With only one, the card would have no track to show when the latest entry is a local music file (a track that isn't on Spotify).

**Published**: the title, artist, artwork, and Spotify link of the track being played or the last played track, and the time the last track was played, to the minute. Anyone who knows the URL of the Worker can see them on the card. Track information is only shown as a card with the Spotify logo and a link to the track, never as data such as JSON.

**Stored** are the following two things.

- Track information and artwork images are kept in the memory of the Worker, which reuses track information for up to 30 seconds and artwork for up to 10 minutes. After that, they're never used, and the next request to the Worker in the same place deletes them. When Cloudflare runs the Worker in several places, each place has its own memory, so while no request arrives there, they can remain until Cloudflare discards that memory. They aren't saved to a database or a file, and they aren't written to logs.
- The Spotify credentials are stored in the secrets of the operator's Cloudflare account and in `.dev.vars` on the operator's machine.

GitHub might temporarily store the cards added to a GitHub README as images.

## Information about viewers

- The card doesn't use cookies or analytics tools.
- To limit the number of requests, the IP address of the client is passed to a Cloudflare feature. This project doesn't store IP addresses.
- Cloudflare keeps records of requests to the Worker (Workers Logs). To stop this, set `enabled` under `observability` to `false` in `cloudflare.config.ts`.
- Cards added to a site (`/embed`) load the artwork from Spotify's CDN. This reveals the viewer's IP address to Spotify, but not which site the card is on.

## Before you publish

- The times when you listen can reveal your daily routine or whether you are at home.
- What viewers have saved can't be deleted, even after you stop publishing.
- If you need to be certain that something stays hidden, stop the Worker. There is no guarantee that tracks played in a Spotify private session stay off the card.

## Disconnect

1. On [Spotify's page for managing apps](https://www.spotify.com/account/apps/), remove the access of the app you created.
2. Delete the Worker with `npx cf workers delete now-playing-embed`.
3. Delete `.dev.vars` on your machine.
4. Delete the app you created in the Spotify Dashboard.
5. Remove the card from your README. If an old image remains on GitHub, remove it by following [GitHub's instructions](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/about-anonymized-urls).

When you stop using the card, delete all of these immediately. Spotify's terms require this.

<!-- Translated from docs/ja/privacy.md (sha256: 5b1b295ebe0dde57). Run `npm run docs:stamp` after updating. -->
