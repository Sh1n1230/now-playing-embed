# Troubleshooting

English | [日本語](ja/troubleshooting.md)

## The card says "Could not load the track"

Check the following.

| Where it appears | What to check |
|---|---|
| Only on cards added to a site with a script tag | Whether `CORS_ORIGIN` contains the origin of that site |
| On every card | Whether your credentials have expired ([how to renew them](credentials.md#renew-every-6-months)), and whether you have exceeded the number of calls that Spotify allows |

All apps of the same developer account share the number of calls that Spotify allows. This Worker reuses each result for 30 seconds. Once the limit is exceeded, it doesn't call Spotify until the time that Spotify specifies.

## If that doesn't help

Open an [issue](https://github.com/Sh1n1230/now-playing-embed/issues) in English or Japanese. Don't include credentials, or logs and screenshots with real track titles.

<!-- Translated from docs/ja/troubleshooting.md (sha256: bd4628e4c1bdfd27). Run `npm run docs:stamp` after updating. -->
