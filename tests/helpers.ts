import { readFileSync } from 'node:fs';
import type { Course } from '../src/course/types';

export const tiny = (): Course => JSON.parse(readFileSync('examples/tiny.json', 'utf8')) as Course;

/** The example with an exam for each topic, as a certification with two exams has them. */
export function twoExams(): Course {
  const course = tiny();
  course.exams = [
    {
      id: 'one',
      title: 'Exam one',
      sections: [
        {
          title: 'Files',
          minutes: 5,
          pick: [
            { objective: '1.1', count: 3 },
            { objective: '1.2', count: 1 },
          ],
        },
      ],
    },
    {
      id: 'two',
      title: 'Exam two',
      sections: [{ title: 'Reasoning', minutes: 4, pick: [{ topic: 'reasoning', count: 2 }] }],
    },
  ];
  return course;
}

/** The same numbers every time. */
export function dice(seed = 1): () => number {
  let h = seed;
  return () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return h / 4294967296;
  };
}

export class Memory implements Storage {
  [key: string]: unknown;
  #items = new Map<string, string>();
  constructor(items: Record<string, string> = {}) {
    for (const [key, value] of Object.entries(items)) this.#items.set(key, value);
  }
  get length() {
    return this.#items.size;
  }
  key = (i: number) => [...this.#items.keys()][i] ?? null;
  getItem = (key: string) => this.#items.get(key) ?? null;
  setItem = (key: string, value: string) => void this.#items.set(key, value);
  removeItem = (key: string) => void this.#items.delete(key);
  clear = () => this.#items.clear();
}
