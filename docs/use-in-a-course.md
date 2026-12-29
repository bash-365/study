# Use study in a course

> How a repository builds its course with a pinned release of study, tests it, and takes a newer release.

## Pin a release

Keep two lines in the repository of the course, in a file such as `study.lock`:

```sh
STUDY_URL=https://github.com/bash-365/study/releases/download/v0.1.0/study.tar.gz
STUDY_SHA256=<the checksum in study.tar.gz.sha256 of that release>
```

The build downloads that file, compares the checksum, and stops if it differs. So a site changes only when the course changes, or when the course takes a new release.

## Build

```sh
. ./study.lock
curl --proto '=https' -fsSL "$STUDY_URL" -o study.tar.gz
echo "$STUDY_SHA256  study.tar.gz" | sha256sum -c -
tar xzf study.tar.gz
./course.py > course.json                       # your exporter
node study/study.mjs build course.json --out site --url https://example.org/course/
```

`build` runs all checks first, and writes nothing if one fails. It empties the output directory only if it made that directory itself.

LPIC-1 ([`lpic-1/tools/site`](https://github.com/bash-365/bashos/blob/main/lpic-1/tools/site)) and LSAT ([`lsat-site/build`](https://github.com/bamr87/law-ai/blob/main/lsat-site/build)) do this in a small script. With `STUDY=<path to dist>` they use a copy that you built yourself, to try a change here before it is released.

## See it on your computer

```sh
./course.py > course.json
node study/study.mjs serve course.json          # http://127.0.0.1:4180/
```

`serve` shows the same pages that `build` writes, and only your own computer can open them. Leave it running and export again: when the file has changed, reload the page. If the new file has a mistake, `serve` says so and keeps the site that worked.

Use the same port each time. The browser keeps your progress by address, and the port is a part of it. `--port` chooses another one.

### Without Node, in a container

In a copy of study, with Podman or Docker:

```sh
scripts/local.sh up course.json                 # any course file; --port for another port
scripts/local.sh up lpic-1                      # a course that courses/ knows: downloaded and exported
scripts/local.sh up lpic-1 --from ../bashos     # the same, from the copy that you work on
```

The container can only read the directory of the course file, and only your own computer can open the site. A change of the course file is there after a reload. After a change in the repository of a course, run `up` again: it exports the course, and if that fails, the site that worked stays.

To make a course known by name, add `courses/<name>.env`, with the address of its repository and the command that exports it. [`courses/lpic-1.env`](../courses/lpic-1.env) explains each line. Give each course a port of its own.

The image can also check and build, for example in the CI of a course:

```sh
podman run --rm -v "$PWD:/course:ro" localhost/study check /course/course.json
```

## Test the site

The page checks of this repository work on any course: they open the pages in a browser, wide and on a phone, light and dark, and look for accessibility problems, errors, requests to other servers, and anything wider than the screen.

```sh
STUDY_SITE=<directory of the site> npx playwright test pages
```

## Take a newer release

Read the notes of the release, change both lines of `study.lock`, build, and look at the site. The course file needs no change as long as its `schema` stays the same.

## Keep the progress of your readers

A reader's answers are stored in their browser under the `id` of the course and the ids of its questions, lessons, labs and essays. An id that changes loses what belongs to it. Change the text of a question as you like, and give a new question a new id.
