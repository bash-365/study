// The small parts of the static pages: marks on a lesson and a lab, the theme, the search.
import { useEffect, useRef, useState } from 'react';
import { type Entry, search } from '../lib/search';
import { type App, plural, useStudy } from './context';

export function LessonTools({ app, id }: { app: App; id: string }) {
  const state = useStudy(app);
  const lesson = app.data.lessons.find((l) => l.id === id)!;
  const questions = app.data.questions.filter((q) =>
    lesson.objectives.includes(q.objective)
  ).length;
  const read = !!state.read[id];
  const toggle = () =>
    app.store.set((s) => {
      const { [id]: _, ...rest } = s.read;
      return { ...s, read: read ? rest : { ...rest, [id]: Date.now() } };
    });
  return (
    <p className="actions">
      <button
        type="button"
        aria-pressed={read}
        className={read ? 'done' : 'primary'}
        onClick={toggle}
      >
        {read ? 'Read' : 'Mark as read'}
      </button>
      {questions > 0 && (
        <a
          className="button"
          href={`${app.root}practice/index.html?lesson=${encodeURIComponent(id)}`}
        >
          Practise {plural(questions, 'question')}
        </a>
      )}
    </p>
  );
}

export function LabTools({ app, id }: { app: App; id: string }) {
  const done = !!useStudy(app).labs[id];
  const toggle = () =>
    app.store.set((s) => {
      const { [id]: _, ...rest } = s.labs;
      return { ...s, labs: done ? rest : { ...rest, [id]: Date.now() } };
    });
  return (
    <p className="actions">
      <button
        type="button"
        aria-pressed={done}
        className={done ? 'done' : 'primary'}
        onClick={toggle}
      >
        {done ? 'Done' : 'Mark as done'}
      </button>
    </p>
  );
}

export function Theme() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.bsTheme === 'dark');
  const toggle = () => {
    const next = dark ? 'light' : 'dark';
    document.documentElement.dataset.bsTheme = next;
    try {
      localStorage.setItem('study.theme', next);
    } catch {
      // The choice then lasts until the page is closed.
    }
    setDark(!dark);
  };
  return (
    <button
      type="button"
      className="icon"
      onClick={toggle}
      aria-label={dark ? 'Light colours' : 'Dark colours'}
      title={dark ? 'Light colours' : 'Dark colours'}
    >
      {dark ? '☀' : '☾'}
    </button>
  );
}

export function Search({ root }: { root: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const open = () => {
    dialog.current?.showModal();
    const global = globalThis as { __search?: Entry[] };
    if (global.__search) return setEntries(global.__search);
    // The texts are only loaded by who searches.
    const script = document.createElement('script');
    script.src = document.body.dataset.search ?? '';
    script.onload = () => setEntries(global.__search ?? []);
    document.head.append(script);
  };
  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      const typing = (event.target as HTMLElement).closest?.(
        'input[type=text], input[type=search], input[type=date], textarea, select'
      );
      if (
        (event.key === '/' && !typing) ||
        (event.key === 'k' && (event.ctrlKey || event.metaKey))
      ) {
        event.preventDefault();
        if (!dialog.current?.open) open();
      }
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);
  const hits = entries ? search(entries, query) : [];
  return (
    <>
      <button type="button" className="find" onClick={open}>
        Search <kbd>/</kbd>
      </button>
      {/* A click beside the box closes it: the dialog itself is only hit outside of its content. */}
      <dialog
        ref={dialog}
        aria-label="Search"
        onClick={(event) => event.target === dialog.current && dialog.current?.close()}
      >
        <div className="finder">
          <div className="finder-head">
            <input
              type="text"
              enterKeyHint="search"
              autoComplete="off"
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="A command, a file, an idea"
              aria-label="Search the course"
            />
            <button type="button" onClick={() => dialog.current?.close()}>
              Close
            </button>
          </div>
          <p className="hidden" role="status">
            {query && entries ? plural(hits.length, 'result') : ''}
          </p>
          <ul>
            {hits.map(({ entry, snippet }) => (
              <li key={entry.href}>
                <a href={root + entry.href} onClick={() => dialog.current?.close()}>
                  <span className="quiet">{entry.kind}</span>
                  <strong>{entry.title}</strong>
                  <span className="quiet">{snippet}</span>
                </a>
              </li>
            ))}
          </ul>
          {query && entries && !hits.length && (
            <p className="empty">Nothing holds all of these words.</p>
          )}
        </div>
      </dialog>
    </>
  );
}
