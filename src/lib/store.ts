// What a reader has done, kept on their device under one key for each course. Nothing leaves it.
import type { Course } from '../course/types';
import { fromLsatStatic } from './legacy';

export interface Answer {
  /** The question. */
  q: string;
  ok: boolean;
  /** When, in milliseconds. */
  at: number;
  /** Where it was answered. */
  in: 'practice' | 'review' | 'exam';
  seconds?: number;
}
export interface Card {
  /** Due, in milliseconds. */
  due: number;
  /** What the scheduler keeps, as it wants it back. */
  card: unknown;
}
export interface ExamResult {
  exam: string;
  at: number;
  seconds: number;
  /** Question to whether it was right. */
  marks: Record<string, boolean>;
}
/** An exam that is not finished, so that a reload does not end it. */
export interface Running {
  exam: string;
  begun: number;
  section: number;
  /** The questions of each section. */
  questions: string[][];
  /** When the section, or the break before it, ends. */
  ends: number;
  resting: boolean;
  given: Record<string, Given>;
  flags: string[];
}
/** Numbers of the chosen options, or the text typed in. */
export type Given = number[] | string;

export interface State {
  v: 1;
  answers: Answer[];
  cards: Record<string, Card>;
  read: Record<string, number>;
  labs: Record<string, number>;
  exams: ExamResult[];
  running: Running | null;
  essays: Record<string, { text: string; handed?: number; points?: Record<number, number> }>;
  /** The day of the real exam, such as 2027-03-01. */
  day?: string;
  /** In a course with several exams: the one the reader prepares for, and the day of each. */
  goal?: string;
  days?: Record<string, string>;
}

export const EMPTY: State = {
  v: 1,
  answers: [],
  cards: {},
  read: {},
  labs: {},
  exams: [],
  running: null,
  essays: {},
};
export const keyOf = (course: string) => `study.${course}`;

/** Reads what is stored, or comes from a file, and keeps only what has the right shape. */
export function parse(value: unknown): State | null {
  if (!value || typeof value !== 'object' || (value as State).v !== 1) return null;
  const from = value as Partial<Record<keyof State, unknown>>;
  const map = <T>(part: unknown, good: (item: unknown) => boolean) =>
    Object.fromEntries(
      Object.entries(part && typeof part === 'object' ? part : {}).filter(([, item]) => good(item))
    ) as Record<string, T>;
  const list = <T>(part: unknown, good: (item: T) => boolean) =>
    Array.isArray(part)
      ? (part as T[]).filter((item) => item && typeof item === 'object' && good(item))
      : [];
  const number = (item: unknown) => typeof item === 'number';
  const date = (item: unknown) => typeof item === 'string' && /^\d{4}-\d\d-\d\d$/.test(item);
  const days = map<string>(from.days, date);
  return {
    v: 1,
    answers: list<Answer>(
      from.answers,
      (a) => typeof a.q === 'string' && typeof a.ok === 'boolean' && number(a.at)
    ),
    cards: map<Card>(from.cards, (c) => number((c as Card | null)?.due)),
    read: map<number>(from.read, number),
    labs: map<number>(from.labs, number),
    exams: list<ExamResult>(
      from.exams,
      (e) => typeof e.exam === 'string' && number(e.at) && !!e.marks && typeof e.marks === 'object'
    ),
    running:
      from.running &&
      typeof from.running === 'object' &&
      Array.isArray((from.running as Running).questions)
        ? (from.running as Running)
        : null,
    essays: map(from.essays, (e) => typeof (e as { text?: unknown } | null)?.text === 'string'),
    ...(date(from.day) ? { day: from.day as string } : {}),
    ...(typeof from.goal === 'string' ? { goal: from.goal } : {}),
    ...(Object.keys(days).length ? { days } : {}),
  };
}

/** Two histories as one: nothing is lost, and nothing counted twice. */
export function merge(a: State, b: State): State {
  const newest = (x: Record<string, number>, y: Record<string, number>) => {
    const all = { ...x };
    for (const [id, at] of Object.entries(y)) all[id] = Math.min(all[id] ?? at, at);
    return all;
  };
  const once = <T>(list: T[], key: (item: T) => string) => [
    ...new Map(list.map((item) => [key(item), item])).values(),
  ];
  const cards = { ...a.cards };
  for (const [id, card] of Object.entries(b.cards))
    if (!cards[id] || card.due > cards[id].due) cards[id] = card;
  const day = a.day ?? b.day;
  const goal = a.goal ?? b.goal;
  const days = { ...b.days, ...a.days };
  return {
    v: 1,
    answers: once([...a.answers, ...b.answers], (x) => `${x.q} ${x.at}`).sort(
      (x, y) => x.at - y.at
    ),
    cards,
    read: newest(a.read, b.read),
    labs: newest(a.labs, b.labs),
    exams: once([...a.exams, ...b.exams], (x) => `${x.exam} ${x.at}`).sort((x, y) => x.at - y.at),
    running: a.running ?? b.running,
    essays: { ...b.essays, ...a.essays },
    ...(day ? { day } : {}),
    ...(goal ? { goal } : {}),
    ...(Object.keys(days).length ? { days } : {}),
  };
}

export interface Store {
  get(): State;
  set(change: (state: State) => State): void;
  subscribe(listener: () => void): () => void;
  /** False when the browser keeps nothing: private windows, or a full disk. */
  keeps(): boolean;
}

export function createStore(course: Pick<Course, 'id' | 'legacy'>, storage: Storage | null): Store {
  const key = keyOf(course.id);
  const listeners = new Set<() => void>();
  let kept = storage !== null;
  const load = (): State => {
    try {
      const raw = storage?.getItem(key);
      if (raw) return parse(JSON.parse(raw)) ?? EMPTY;
      if (storage && course.legacy === 'lsat-static') return fromLsatStatic(storage) ?? EMPTY;
    } catch {
      kept = false;
    }
    return EMPTY;
  };
  let state = load();
  const tell = () => listeners.forEach((listener) => listener());
  if (typeof window !== 'undefined') {
    // Another tab of the same course wrote something.
    window.addEventListener('storage', (event) => {
      if (event.key !== key && event.key !== null) return;
      state = load();
      tell();
    });
  }
  return {
    get: () => state,
    set(change) {
      state = change(state);
      try {
        storage?.setItem(key, JSON.stringify(state));
      } catch {
        kept = false;
      }
      tell();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    keeps: () => kept,
  };
}
