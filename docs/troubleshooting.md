# Troubleshooting

English | [日本語](ja/troubleshooting.md)

## The card says "Could not load the track"

Check the following.

| Where it appears | What to check |
|---|---|
| On every card | Whether your credentials have expired ([how to renew them](credentials.md#renew-every-6-months)), and whether you have exceeded the number of calls that Spotify allows. If the log shows a 403 error, whether the owner of the app has Spotify Premium, and whether the connected account is listed under User Management in the Dashboard |

## You exceeded the number of calls to Spotify

All apps of the same developer account share the number of calls that Spotify allows. This Worker reuses each result for 30 seconds. Once the limit is exceeded, it doesn't call Spotify until the time that Spotify specifies (`Retry-After`). Until then, the card says "Could not load the track" instead of showing the track. A card added to a site switches to this message at once when the time to wait is longer than the refresh interval, and after three failures in a row when it is shorter. Until then, it keeps the previous track.

The log says "Short-term rate limit exceeded" for the limit over a short time, and "Quota exceeded" for a limit such as a daily one (a quota). In both cases, once the specified time has passed, the Worker calls Spotify again the next time the card is shown. Spotify's [Quotas & Rate Limits](https://developer.spotify.com/personal/documentation/web-api/concepts/rate-limits-personal) asks you not to retry automatically after a quota is exceeded, and to wait until the specified time has passed. This Worker reads the time until then as the time to wait.

The Worker keeps the time to wait in its memory. When Cloudflare runs the Worker in several places, each place stops only after Spotify refuses it once. When the Worker is recreated, it also calls until it's refused again.

When a quota is exceeded, also check that no other app of the same developer account calls Spotify too often.

## If that doesn't help

Open an [issue](https://github.com/Sh1n1230/now-playing-embed/issues) in English or Japanese. Don't include credentials, or logs and screenshots with real track titles.

<!-- Translated from docs/ja/troubleshooting.md (sha256: 22c3d9cc2358332b). Run `npm run docs:stamp` after updating. -->
