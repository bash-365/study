# study

> How to change the platform: its layout, its checks and its rules, for every coding agent and contributor.

study turns one course file into a static site for learning. It serves people who prepare for a certification or a test. The courses live in other repositories and pin a release. A change is done when `npm run check` passes and the documents say what is true.

## Commands

```bash
npm install && npx playwright install chromium
npm run check                                    # everything below, in the right order
npm run types; npm run lint; npm test            # without a browser, seconds
npm run build && npm run example                 # dist/, and dist-example/ from examples/tiny.json
node dist/study.mjs serve examples/tiny.json     # a course at http://127.0.0.1:4180/
npx playwright test                              # the example in a browser: wide and phone
STUDY_SITE=<directory> npx playwright test pages # the page checks on the site of any course
scripts/local.sh up lpic-1                       # a course in a container, without Node: http://127.0.0.1:4180/
node scripts/shots.mjs <site> <out> <pages...>   # pictures: wide in light, phone in dark
npm run release                                  # dist-release/study.tar.gz and its checksum
```

## Layout

| Path | What lives there |
| --- | --- |
| `src/course/` | The format: `types.ts` (the definition), `fields.ts`, `check.ts` (what makes a file wrong), `markdown.ts`, `data.ts` (what the browser gets) |
| `src/render/` | The pages as HTML, made once at build time |
| `src/app/` | The parts that need a browser: practice, exams, review, writing, progress, search |
| `src/lib/` | Logic without a screen: marking, exams, review, progress, storage |
| `src/styles/` | `tokens.css` is copied from [zer0-mistakes](https://github.com/bamr87/zer0-mistakes) by `scripts/tokens.mjs`, and `study.css` uses it |
| `src/cli.ts`, `src/serve.ts` | `study check`, `study build`, `study serve`, `study version` |
| `Containerfile`, `scripts/local.sh` | study in a container, and a course in it on this computer |
| `courses/` | Where `local.sh` finds a course by name: its repository and its exporter, never its content |
| `examples/tiny.json` | A course that uses every part of the format. The tests use it |
| `e2e/` | Browser tests: `pages.spec.ts` for the pages of any course, `reader.spec.ts` for what a reader does with the example, `serve.spec.ts` for `study serve`, `two-exams.spec.ts` for a course with two exams |

## Rules

1. **No course in here.** What only one course needs is content, or an option of the format that others can use too.
2. **The format is a promise.** A new field is optional, and is added to `types.ts`, `fields.ts`, `check.ts`, `examples/tiny.json` and `docs/course-format.md` in one change; a test compares them. A field never changes its meaning. If it must, that is `study/course/v2`.
3. **A reader's progress survives.** Never rename a storage key or change what is stored without reading the old form. The id of a course, and those of its questions and lessons, are the keys.
4. **The site asks nobody.** No request to another server, no account, no tracking, no cookies. The page checks fail on one.
5. **Everybody can use it.** WCAG 2.2 AA in light and dark, by keyboard, on a phone. Lessons can be read without JavaScript.
6. **It works anywhere.** Relative addresses with `.html`, one classic script: from a sub-directory, and from a disk.
7. **Colours, sizes and spaces are tokens.** Take newer ones with `scripts/tokens.mjs`; never edit `tokens.css`.
8. **Few dependencies.** Each needs a reason in an ADR, and a licence that MIT can carry. bashcrawl is GPL: nothing from it comes in here.

## Conventions

- Conventional Commits. Branches `feature/`, `fix/`, `docs/`, `chore/` off `main`; never push to `main`.
- Versions in `package.json` are exact, and lock files are not committed (a rule of the fleet).
- Markdown has one paragraph per line, one title, and a `>` summary. Write short, plain sentences: many readers study in their second language.
- Decisions that are hard to reverse are ADRs in `docs/adr/`.

## Releasing

The version is in `package.json`. A maintainer tags `vX.Y.Z` on `main`; `release.yml` checks, packs and publishes `study.tar.gz` with its checksum. A released file is never replaced: courses pin its checksum. Then each course takes the release in its own pull request. Agents never tag or release unless asked.

## Fleet context

One of the repositories of the [bamr87 fleet](https://github.com/bamr87/bamr87), at the `experiment` tier. Its standards apply here; the lint kit in `.pre-commit-config.yaml` and the `@claude` workflow come from there and are not edited here.
