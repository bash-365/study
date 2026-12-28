import type { Data } from '../course/data';
import type { State } from './store';

/** The last answer to each question: a second try counts, the first one no longer does. */
export function latest(state: State): Map<string, boolean> {
  return new Map(state.answers.map((answer) => [answer.q, answer.ok]));
}

export interface Standing {
  id: string;
  weight: number;
  /** Questions there are, were answered, and were right at the last try. */
  of: number;
  tried: number;
  right: number;
  lessons: number;
  read: number;
  labs: number;
  done: number;
  /** 0 to 1: the mean of the share read, the share right, and the share of labs done. */
  share: number;
  state: 'new' | 'begun' | 'firm';
}

export function standing(data: Data, state: State): Map<string, Standing> {
  const last = latest(state);
  const all = new Map<string, Standing>();
  for (const objective of data.objectives) {
    const questions = data.questions.filter((q) => q.objective === objective.id);
    const lessons = data.lessons.filter((lesson) => lesson.objectives.includes(objective.id));
    const labs = data.labs.filter((lab) => lab.objective === objective.id);
    const tried = questions.filter((q) => last.has(q.id)).length;
    const right = questions.filter((q) => last.get(q.id)).length;
    const read = lessons.filter((lesson) => state.read[lesson.id]).length;
    const done = labs.filter((lab) => state.labs[lab.id]).length;
    const parts = [
      [read, lessons.length],
      [right, questions.length],
      [done, labs.length],
    ]
      .filter(([, of]) => of)
      .map(([n, of]) => n! / of!);
    const share = parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 0;
    all.set(objective.id, {
      id: objective.id,
      weight: objective.weight ?? 1,
      of: questions.length,
      tried,
      right,
      lessons: lessons.length,
      read,
      labs: labs.length,
      done,
      share,
      state:
        !tried && !read && !done
          ? 'new'
          : read === lessons.length && questions.length > 0 && right / questions.length >= 0.8
            ? 'firm'
            : 'begun',
    });
  }
  return all;
}

/** One number for several objectives, each counted by its weight. */
export function together(list: Standing[]): number {
  const weight = list.reduce((sum, s) => sum + s.weight, 0);
  if (weight) return list.reduce((sum, s) => sum + s.weight * s.share, 0) / weight;
  // Objectives that the exam no longer asks for have a progress of their own.
  return list.length ? list.reduce((sum, s) => sum + s.share, 0) / list.length : 0;
}

/** Objectives with the weight 0: material that the exam no longer asks for. */
export const extras = (data: Pick<Data, 'objectives'>) =>
  new Set(data.objectives.filter((o) => o.weight === 0).map((o) => o.id));

/** Days until the exam, and what is left for each of them. */
export function plan(data: Data, state: State, now = Date.now()) {
  const extra = extras(data);
  const lessons = data.lessons.filter(
    (lesson) =>
      !state.read[lesson.id] &&
      !(lesson.objectives.length && lesson.objectives.every((o) => extra.has(o)))
  );
  const labs = data.labs.filter((lab) => !state.labs[lab.id] && !extra.has(lab.objective));
  const last = latest(state);
  const questions = data.questions.filter((q) => !last.get(q.id) && !extra.has(q.objective));
  const days = state.day
    ? Math.ceil((new Date(`${state.day}T00:00:00`).getTime() - now) / 86_400_000)
    : null;
  const per = (n: number) => (days && days > 0 ? Math.ceil(n / days) : null);
  return {
    days,
    next: lessons[0] ?? null,
    lessons: lessons.length,
    labs: labs.length,
    questions: questions.length,
    daily:
      days && days > 0
        ? {
            lessons: per(lessons.length)!,
            labs: per(labs.length)!,
            questions: per(questions.length)!,
          }
        : null,
  };
}
