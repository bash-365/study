// What law-ai's first static LSAT site stored, so that nobody loses their history when it moves here.
// The keys are those of bamr87/law-ai lsat-static/lib/{progress,deviceState}.ts.
import type { Answer, State } from './store';

/** Where the fragments of the first LSAT site lead now: they are in links that people have shared. */
export function lsatStaticAddress(fragment: string): string | null {
  const name = fragment.replace(/^#/, '');
  const [, kind, id] = /^(article|catalog)-([A-Za-z0-9._-]+)$/i.exec(name) ?? [];
  if (id)
    return kind!.toLowerCase() === 'article' ? `guide/${id}.html` : `concepts/index.html#${id}`;
  const topic = /^(lr|rc|lg)$/i.exec(name);
  if (topic) return `practice/index.html?topic=${topic[1]!.toUpperCase()}`;
  return (
    (
      {
        writing: 'writing/index.html',
        library: 'guide/index.html',
        stats: 'progress/index.html',
      } as Record<string, string>
    )[name.toLowerCase()] ?? null
  );
}

export function fromLsatStatic(storage: Storage): State | null {
  const read = (key: string): unknown => {
    try {
      return JSON.parse(storage.getItem(key) ?? 'null');
    } catch {
      return null;
    }
  };
  const old = read('lsat-practice.attempts.v1');
  const answers: Answer[] = (Array.isArray(old) ? old : [])
    .filter(
      (a) =>
        typeof a?.qid === 'string' && typeof a?.correct === 'boolean' && typeof a?.ts === 'number'
    )
    .map((a) => ({ q: a.qid, ok: a.correct, at: a.ts, in: 'practice' as const }));
  const articles = read('lsat-library-read');
  const now = Date.now();
  const lessons = Object.fromEntries(
    (Array.isArray(articles) ? articles : [])
      .filter((id) => typeof id === 'string')
      .map((id) => [id, now])
  );
  const essays: State['essays'] = {};
  for (let i = 0; i < storage.length; i++) {
    const match = /^lsat-writing:draft:(.+)$/.exec(storage.key(i) ?? '');
    const text = match && storage.getItem(match[0]);
    if (match && text)
      essays[match[1]!] = {
        text,
        ...(storage.getItem(`lsat-writing:submitted:${match[1]}`) ? { handed: now } : {}),
      };
  }
  if (!answers.length && !Object.keys(lessons).length && !Object.keys(essays).length) return null;
  return { v: 1, answers, cards: {}, read: lessons, labs: {}, exams: [], running: null, essays };
}
