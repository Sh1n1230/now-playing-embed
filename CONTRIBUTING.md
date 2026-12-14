# Contributing

English | [日本語](docs/ja/CONTRIBUTING.md)

## Developing with AI, and who is responsible

This repository assumes development with AI. You can use AI for issues, pull requests, and reviews. You don't have to.

However, you are responsible for what you submit under your name, not the AI. This is the same when the AI wrote most of it, and when the author submits it. This idea follows [No Meat Proxy](https://nomeatproxy.com/), which asks people not to become someone who only relays text between people and an AI.

### Before you submit

- Read the whole change, until you can explain in your own words what it does and why it's written that way. If there are parts you can't explain, say in the pull request which ones you don't understand.
- Run the [checks](#run-the-checks-locally) yourself and look at the results, even if the AI says that it checked something.
- Open the original document to verify any specification or terms that the AI mentions. A link to the document in the pull request lets reviewers verify it too.
- Don't paste long text from an AI as it is. Keep only what the reader needs.

### When you communicate

Answer questions and review comments with what you understood yourself. "Because the AI wrote it" doesn't explain a reason. It's fine to answer that you don't know. It's also fine to use AI for translation or for drafting text.

### What you can give to an AI

Of Spotify's material, you can give AI tools only the public documentation and the API specification. You can't give them data of real tracks for any purpose ([What you must not post](#what-you-must-not-post)). In [Build with Agents](https://developer.spotify.com/personal/documentation/web-api/tutorials/building-with-ai), Spotify lists the material to give to an AI and what to review in the result.

Section IV.4 of the [Spotify Developer Terms](https://developer.spotify.com/terms) also requires developers to ensure that what they send to AI tools isn't used for training and isn't retained after processing. Check the settings of the tool you use. If Spotify asks, you also have to disclose which tools you used and for what. Write both in the pull request, so that you can answer later.

## What you can change

Feel free to experiment with the appearance, the ways to add the card, the setup, the tests, and the documents, and to propose changes. You can write issues and pull requests in English or Japanese.

The following can't be accepted, because Spotify's terms restrict them.

- Features that pass track information to an LLM or other AI
- Storing or aggregating the playback history
- Controlling playback
- Combining the card with tracks or lyrics from other music services

Before you change the display of the card, check the [display rules](docs/display-rules.md) and Spotify's [Design & Branding Guidelines](https://developer.spotify.com/documentation/design). Always include the logo, and don't crop, cover, or blur the artwork.

## What you must not post

Don't include the following in issues, pull requests, tests, or screenshots.

- The contents of `.dev.vars` (Client Secret and refresh token)
- Real data from Spotify (API responses, cards with real tracks, and logs that contain track titles)

Don't let AI tools read data from Spotify either. The [Spotify Developer Terms](https://developer.spotify.com/terms) forbid it. For examples, use fictional tracks like the ones in `src/spec/support.ts`. The card at the top of the README is real data of the author, so don't let AI tools load its image or the page it links to.

## Run the checks locally

You can run the same checks as CI (`.github/workflows/ci.yml`) on your machine. They don't need credentials.

```sh
npm ci --ignore-scripts
npm run typecheck
npm run lint
npm run test:coverage
npm run build
npx cf deploy --prebuilt --dry-run
npm run lint:ja
npm run lint:en
```

`build` and `cf deploy` build the same bundle that gets deployed and check it without uploading. The last two check the documents. See [Documents and languages](#documents-and-languages).

### Parts of the card

The image for READMEs (`src/render/card.ts`) and the card for sites (`src/embed/`) differ only in how they're drawn. They use the same parts in `src/render/` for the text, time, colors, sizes, and playing indicator, so change those parts rather than one of the cards. `src/spec/browser.test.ts` checks that both have the same text and time.

`npm run dev`, `npm run build`, and `npm run deploy` make `public/embed.js`, the file served to sites, from `src/embed/`. Git ignores it. Don't edit it by hand.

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
| `npm run lint:ja` | Japanese documents | [yomiyasu](https://github.com/nanaism/yomiyasu) (requires Python 3) |
| `npm run lint:en` | English documents | [Vale](https://vale.sh/) with rules based on the [Google developer documentation style guide](https://developers.google.com/style) |

Japanese text follows these [norms for technical writing in Japanese](https://gist.github.com/k16shikano/fd287c3133457c4fd8f5601d34aa817d). Among other things, they ask for one topic per paragraph, no assertions about what hasn't been verified, and no empty phrases or metaphors. The checks can't find most of these problems, so reread the text yourself.

For both commands, CI fails only on errors. Follow the other findings only when they make the text easier to read. Don't make sentences about privacy or Spotify's terms less specific to satisfy a finding.

If a correct word is reported, add it to `.yomiyasu-words/allow.txt` for Japanese or to `.vale/styles/config/vocabularies/NowPlayingEmbed/accept.txt` for English. To exempt a single place in English, surround it with the name of the rule, as in `<!-- vale Google.Passive = NO -->` and `<!-- vale Google.Passive = YES -->`.

yomiyasu is in `.claude/skills/yomiyasu`, and Claude Code can also use it as a skill for revising text. Don't edit its contents. To update it, reinstall it with `gh skill install nanaism/yomiyasu yomiyasu --agent claude-code --scope project --force --pin <version>`.

## Workflow

The work follows [GitHub flow](https://docs.github.com/en/get-started/using-github/github-flow).

1. Create a branch in your fork with a short, descriptive name (for example, `fix-retry-after`). Use separate branches for unrelated changes.
2. Make your changes. Put only one complete change in each commit.
3. Make the [checks](#run-the-checks-locally) pass.
4. Create a pull request that describes the change and the problem it solves. Link any related issues. To get feedback early, create it as a draft.
5. Answer the review comments, and push your fixes to the same branch.
6. Once the checks pass and the comments are resolved, the maintainer merges it.

### Pull requests

Changes go into `main` only through pull requests, which are [squash merged](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/configuring-commit-squashing-for-pull-requests). A [ruleset](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets) enforces this, for the author too. The title becomes the commit message on `main`, so write it in the form of [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) (for example, `fix: do not call Spotify during a 429`).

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

Once a week, Dependabot proposes minor and patch updates from npm and updates of GitHub Actions. Only versions released at least 7 days ago are included. Security fixes are proposed regardless of this wait and of the exclusion of major updates. Dependabot doesn't cover yomiyasu, the Vale rules (`.vale.ini`), or actionlint, so update them by hand.

Major updates from npm aren't proposed, because breaking changes have to be checked one by one. Once a quarter (January, April, July, and October), list them with `npm outdated` and update them by hand. Review `compatibilityDate` in `cloudflare.config.ts` at the same time.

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

<!-- Translated from docs/ja/CONTRIBUTING.md (sha256: 16666a638de486b0). Run `npm run docs:stamp` after updating. -->
