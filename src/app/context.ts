import { useSyncExternalStore } from 'react';
import type { Data, DataQuestion } from '../course/data';
import type { State, Store } from '../lib/store';

export interface App {
  data: Data;
  store: Store;
  question: Map<string, DataQuestion>;
  topicOf: Map<string, string>;
  /** Leads from the page to the top of the site: "" or "../". */
  root: string;
}

export function createApp(data: Data, store: Store, root: string): App {
  return {
    data,
    store,
    root,
    question: new Map(data.questions.map((q) => [q.id, q])),
    topicOf: new Map(data.objectives.map((o) => [o.id, o.topic])),
  };
}

export const useStudy = (app: App): State =>
  useSyncExternalStore(app.store.subscribe, app.store.get);

export const label = (item: { code?: string; title: string }) =>
  item.code ? `${item.code} ${item.title}` : item.title;
export const percent = (share: number) => `${Math.round(share * 100)}%`;
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
