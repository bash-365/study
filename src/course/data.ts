// The course as the pages use it in the browser: all Markdown is HTML by now, and what only the
// static pages need is left out.
import { type Link, type Course, type Exam } from './types';
import { type Renderer, type Resolve, renderer, words } from './markdown';
import type { Entry } from '../lib/search';

export interface DataQuestion {
  id: string;
  objective: string;
  ask: string;
  options?: { text: string; right?: true }[];
  accept?: string[];
  anyCase?: boolean;
  why: string;
  keep?: true;
  note?: string;
  level?: string;
  concepts: string[];
  passage?: string;
  steps?: { title: string; text: string; spoiler?: true }[];
  references?: Link[];
}
export interface Data {
  id: string;
  title: string;
  legacy?: Course['legacy'];
  feedback?: string;
  topics: { id: string; code: string; title: string }[];
  objectives: {
    id: string;
    code?: string;
    topic: string;
    title: string;
    weight?: number;
    method?: string;
  }[];
  lessons: {
    id: string;
    code?: string;
    title: string;
    topic: string;
    objectives: string[];
    href: string;
  }[];
  labs: { id: string; title: string; objective: string; href: string }[];
  questions: DataQuestion[];
  passages: Record<string, { title: string; body: string }>;
  concepts: { id: string; title: string; summary: string; href: string }[];
  exams: Exam[];
  essays: {
    id: string;
    topic: string;
    title: string;
    task: string;
    minutes?: number;
    rubric: NonNullable<Course['essays']>[number]['rubric'];
    model?: string;
  }[];
}

export const paths = {
  lesson: (id: string) => `guide/${id}.html`,
  concept: (id: string) => `concepts/index.html#${id}`,
  lab: (id: string) => `labs/${id}.html`,
  topic: (id: string) => `guide/index.html#topic-${id}`,
  exam: (id: string) => `exams/${id}.html`,
};

/** Addresses as seen from a page: `root` leads from it to the top of the site. */
export function resolver(course: Course, root: string): Resolve {
  const titles = new Map<string, string>();
  const add = (kind: string, list: { id: string; title: string }[] = []) =>
    list.forEach((item) => titles.set(`${kind}:${item.id}`, item.title));
  add('lesson', course.lessons);
  add('concept', course.concepts);
  add('lab', course.labs);
  add('topic', course.topics);
  add('exam', course.exams);
  return ({ kind, id }) => {
    const title = titles.get(`${kind}:${id}`);
    return title === undefined || kind === 'option'
      ? null
      : { href: root + paths[kind](id), title };
  };
}

/** Every page with an interactive part lies one directory deep, so its links begin with ../ */
export const DEEP = '../';

export function compile(course: Course): Data {
  const md: Renderer = renderer(resolver(course, DEEP));
  const optional = <T extends object>(object: T) =>
    Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined)) as T;
  return optional<Data>({
    id: course.id,
    title: course.title,
    legacy: course.legacy,
    feedback: course.feedback,
    topics: course.topics.map((t) => ({ id: t.id, code: t.code ?? t.id, title: t.title })),
    objectives: course.objectives.map((o) =>
      optional({
        id: o.id,
        code: o.code,
        topic: o.topic,
        title: o.title,
        weight: o.weight,
        method: o.method && md.block(o.method),
      })
    ),
    lessons: course.lessons.map((l) =>
      optional({
        id: l.id,
        code: l.code,
        title: l.title,
        topic: l.topic,
        objectives: l.objectives ?? [],
        href: paths.lesson(l.id),
      })
    ),
    labs: (course.labs ?? []).map((l) => ({
      id: l.id,
      title: l.title,
      objective: l.objective,
      href: paths.lab(l.id),
    })),
    questions: course.questions.map((q) =>
      optional<DataQuestion>({
        id: q.id,
        objective: q.objective,
        ask: md.block(q.ask),
        why: md.block(q.why),
        keep: q.keep,
        note: q.note && md.block(q.note),
        level: q.level,
        concepts: q.concepts ?? [],
        passage: q.passage,
        accept: q.accept,
        anyCase: q.anyCase,
        options: q.options?.map((option) => ({ ...option, text: md.inline(option.text) })),
        steps: q.steps?.map((step) => ({ ...step, text: md.block(step.text) })),
        references: q.references?.length ? q.references : undefined,
      })
    ),
    passages: Object.fromEntries(
      (course.passages ?? []).map((p) => [p.id, { title: p.title, body: md.block(p.body) }])
    ),
    concepts: (course.concepts ?? []).map((c) => ({
      id: c.id,
      title: c.title,
      summary: md.inline(c.summary),
      href: paths.concept(c.id),
    })),
    exams: (course.exams ?? []).map((exam) => ({ ...exam, about: undefined })),
    essays: (course.essays ?? []).map((e) =>
      optional({ ...e, task: md.block(e.task), model: e.model && md.block(e.model) })
    ),
  });
}

export function index(course: Course): Entry[] {
  const md = renderer(resolver(course, ''));
  const objective = new Map(course.objectives.map((o) => [o.id, o]));
  return [
    ...course.lessons.map((l): Entry => {
      const { html, headings } = md.page(l.body);
      const terms = (l.objectives ?? []).flatMap((id) => objective.get(id)?.terms ?? []);
      return {
        kind: 'Lesson',
        title: [l.code, l.title].filter(Boolean).join(' '),
        href: paths.lesson(l.id),
        keys: [...headings.map((h) => h.text), ...terms].join(' '),
        text: words(html),
      };
    }),
    ...(course.concepts ?? []).map((c): Entry => ({
      kind: 'Concept',
      title: c.title,
      href: paths.concept(c.id),
      keys: c.id.replaceAll('-', ' '),
      text: words(md.block(`${c.summary}\n\n${c.body ?? ''}`)),
    })),
    ...(course.labs ?? []).map((l): Entry => ({
      kind: 'Lab',
      title: l.title,
      href: paths.lab(l.id),
      keys: l.objective,
      text: words(md.block(l.task)),
    })),
  ];
}
