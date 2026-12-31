# Contributing

English | [日本語](docs/ja/CONTRIBUTING.md)

## Developing with AI, and who is responsible

You can use AI tools for issues, pull requests, and reviews if they meet the conditions in [What you can give to an AI](#what-you-can-give-to-an-ai). You don't have to.

However, you are responsible for what you submit under your name, not the AI. This is the same when the AI wrote most of it, and when the author submits it. This idea follows [No Meat Proxy](https://nomeatproxy.com/), which asks people not to become someone who only relays text between people and an AI.

### Before you submit

- Read the whole change, until you can explain in your own words what it does and why it's written that way. If there are parts you can't explain, say in the pull request which ones you don't understand.
- Run the [checks](#run-the-checks-locally) yourself and look at the results, even if the AI says that it checked something.
- Open the original document to verify any specification or terms that the AI mentions. A link to the document in the pull request lets reviewers verify it too.
- Don't paste long text from an AI as it is. Keep only what the reader needs.

### When you communicate

Answer questions and review comments with what you understood yourself. "Because the AI wrote it" doesn't explain a reason. It's fine to answer that you don't know. It's also fine to use AI for translation or for drafting text.

### What you can give to an AI

Section IV.4 of the [Spotify Developer Terms](https://developer.spotify.com/terms) sets conditions for AI tools that are used in development. Changing this repository is part of developing an app that uses Spotify's API, so contributors are asked to meet the same conditions, which lets the maintainer follow the terms.

Of Spotify's material, you can give AI tools only the documentation for developers, the samples, and the API specification, and only to develop this repository. You can't give them anything else from Spotify for any purpose. That includes track and artist names, artwork, API responses, your own listening history, and the card at the top of the README (real data of the author).

Use only tools that meet all three of these conditions for what you send:

- It isn't retained or used after the processing session ends
- It isn't used to train or improve models
- It isn't disclosed to any other third party

Turning off training may not be enough for the first condition, because many plans keep conversations until you delete them. This repository contains explanations based on Spotify's documentation, so these conditions are treated as applying even when an AI tool only reads the repository.

From 2027-01-07, the maintainer uses only AI models that run locally and send nothing outside to develop this repository. With a local model, nothing is sent to a provider, so the three conditions above can be read as not applying. This is an interpretation of the terms, and Spotify hasn't confirmed it. It will be reviewed if an official explanation appears. What you can give to an AI is the same with a local model.

If Spotify asks, there's a duty to disclose which tools were used, for what, and material that shows that the conditions were met. Write the names of the tools, your plans (or agreements), and what you used them for in the pull request, so that this can be answered later.

## What you can change

On 2027-01-07 this project goes into [maintenance mode](README.md). From then on, only these changes are accepted.

- Bug fixes and security fixes
- Dependency updates
- Changes needed for Spotify's terms or API
- Corrections to the documents

Proposals for new features aren't accepted. If you need one, feel free to build it in a fork. Replies may take a while.

Until then, you can also experiment with the appearance, the ways to add the card, the setup, the tests, and the documents, and propose changes. You can write issues and pull requests in English or Japanese.

The following can't be accepted at any time, because Spotify's terms restrict them.

- Features that pass track information to an LLM or other AI
- Storing or aggregating the playback history
- Controlling playback
- Combining the card with tracks or lyrics from other music services

Before you change the display of the card, check the [display rules](docs/display-rules.md) and Spotify's [Design & Branding Guidelines](https://developer.spotify.com/documentation/design). Always include the logo, and don't crop, cover, or blur the artwork.

## What you must not post

Don't include the following in issues, pull requests, tests, or screenshots.

- The contents of `.dev.vars` (Client Secret and refresh token)
- Real data from Spotify (API responses, cards with real tracks, and logs that contain track titles)

For examples, use fictional tracks like the ones in `src/spec/support.ts`. You can't give the same data to AI tools either ([What you can give to an AI](#what-you-can-give-to-an-ai)).

## Run the checks locally

You can run the same checks as CI (`.github/workflows/ci.yml`) on your machine. They don't need credentials.

You need these two things.

- Node.js. Any version in the `engines` field of `package.json` works. The version in `.nvmrc` is the one that CI uses to check the bundle and to deploy
- Python 3.9 or later. Only `npm run lint:ja` uses it

```sh
npm ci --ignore-scripts
npm run typecheck
npm run lint
npm run format:check
npm run test:coverage
npm run build
npx cf deploy --prebuilt --dry-run
npx playwright install --only-shell chromium
npm run test:e2e
npm run lint:ja
npm run lint:en
```

`build` and `cf deploy` build the same bundle that gets deployed and check it without uploading. `build` also [downloads the Spotify logo](docs/setup.md#download-of-the-logo). The last two check the documents. See [Documents and languages](#documents-and-languages).

The code is formatted with [Prettier](https://prettier.io/). If `format:check` fails, run `npm run format` to fix it. Documents and HTML aren't included (`.prettierignore` explains why).

### Tests in a browser

`npm run test:e2e` runs the built Worker on your machine and opens the card in Chromium (`e2e/`). Spotify's responses are replaced with a fictional track and the logo with a fictional shape, and `.dev.vars` isn't read. Don't deploy the build made for this (`npm run build -- --mode e2e`). The first time, install Chromium with `npx playwright install --only-shell chromium`. CI also runs the test that measures the logo in Firefox and WebKit.

Write tests for detailed behavior in `src/spec/`. Add to `e2e/` only what needs a real browser to check, such as CSP and iframes.

### Headers of static files

`public/_headers` has no effect in `npm run dev`. The CSP of the demo page (`/`) and the `Cache-Control` of `embed-refresh.js` are missing there, so if you change them, deploy first and then check them.

```sh
curl -I https://your-worker.example/
curl -I https://your-worker.example/embed-refresh.js
```

| Path | Headers to check |
|---|---|
| `/` | `Content-Security-Policy`, `X-Frame-Options`, and `X-Content-Type-Options` |
| `/embed-refresh.js` | `Cache-Control` |

The values must be the same as in `public/_headers`. If you change the CSP, also open the demo page in a browser and check that the console shows no CSP errors. Paths that go through the Worker, such as `/embed`, have their headers in `npm run dev` too.

### Parts of the card

The image for READMEs (`src/render/card.ts`) and the card for sites (`src/render/htmlCard.ts`) differ only in how they're drawn. They use the same parts in `src/render/` for the text, time, colors, sizes, and playing indicator, so change those parts rather than one of the cards. `src/spec/browser.test.ts` checks that both have the same text and time.

`npm run dev`, `npm run build`, and `npm run deploy` make `public/embed-refresh.js`, the script that updates the card for sites, from `src/embed/`. Git ignores it. Don't edit it by hand.

### Coverage

CI fails if coverage drops below the `thresholds` in `vitest.config.ts`. They exist to stop changes that add large untested paths, and are set about 4 points below the measured values. If you change them, write the measured values and the reason in the pull request.

[GitHub's code coverage feature](https://docs.github.com/en/code-security/how-tos/maintain-quality-code/set-up-code-coverage), which shows differences in pull requests, requires Code Quality to be enabled. As of 2026-12-14, it can't be enabled for this repository. Once it's available, use `actions/upload-code-coverage` to send the `coverage/cobertura-coverage.xml` that is kept in the artifacts.

## Documents and languages

Code, comments, test names, and the text of the card and the logs are in English. Documents exist in both Japanese and English.

The Japanese documents (`docs/ja/`) are the originals, and the English ones (in the root of the repository and in `docs/`) are their translations. The English version has the same name. It's in the root for names in capitals, such as `docs/ja/README.md`, and in `docs/` for the others. If they disagree, the Japanese version is correct. The maintainer's native language is Japanese, which allows precise wording for fine distinctions in terms and privacy. The templates for issues and pull requests have both languages in one file.

### Change a document

1. Edit the Japanese document (`docs/ja/`).
2. Make the same change in the English document of the same name.
3. Run `npm run docs:stamp`.

`docs:stamp` records at the end of the English document which content of the Japanese one it was translated from. If only the Japanese changes, the record no longer matches and `npm test` fails. The test also compares the headings, lists, tables, code, and links of both languages, but it can't tell whether the translation means the same. Compare both texts before you record them.

If you can't write Japanese, edit only the English document and say so in the pull request. The maintainer then updates the Japanese. It's fine if `npm test` fails until then.

### Check the writing

| Command | Checks | Uses |
|---|---|---|
| `npm run lint:ja` | Japanese documents | [yomiyasu](https://github.com/nanaism/yomiyasu) (requires Python 3.9 or later) |
| `npm run lint:en` | English documents | [Vale](https://vale.sh/) with rules based on the [Google developer documentation style guide](https://developers.google.com/style) |

Japanese text follows these [norms for technical writing in Japanese](https://gist.github.com/k16shikano/fd287c3133457c4fd8f5601d34aa817d). Among other things, they ask for one topic per paragraph, no assertions about what hasn't been verified, and no empty phrases or metaphors. The checks can't find most of these problems, so reread the text yourself.

For both commands, CI fails only on errors. Follow the other findings only when they make the text easier to read. Don't make sentences about privacy or Spotify's terms less specific to satisfy a finding.

If a correct word is reported, add it to `.yomiyasu-words/allow.txt` for Japanese or to `.vale/styles/config/vocabularies/NowPlayingEmbed/accept.txt` for English. To exempt a single place in English, surround it with the name of the rule, as in `<!-- vale Google.Passive = NO -->` and `<!-- vale Google.Passive = YES -->`.

`.github/workflows/links.yml` looks for broken links once a week, and checks that the logo can still be downloaded. GitHub automatically turns off scheduled runs in public repositories that had no activity for 60 days. After a long break, open Check links under Actions, and turn it on again if it's off.

yomiyasu is in `.claude/skills/yomiyasu`, and Claude Code can also use it as a skill for revising text. Don't edit its contents. To update it, reinstall it with `gh skill install nanaism/yomiyasu yomiyasu --agent claude-code --scope project --force --pin <version>`.

## Workflow

The work follows [GitHub flow](https://docs.github.com/en/get-started/using-github/github-flow).

1. Create a branch in your fork (the maintainer uses this repository) with a short, descriptive name (for example, `fix/retry-after`). Use separate branches for unrelated changes.
2. Make your changes. Put only one complete change in each commit.
3. Make the [checks](#run-the-checks-locally) pass.
4. Create a pull request that describes the change and the problem it solves. Link any related issues. To get feedback early, create it as a draft.
5. Answer the review comments, and push your fixes to the same branch.
6. Once the checks pass and the comments are resolved, the maintainer merges it.

### Pull requests

Changes go into `main` only through pull requests, which are [squash merged](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/configuring-commit-squashing-for-pull-requests). A [ruleset](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets) enforces this, for the author too. The title becomes the commit message on `main`, so write it in the form of [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) (for example, `fix: do not call Spotify during a 429`).

Write titles and commit messages in English if you can. Nothing checks this, so Japanese is fine if English is difficult. The description can be in either language.

If you change the names of CI jobs or the Node.js versions, also check the required checks in the ruleset of `main`. If the names don't match, pull requests can't be merged.

Write changes that matter to users under `[Unreleased]` in `docs/ja/CHANGELOG.md` and `CHANGELOG.md`. If you break the compatibility of the [public API](docs/versioning.md#public-api), add `!` to the type in the title, as in `feat!:`, and explain what users have to change.

## Review comments

Start each comment with a label from [Conventional Comments](https://conventionalcomments.org/), so that its weight is clear.

| Label | When to use it |
|---|---|
| `praise:` | To point out something good |
| `issue:` | A problem to fix. Also propose a fix (`suggestion:`) |
| `suggestion:` | A proposed improvement. Also give the reason |
| `todo:` | A small but necessary change |
| `question:` | You aren't sure whether it's a problem and want to check |
| `nitpick:` | A matter of taste. Doesn't have to be fixed |
| `note:` | For information only. No action needed |

Mark what must be fixed before merging as `issue (blocking):`, and what can wait as `suggestion (non-blocking):`.

In a review, write at least one `praise:` for something you find good. If you don't find anything, you don't have to force one. Add a proposed fix as a `suggestion:` to each `issue:`.

## Dependency updates

When a pull request adds or updates dependencies, `.github/workflows/dependency-review.yml` looks for known vulnerabilities. It fails if the change brings in one of moderate severity or higher. Development dependencies are checked too.

Once a week, Dependabot proposes minor and patch updates from npm and updates of GitHub Actions. Only versions released at least 7 days ago are included. Security fixes are proposed regardless of this wait and of the exclusion of major updates. Dependabot doesn't cover yomiyasu, the Vale rules (`.vale.ini`), or actionlint, so update them by hand.

Major updates from npm aren't proposed, because breaking changes have to be checked one by one. Once a quarter (January, April, July, and October), list them with `npm outdated` and update them by hand. Review `compatibilityDate` in `cloudflare.config.ts` and the Node.js version in `.nvmrc` at the same time.

## References

This guide and the design decisions are based on the following documents. Not everything in them is adopted. If Spotify's terms and another document disagree, the terms apply.

| Document | What is based on it |
|---|---|
| [No Meat Proxy](https://nomeatproxy.com/) | Responsibility when using AI |
| [GitHub flow](https://docs.github.com/en/get-started/using-github/github-flow) | Working with branches and pull requests |
| [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) | Titles of pull requests |
| [Conventional Comments](https://conventionalcomments.org/) | Review comments |
| [Semantic Versioning](https://semver.org/) | [Versioning](docs/versioning.md) |
| [Spotify Developer Terms](https://developer.spotify.com/terms), [Developer Policy](https://developer.spotify.com/policy) | Features that can't be accepted, and handling data |
| [Spotify's Design & Branding Guidelines](https://developer.spotify.com/documentation/design) | [Display rules](docs/display-rules.md) |
| [Build with Agents](https://developer.spotify.com/personal/documentation/web-api/tutorials/building-with-ai) | Material to give to an AI, and what to review |
| [Norms for technical writing in Japanese](https://gist.github.com/k16shikano/fd287c3133457c4fd8f5601d34aa817d) | Japanese text |
| [Google developer documentation style guide](https://developers.google.com/style) | English text |
| [GitHub's page about READMEs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes) | What the README contains |
| [Brutalist Web Design](https://brutalist-web.design/), [Motherfucking Website](https://motherfuckingwebsite.com/) | Light pages, readability, how links look, and a working back button |
| [Just for Fun. No, Really.](https://justforfunnoreally.dev/) | Not aiming for users or revenue |

<!-- Translated from docs/ja/CONTRIBUTING.md (sha256: fac0709fb0086dcb). Run `npm run docs:stamp` after updating. -->
