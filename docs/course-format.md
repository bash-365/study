# The course format

> One JSON file is a whole course: what the exam asks for, lessons, questions, labs and exams. This page explains every field of version 1.

`study check course.json` reads the file as strictly as this page: it reports each missing part, each broken link and each field that it does not know, all at once and with its place. [examples/tiny.json](../examples/tiny.json) is a small course with everything in it.

In the tables, **bold** fields are required. An `id` may hold letters, digits, dots and dashes, and never changes once readers have used it: their progress is stored under it.

## The course

```json
{
  "schema": "study/course/v1",
  "id": "tiny",
  "title": "Tiny Course",
  "summary": "What a person can do after the course.",
  "edition": "Edition 1",
  "checked": "2026-12-27",
  "topics": [], "objectives": [], "lessons": [], "questions": []
}
```

| Field | Meaning |
| --- | --- |
| **`schema`** | `study/course/v1` |
| **`id`** | Short and stable, such as `lpic-1` |
| **`title`**, **`summary`** | The name, and one sentence about what a person can do after the course |
| **`edition`** | What it prepares for, with the version: "LPIC-1 version 5.0 (101-500, 102-500)" |
| **`checked`** | The day somebody last compared the facts about the exam with its official source. Each page shows it |
| **`topics`**, **`objectives`**, **`lessons`**, **`questions`** | At least one of each |
| `concepts`, `passages`, `tracks`, `exams`, `labs`, `essays` | What a course needs of them. The site leaves out the pages of the others |
| `start` | Text on the first page: how to use this course |
| `notice` | Text at the end of the first page: licences, trademarks, and who has no part in the course |
| `links` | The official pages, on the first page |
| `source`, `feedback` | The addresses where the course is maintained, and where a mistake is reported. The site adds the page to the second as `?title=`, as GitHub's `issues/new` takes it |
| `skin` | The colour: `air`, `aqua`, `dirt`, `neon`, `mint`, `plum` or `sunrise` |
| `language` | The language of the texts, `en` if it is missing. The words of the site itself are English |
| `legacy` | `lsat-static`: takes over the progress and the addresses of the LSAT site from before study |

A **link** has a **`title`**, a **`url`** with `https`, and maybe a `note`. `links` and `references` are lists of them.

## What the exam asks for

A **topic** is the largest division: a topic of a certification, a section of a test.

| Field | Meaning |
| --- | --- |
| **`id`**, **`title`** | |
| `code` | What fits on a small label: `103`, `LR` |
| `summary` | One sentence |
| `about` | Text: how this part of the exam works |
| `links` | |

An **objective** is what the exam asks for within a topic. Each question belongs to one, and progress is counted by them.

| Field | Meaning |
| --- | --- |
| **`id`**, **`topic`**, **`title`** | |
| `code` | The exam's own number, such as `103.7` |
| `weight` | Its share of the exam. Without weights, all count the same. `0` means that the exam no longer asks for it: it can still be practised, and is left out of the plan and of the overall progress |
| `terms` | The commands, files and words that the exam names |
| `method` | Text: how to work a question of this kind. The reader can open it before the answer |

## What there is to read

A **lesson** is one page of the guide. The lessons of a topic are shown in the order of the file.

| Field | Meaning |
| --- | --- |
| **`id`**, **`topic`**, **`title`** | |
| **`body`** | Text. Its headings begin at level 2, as the title is level 1 |
| `code`, `summary` | |
| `objectives` | The ids of the objectives it teaches. This connects it with their questions and labs |
| `concepts` | The ids of the concepts it uses |
| `references` | |

A **concept** is one term with its explanation. All of them are on one page.

| Field | Meaning |
| --- | --- |
| **`id`**, **`title`** | |
| **`summary`** | Text of one sentence |
| `body`, `references` | |
| `topics`, `related` | The ids of its topics, and of concepts near it |

A **track** is a list of lessons in a good order for one purpose: **`id`**, **`title`**, **`summary`** and **`lessons`**, which holds their ids.

## Questions

```json
{
  "id": "q-long",
  "objective": "1.1",
  "ask": "Which command shows the size of each file?",
  "options": [{ "text": "`ls -l`", "right": true }, { "text": "`ls -a`" }],
  "why": "`-l` is the long form, with the size. [[option:2]] adds hidden files."
}
```

| Field | Meaning |
| --- | --- |
| **`id`**, **`objective`** | |
| **`ask`** | Text |
| **`options`** or **`accept`** | One of the two. An option has a **`text`**, and `right: true` if it is right. With more than one right option, `ask` says how many. `accept` is for an answer to type, and lists all that count |
| **`why`** | Text: why the right answer is right, and the others are not |
| `anyCase` | `true`: capitals do not matter in a typed answer |
| `keep` | `true`: the options stay in this order. For a question whose own text needs it |
| `note` | Text shown with the explanation: something about the question, such as who has checked it |
| `level` | `easy`, `medium` or `hard` |
| `passage` | The id of the passage it is about. Questions with the same one stay together |
| `steps` | A worked way to the answer. Each has a **`title`** and a **`text`**. The first with `spoiler: true`, and all after it, wait until the reader has answered |
| `concepts`, `references` | |

**Options are shuffled**, so an explanation never says "B is wrong". It says `[[option:2]]`, and the site writes the letter that the second option has on the screen.

A **passage** is a longer text that several questions share: **`id`**, **`title`** and **`body`**.

## Exams

An **exam** has an **`id`**, a **`title`** and **`sections`**, and maybe a `code` and an `about`: how the real one works, and what this one cannot tell. A section has a **`title`**, its **`minutes`**, maybe a `break` in minutes after it, and **`pick`**: how many questions to draw from where.

```json
{ "title": "Files", "minutes": 5, "pick": [{ "objective": "1.1", "count": 2 }, { "topic": "reasoning", "count": 1 }], "break": 1 }
```

If a course has several exams, and no objective is in two of them, they are the parts of one certification, such as 101 and 102 of LPIC-1. The reader can then choose the one to prepare for, and the plan, the practice and the progress keep to it. This follows from the picks, and needs no field.

Each `pick` has a **`count`**, and either an `objective` or a `topic`. Questions that the reader has not seen come first, and passages stay whole.

## Work on a real system

The site cannot check a **lab**. It says what to do and how to check it, and the reader marks it as done.

| Field | Meaning |
| --- | --- |
| **`id`**, **`title`**, **`objective`** | |
| **`task`** | Text |
| `commands` | A list of commands to copy, each with a **`title`** and the command itself, **`run`** |
| `needs` | What it takes: a computer with Podman, an hour, the internet |
| `hint`, `solution` | Text, hidden until the reader opens it |

## Writing

An **essay** is judged by the reader, with a rubric and a model.

| Field | Meaning |
| --- | --- |
| **`id`**, **`topic`**, **`title`** | |
| **`task`** | Text |
| **`rubric`** | A list of criteria, each with a **`title`** and **`levels`**. A level has its **`points`** and a **`text`** that says what earns them |
| `minutes` | For the clock |
| `model` | Text: a good answer. It is shown after the reader has written |

## Text

Where this page says "text", it is Markdown: [CommonMark](https://commonmark.org) with tables. HTML is shown as it is, and not run. Option texts and summaries are one line without paragraphs.

- **Links inside the course** are `[[lesson:id]]`, `[[concept:id]]`, `[[lab:id]]`, `[[topic:id]]` and `[[exam:id]]`, with other words after a bar: `[[lesson:103.7|regular expressions]]`. The check finds those that lead nowhere. Links to elsewhere are ordinary Markdown links with `https`.
- **Boxes** are written like GitHub's: `> [!tip] Title`, and the text in the lines below. The kinds are `note`, `tip`, `important`, `warning`, `caution`, `example`, `trap` and `takeaway`.
