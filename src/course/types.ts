// The course format, version 1. docs/course-format.md explains it with examples, and check.ts
// enforces what a type cannot say. Text marked "Markdown" follows docs/course-format.md#text.

export const SCHEMA = 'study/course/v1';

export interface Course {
  schema: typeof SCHEMA;
  /** Short and stable: progress is stored under it. */
  id: string;
  title: string;
  /** One sentence: what a person can do after the course. */
  summary: string;
  /** What it prepares for, with its version: "LPIC-1 version 5.0 (101-500, 102-500)". */
  edition: string;
  /** The day somebody last compared the exam's facts with its official source. */
  checked: string;
  language?: string;
  /** One of zer0's skins, for the course's colour. */
  skin?: string;
  /** Markdown under the home page: licence, trademarks, who is not affiliated. */
  notice?: string;
  /** Markdown on the home page: how to use this course. */
  start?: string;
  /** Where the course itself is maintained, and where a mistake is reported. */
  source?: string;
  feedback?: string;
  links?: Link[];
  topics: Topic[];
  objectives: Objective[];
  lessons: Lesson[];
  questions: Question[];
  concepts?: Concept[];
  tracks?: Track[];
  passages?: Passage[];
  exams?: Exam[];
  labs?: Lab[];
  essays?: Essay[];
  /** Takes over what an earlier site of the course stored on the reader's device. */
  legacy?: 'lsat-static';
}

export interface Link {
  title: string;
  url: string;
  note?: string;
}

/** The largest division: a topic of a certification, a section of a test. */
export interface Topic {
  id: string;
  title: string;
  /** What fits on a small label: "103", "LR". The id, if it is missing. */
  code?: string;
  summary?: string;
  /** Markdown: how this part of the exam works. */
  about?: string;
  links?: Link[];
}

/** What the exam asks for. A question belongs to one, and progress is counted by them. */
export interface Objective {
  id: string;
  /** Shown before the title, if the exam numbers its objectives: "103.7". */
  code?: string;
  topic: string;
  title: string;
  /** Its share of the exam. Without weights, all count the same. 0: the exam no longer asks for it. */
  weight?: number;
  terms?: string[];
  /** Markdown: how to work a question of this kind. Offered before the answer. */
  method?: string;
}

export interface Lesson {
  id: string;
  code?: string;
  topic: string;
  title: string;
  summary?: string;
  /** The objectives it teaches. */
  objectives?: string[];
  concepts?: string[];
  /** Markdown, beginning with headings of level 2. */
  body: string;
  references?: Link[];
}

export interface Question {
  id: string;
  objective: string;
  /** Markdown. */
  ask: string;
  /** One or more of them right. */
  options?: Option[];
  /** Instead of options: every answer that counts when typed in. */
  accept?: string[];
  /** Capitals do not matter in a typed answer. */
  anyCase?: boolean;
  /** Markdown: why the right answer is right, and the others are not. */
  why: string;
  /** The options stay in this order, for a question whose text needs it. */
  keep?: true;
  /** Markdown, shown with the explanation: something about the question itself, such as who has checked it. */
  note?: string;
  level?: 'easy' | 'medium' | 'hard';
  concepts?: string[];
  passage?: string;
  /** A worked way to the answer. Steps after a `spoiler` wait until the answer is in. */
  steps?: Step[];
  references?: Link[];
}

export interface Option {
  /** Markdown, without paragraphs. */
  text: string;
  right?: true;
}

export interface Step {
  title: string;
  /** Markdown. */
  text: string;
  spoiler?: true;
}

export interface Passage {
  id: string;
  title: string;
  /** Markdown. */
  body: string;
}

export interface Concept {
  id: string;
  title: string;
  /** Markdown, one sentence. */
  summary: string;
  /** Markdown. */
  body?: string;
  topics?: string[];
  related?: string[];
  references?: Link[];
}

/** Lessons in a good order for one purpose. */
export interface Track {
  id: string;
  title: string;
  summary: string;
  lessons: string[];
}

export interface Exam {
  id: string;
  title: string;
  code?: string;
  /** Markdown: how the real one works, and what this one cannot tell. */
  about?: string;
  sections: ExamSection[];
}

export interface ExamSection {
  title: string;
  minutes: number;
  /** How many questions of which objective or topic. */
  pick: Pick[];
  /** Minutes of rest before the next section. */
  break?: number;
}

export interface Pick {
  objective?: string;
  topic?: string;
  count: number;
}

/** Work on a real system, which this site cannot check: it says how to start and how to check it. */
export interface Lab {
  id: string;
  title: string;
  objective: string;
  /** Markdown: the task. */
  task: string;
  /** Commands, in order. */
  commands?: { title: string; run: string }[];
  needs?: string;
  /** Markdown, hidden until asked for. */
  hint?: string;
  solution?: string;
}

/** A text to write, and to judge yourself with a rubric and a model. */
export interface Essay {
  id: string;
  topic: string;
  title: string;
  /** Markdown. */
  task: string;
  minutes?: number;
  rubric: { title: string; levels: { points: number; text: string }[] }[];
  /** Markdown, hidden until the text is handed in. */
  model?: string;
}
