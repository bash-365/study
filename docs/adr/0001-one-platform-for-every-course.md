# 0001. One platform for every course, as a static site from one course file

> study is a program of its own that turns a course file into a static site. It reuses the LSAT site's behaviour and a few libraries, and is not built on an existing learning platform.

Status: proposed, 2026-12-27.

## Context

The fleet had two courses. The LSAT course in `bamr87/law-ai` had a static site with practice, solving aids, writing and a library, built as a Next.js program for this one test. The LPIC-1 course in `bash-365/bashos` had notes on a MkDocs site, and its questions and labs only in a terminal. A reader who knew one found nothing familiar in the other, and each improvement had to be made twice. Next is the third course.

What both need: lessons, questions with explanations, exams with a clock, review of what was missed, progress without an account, and labs or essays. It must be static, as both are on GitHub Pages; private, as progress is nobody else's business; and usable for people with disabilities.

## What was looked at

The fleet's rule is to adopt or align before building ([constitution § 10.8](https://github.com/bamr87/bamr87/blob/main/docs/constitution.md)).

| Candidate | Licence | What it is | Decision |
| --- | --- | --- | --- |
| `lsat-static` in bamr87/law-ai | MIT | The LSAT site: shuffled options, worked steps, pacing, writing, progress export | **Align.** Its behaviour and its lessons learnt are the starting point. Its code knows the three sections of the LSAT by name |
| [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) 6 | MIT | The FSRS scheduler for spaced repetition, maintained by its authors | **Adopt** |
| [markdown-it](https://github.com/markdown-it/markdown-it) 15 | MIT | CommonMark, with a way to add syntax | **Adopt** |
| [React](https://react.dev) 19, [Vite](https://vite.dev) 8 | MIT | What the fleet's other web programs use | **Adopt** |
| [Astro](https://astro.build) | MIT | Static pages with islands of JavaScript | **Align.** The same idea, in 100 lines. With Astro, each course would need npm and a build of a few hundred packages; with this, it needs one file and Node |
| MkDocs, Jekyll with zer0-mistakes | BSD, MIT | Sites from documents, used in the fleet | **Reference.** Good for reading, and everything that makes a course would still have to be written. The design tokens are zer0's |
| [1EdTech QTI 3](https://www.1edtech.org/standards/qti/versions), with [qti3-item-player](https://www.pkgstats.com/pkg:qti3-item-player) (MIT) and [qti-components](https://www.github.com/Citolab/qti-components) (GPL) | mixed | The exchange standard for test questions, and players for it | **Reference.** XML that nobody wants to write, and nothing for lessons, labs or progress. An export can be added when somebody needs it |
| [Capy Cards](https://github.com/sama64/capy-cards), [vibe-learn](https://awesome.ecosyste.ms/projects/github.com%2Fjmilne22%2Fvibe-learn), [exam-quiz-test](https://awesome.ecosyste.ms/projects/github.com%2Frefloow%2Fexam-quiz-test) | varies | Small static quiz and flashcard programs | **Reference.** Each does one of the parts |
| Moodle, Open edX, Anki | GPL, AGPL | Learning platforms, and flashcards | **Reference.** They need a server or a program on each device, and accounts |
| bashcrawl, in the fleet | GPL-3.0 | A game that teaches the shell | **Reference.** Its code must not come into an MIT program |

## Decision

1. **A course is one JSON file**, `study/course/v1`, described in [course-format.md](../course-format.md). The program refuses a file with a mistake.
2. **The program makes a static site of it**: HTML pages that can be read without JavaScript, and parts in the browser for practice, exams, review, writing and progress.
3. **A course pins a release by checksum**, and needs only Node to build. The content, and the program that exports it, stay in the course's repository.
4. **Progress stays in the reader's browser**, with a file to move it. There is no server part.
5. **It has a repository of its own**, so that no course depends on another one's repository.

## Consequences

- Both sites work the same way, and a third course needs only an exporter.
- A change of the platform reaches a course when that course takes a release. Until then the sites can differ.
- What needs a server is left out: the tutor, the answers checked by a model, and the statistics over all users. For the LSAT, the platform of law-ai has them.
- The format is a promise to other repositories. New fields are optional; anything else is a new version.
- One more repository has to be maintained. To move it into another one later is a change of the address in each `study.lock`.
