// The names of all fields, so that a misspelled one is reported instead of lost. The compiler
// compares this list with types.ts: neither a missing nor an invented name gets through.
import type {
  Concept,
  Course,
  Essay,
  Exam,
  ExamSection,
  Lab,
  Lesson,
  Link,
  Objective,
  Option,
  Passage,
  Pick,
  Question,
  Step,
  Topic,
  Track,
} from './types';

const of = <T>(fields: Record<keyof T, 1>) => new Set(Object.keys(fields));
type Command = NonNullable<Lab['commands']>[number];
type Row = Essay['rubric'][number];

const link = of<Link>({ title: 1, url: 1, note: 1 });
interface Shape {
  fields: Set<string>;
  parts?: Record<string, Shape>;
}
const links: Shape = { fields: link };

export const SHAPE: Shape = {
  fields: of<Course>({
    schema: 1,
    id: 1,
    title: 1,
    summary: 1,
    edition: 1,
    checked: 1,
    language: 1,
    skin: 1,
    notice: 1,
    start: 1,
    source: 1,
    feedback: 1,
    links: 1,
    topics: 1,
    objectives: 1,
    lessons: 1,
    questions: 1,
    concepts: 1,
    tracks: 1,
    passages: 1,
    exams: 1,
    labs: 1,
    essays: 1,
    legacy: 1,
  }),
  parts: {
    links,
    topics: {
      fields: of<Topic>({ id: 1, title: 1, code: 1, summary: 1, about: 1, links: 1 }),
      parts: { links },
    },
    objectives: {
      fields: of<Objective>({ id: 1, code: 1, topic: 1, title: 1, weight: 1, terms: 1, method: 1 }),
    },
    lessons: {
      fields: of<Lesson>({
        id: 1,
        code: 1,
        topic: 1,
        title: 1,
        summary: 1,
        objectives: 1,
        concepts: 1,
        body: 1,
        references: 1,
      }),
      parts: { references: links },
    },
    questions: {
      fields: of<Question>({
        id: 1,
        objective: 1,
        ask: 1,
        options: 1,
        accept: 1,
        anyCase: 1,
        why: 1,
        keep: 1,
        note: 1,
        level: 1,
        concepts: 1,
        passage: 1,
        steps: 1,
        references: 1,
      }),
      parts: {
        references: links,
        options: { fields: of<Option>({ text: 1, right: 1 }) },
        steps: { fields: of<Step>({ title: 1, text: 1, spoiler: 1 }) },
      },
    },
    concepts: {
      fields: of<Concept>({
        id: 1,
        title: 1,
        summary: 1,
        body: 1,
        topics: 1,
        related: 1,
        references: 1,
      }),
      parts: { references: links },
    },
    tracks: { fields: of<Track>({ id: 1, title: 1, summary: 1, lessons: 1 }) },
    passages: { fields: of<Passage>({ id: 1, title: 1, body: 1 }) },
    exams: {
      fields: of<Exam>({ id: 1, title: 1, code: 1, about: 1, sections: 1 }),
      parts: {
        sections: {
          fields: of<ExamSection>({ title: 1, minutes: 1, pick: 1, break: 1 }),
          parts: { pick: { fields: of<Pick>({ objective: 1, topic: 1, count: 1 }) } },
        },
      },
    },
    labs: {
      fields: of<Lab>({
        id: 1,
        title: 1,
        objective: 1,
        task: 1,
        commands: 1,
        needs: 1,
        hint: 1,
        solution: 1,
      }),
      parts: { commands: { fields: of<Command>({ title: 1, run: 1 }) } },
    },
    essays: {
      fields: of<Essay>({ id: 1, topic: 1, title: 1, task: 1, minutes: 1, rubric: 1, model: 1 }),
      parts: { rubric: { fields: of<Row>({ title: 1, levels: 1 }) } },
    },
  },
};

export function unknownFields(
  value: unknown,
  say: (where: string, what: string) => void,
  shape = SHAPE,
  where = 'course'
): void {
  if (!value || typeof value !== 'object') return say(where, 'is not an object');
  for (const [key, part] of Object.entries(value)) {
    if (!shape.fields.has(key)) say(where, `has a field "${key}", which the format does not know`);
    const inner = shape.parts?.[key];
    if (!inner || part === undefined) continue;
    if (!Array.isArray(part)) say(where, `${key} is not a list`);
    else
      part.forEach((item, i) =>
        unknownFields(
          item,
          say,
          inner,
          `${where === 'course' ? '' : `${where} `}${key}[${(item as { id?: string } | null)?.id ?? i}]`
        )
      );
  }
}
