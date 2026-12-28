import type { Exam, ExamSection, Question } from '../course/types';
import { isRight, shuffled } from './mark';
import type { ExamResult, Running, State } from './store';

type Item = Pick<Question, 'id' | 'objective' | 'passage'>;

/** When a question was last in an exam, so that the next exam prefers others. */
export function lastSeen(state: State): Map<string, number> {
  const seen = new Map<string, number>();
  for (const result of state.exams)
    for (const id of Object.keys(result.marks))
      seen.set(id, Math.max(seen.get(id) ?? 0, result.at));
  return seen;
}

/**
 * The questions of a section: as many of each objective as the exam wants, those first that were
 * never in an exam. Questions about one passage stay together, and a passage comes whole while
 * there is room.
 */
export function choose(
  section: ExamSection,
  questions: Item[],
  topicOf: Map<string, string>,
  seen: Map<string, number>,
  taken: Set<string>,
  random = Math.random
): string[] {
  const chosen: Item[] = [];
  for (const pick of section.pick) {
    const pool = questions.filter(
      (q) =>
        !taken.has(q.id) &&
        (pick.objective ? q.objective === pick.objective : topicOf.get(q.objective) === pick.topic)
    );
    const groups = new Map<string, Item[]>();
    for (const q of pool) {
      const key = q.passage ?? q.id;
      groups.set(key, [...(groups.get(key) ?? []), q]);
    }
    const age = (group: Item[]) => Math.max(...group.map((q) => seen.get(q.id) ?? 0));
    const list = [...groups.values()];
    const order = shuffled(list.length, random)
      .map((i) => list[i]!)
      .sort((a, b) => age(a) - age(b));
    let left = pick.count;
    // Whole passages first; then, if some places stay empty, a part of one.
    const rest: Item[][] = [];
    for (const group of order) {
      if (group.length <= left) {
        chosen.push(...group);
        left -= group.length;
      } else rest.push(group);
    }
    for (const group of rest) {
      if (!left) break;
      const part = group.slice(0, left);
      chosen.push(...part);
      left -= part.length;
    }
  }
  chosen.forEach((q) => taken.add(q.id));
  const blocks = new Map<string, Item[]>();
  for (const q of chosen)
    blocks.set(q.passage ?? q.id, [...(blocks.get(q.passage ?? q.id) ?? []), q]);
  const list = [...blocks.values()];
  return shuffled(list.length, random).flatMap((i) => list[i]!.map((q) => q.id));
}

export function begin(
  exam: Exam,
  questions: Item[],
  topicOf: Map<string, string>,
  state: State,
  now = Date.now(),
  random = Math.random
): Running {
  const seen = lastSeen(state);
  const taken = new Set<string>();
  return {
    exam: exam.id,
    begun: now,
    section: 0,
    questions: exam.sections.map((section) =>
      choose(section, questions, topicOf, seen, taken, random)
    ),
    ends: now + exam.sections[0]!.minutes * 60_000,
    resting: false,
    given: {},
    flags: [],
  };
}

/** The next section, or the break before it; null when the exam is over. */
export function advance(running: Running, exam: Exam, now = Date.now()): Running | null {
  const section = exam.sections[running.section]!;
  if (!running.resting && section.break && exam.sections[running.section + 1])
    return { ...running, resting: true, ends: now + section.break * 60_000 };
  const next = exam.sections[running.section + 1];
  if (!next) return null;
  return {
    ...running,
    section: running.section + 1,
    resting: false,
    ends: now + next.minutes * 60_000,
  };
}

export function finish(
  running: Running,
  questions: Map<string, Pick<Question, 'options' | 'accept' | 'anyCase'>>,
  now = Date.now()
): ExamResult {
  const marks: Record<string, boolean> = {};
  for (const id of running.questions.flat())
    marks[id] = isRight(questions.get(id) ?? {}, running.given[id]);
  return { exam: running.exam, at: now, seconds: Math.round((now - running.begun) / 1000), marks };
}

export function score(result: ExamResult) {
  const marks = Object.values(result.marks);
  const right = marks.filter(Boolean).length;
  return { right, of: marks.length, share: marks.length ? right / marks.length : 0 };
}

export function clock(milliseconds: number): string {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const two = (n: number) => String(n).padStart(2, '0');
  return hours
    ? `${hours}:${two(minutes)}:${two(seconds % 60)}`
    : `${minutes}:${two(seconds % 60)}`;
}
