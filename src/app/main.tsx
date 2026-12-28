import '../styles/tokens.css';
import '../styles/study.css';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Data } from '../course/data';
import { lsatStaticAddress } from '../lib/legacy';
import { due } from '../lib/review';
import { standing, together } from '../lib/progress';
import { score } from '../lib/exam';
import { createStore } from '../lib/store';
import { type App, createApp, percent } from './context';
import { ExamRoom } from './ExamRoom';
import { Practice } from './Practice';
import { Progress } from './Progress';
import { Review } from './Review';
import { LabTools, LessonTools, Search, Theme } from './small';
import { Today } from './Today';
import { Writing } from './Writing';

const PARTS: Record<string, (app: App, props: { id: string }) => ReactNode> = {
  today: (app) => <Today app={app} />,
  practice: (app) => <Practice app={app} />,
  review: (app) => <Review app={app} />,
  progress: (app) => <Progress app={app} />,
  writing: (app) => <Writing app={app} />,
  exam: (app, { id }) => <ExamRoom app={app} id={id} />,
  lesson: (app, { id }) => <LessonTools app={app} id={id} />,
  lab: (app, { id }) => <LabTools app={app} id={id} />,
  search: (app) => <Search root={app.root} />,
  theme: () => <Theme />,
};

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Ticks, meters and the number of due questions, in pages that are otherwise static. */
function mark(app: App) {
  const state = app.store.get();
  const each = (name: string, act: (el: HTMLElement, id: string) => void) =>
    document
      .querySelectorAll<HTMLElement>(`[data-${name}]`)
      .forEach((el) => act(el, el.dataset[name] ?? ''));
  const all = standing(app.data, state);
  const done = (el: HTMLElement, is: boolean, word: string) => {
    el.classList.toggle('is-done', is);
    if (is) el.setAttribute('aria-description', word);
    else el.removeAttribute('aria-description');
  };
  each('lesson', (el, id) => done(el, !!state.read[id], 'read'));
  each('lab', (el, id) => done(el, !!state.labs[id], 'done'));
  each('topic', (el, id) =>
    el.style.setProperty(
      '--share',
      percent(
        together(app.data.objectives.filter((o) => o.topic === id).map((o) => all.get(o.id)!))
      )
    )
  );
  each('exam', (el, id) => {
    const mine = state.exams.filter((e) => e.exam === id);
    el.textContent = mine.length
      ? `Taken ${mine.length === 1 ? 'once' : `${mine.length} times`}, best ${percent(Math.max(...mine.map((e) => score(e).share)))}`
      : '';
  });
  const waiting = due(state).filter((id) => app.question.has(id)).length;
  each('due', (el) => {
    el.textContent = waiting ? String(waiting) : '';
    if (waiting) el.setAttribute('aria-label', `, ${waiting} due`);
    else el.removeAttribute('aria-label');
  });
}

/** Commands can be copied with one click, where the browser allows it. */
function copyable() {
  if (!navigator.clipboard) return;
  document.querySelectorAll<HTMLElement>('.prose pre, pre[data-copy]').forEach((pre) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'copy';
    button.textContent = 'Copy';
    button.onclick = () =>
      void navigator.clipboard.writeText(pre.querySelector('code')?.textContent ?? '').then(() => {
        button.textContent = 'Copied';
        setTimeout(() => (button.textContent = 'Copy'), 1500);
      });
    const box = document.createElement('div');
    box.className = 'code-box';
    pre.replaceWith(box);
    box.append(pre, button);
  });
}

const data = (globalThis as unknown as { __course: Data }).__course;
const app = createApp(data, createStore(data, storage()), document.body.dataset.root ?? '');
document.querySelectorAll<HTMLElement>('[data-island]').forEach((el) => {
  const part = PARTS[el.dataset.island ?? ''];
  if (part)
    createRoot(el).render(part(app, JSON.parse(el.dataset.props ?? '{}') as { id: string }));
});
const moved = data.legacy === 'lsat-static' && !app.root && lsatStaticAddress(window.location.hash);
if (moved) window.location.replace(moved);
mark(app);
app.store.subscribe(() => mark(app));
copyable();
// On a phone the row of tabs is wider than the screen.
const tabs = document.querySelector<HTMLElement>('.bar nav');
const tab = tabs?.querySelector<HTMLElement>('[aria-current]');
if (tabs && tab)
  tabs.scrollLeft = tab.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - tab.offsetWidth) / 2;
