# study

> One learning platform for every course: a guide, practice, mock exams, spaced review, labs, essays and progress, as a static site made from one course file.

A course says what there is to learn. study makes a website of it, the same one for each course: a person who knows how to study for one certification here knows it for all of them.

- **Guide.** Lessons by topic, with links to the concepts, questions and labs that belong to them.
- **Practice.** Questions with explained answers and worked steps. Options are shuffled, and the explanations follow them.
- **Mock exams.** With the sections, times and breaks of the real one, and a result for each topic.
- **Review.** A missed question comes back after a day, and later after longer pauses ([FSRS](https://github.com/open-spaced-repetition)).
- **Labs.** What to do on a real system, how to start it and how to check it.
- **Writing.** An essay with a clock, a rubric to judge it with, and a model answer.
- **One exam at a time.** Where a certification has several, such as 101 and 102 of LPIC-1, the reader chooses one, with its day. The plan, the practice and the progress keep to it.
- **Progress.** Kept in the browser of the reader, with a file to take it elsewhere. No account, no tracking, no request to another server.

The site is plain HTML that works without JavaScript for reading, from any web server or straight from a disk. Every page is checked for WCAG 2.2 AA, in light and dark.

## Courses

| Course | Its content | Its site |
| --- | --- | --- |
| LPIC-1 | [bash-365/bashos](https://github.com/bash-365/bashos/tree/main/lpic-1) | <https://bash-365.github.io/bashos/lpic-1/> |
| LSAT | [bamr87/law-ai](https://github.com/bamr87/law-ai/tree/main/lsat-site) | <https://bamr87.github.io/law-ai/> |

The content stays where it is maintained. This repository has no course but the [example](examples/tiny.json).

## See one on your computer

With [Podman](https://podman.io) or Docker, Bash and Git. Nothing else has to be installed, and Node only runs in the container.

```bash
scripts/local.sh up lpic-1        # http://127.0.0.1:4180/, for this computer only
scripts/local.sh down lpic-1      # your progress stays in your browser
```

`up` builds study from this copy, downloads the newest version of the course and shows it. Run it again to update both. It also takes a course file: `scripts/local.sh up examples/tiny.json --port 4185`.

## Make a course

You need Node 22 or later, and a release of study. There is nothing to install.

```bash
tar xzf study.tar.gz                                     # from the releases of this repository
node study/study.mjs check course.json                   # says what is wrong, and where
node study/study.mjs serve course.json                   # shows it at http://127.0.0.1:4180/
node study/study.mjs build course.json --out site        # a static site
```

[docs/course-format.md](docs/course-format.md) describes the file. Start from the [example](examples/tiny.json), which uses every part. Most courses write the file with a short program from the files that they already have.

A course pins one release by its checksum, so a change here reaches its readers only when the course takes it: [docs/use-in-a-course.md](docs/use-in-a-course.md).

## Work on study

```bash
npm install && npx playwright install chromium
npm run check       # types, lint, tests, build, browser tests: under a minute
```

[AGENTS.md](AGENTS.md) has the layout and the rules, and [docs/adr/](docs/adr/) the decisions.

## Licence

[MIT](LICENSE). A release lists the licences of the libraries in it in `assets/licences.txt`, and so does each site. Certifications and tests belong to their owners, who have no part in this project.
