import { readFileSync } from 'node:fs';
import type { Course } from '../src/course/types';

export const tiny = (): Course => JSON.parse(readFileSync('examples/tiny.json', 'utf8')) as Course;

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
