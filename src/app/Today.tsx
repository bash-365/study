// The home page's first question: what now?
import { useState } from 'react';
import { due } from '../lib/review';
import { dayOf, goalOf, parts, plan, standing, together, wanted } from '../lib/progress';
import type { State } from '../lib/store';
import { type App, label, percent, plural, useStudy } from './context';

export function Today({ app }: { app: App }) {
  const state = useStudy(app);
  const [now] = useState(() => Date.now());
  const { days, next, daily, lessons, questions, labs } = plan(app.data, state, now);
  const waiting = due(state, now).filter((id) => app.question.has(id)).length;
  const goal = goalOf(app.data, state);
  const want = wanted(app.data, state);
  const share = together([...standing(app.data, state).values()].filter((s) => want(s.id)));
  const begun = state.answers.length > 0 || Object.keys(state.read).length > 0;
  const running = state.running && app.data.exams.find((e) => e.id === state.running!.exam);
  const choose = (id: string) =>
    app.store.set(({ goal: _, ...s }) =>
      // A day that was there before the first choice was meant for this exam.
      id ? { ...s, goal: id, days: s.days ?? (s.day ? { [id]: s.day } : {}) } : s
    );
  const setDay = (day: string) =>
    app.store.set((s): State => {
      if (!goal) {
        const { day: _, ...rest } = s;
        return day ? { ...rest, day } : rest;
      }
      const { [goal.id]: _, ...rest } = s.days ?? {};
      return { ...s, days: day ? { ...rest, [goal.id]: day } : rest };
    });
  return (
    <section className="today" aria-labelledby="today">
      <h2 id="today">{begun ? 'Go on' : 'Where to begin'}</h2>
      <ul>
        {running && (
          <li>
            <a href={`exams/${running.id}.html`}>
              <strong>Back to your exam</strong>
              <span className="quiet">{running.title} is still open</span>
            </a>
          </li>
        )}
        {waiting > 0 && (
          <li>
            <a href="review/index.html">
              <strong>Review {plural(waiting, 'question')}</strong>
              <span className="quiet">You missed them, and they are due</span>
            </a>
          </li>
        )}
        {next && (
          <li>
            <a href={next.href}>
              <strong>{label(next)}</strong>
              <span className="quiet">{begun ? 'Your next lesson' : 'The first lesson'}</span>
            </a>
          </li>
        )}
        {begun && questions > 0 && (
          <li>
            <a href="practice/index.html">
              <strong>Practise</strong>
              <span className="quiet">{plural(questions, 'question')} not right yet</span>
            </a>
          </li>
        )}
        {!next && !!app.data.exams.length && (
          <li>
            <a href={goal ? `exams/${goal.id}.html` : 'exams/index.html'}>
              <strong>Take a mock exam</strong>
              <span className="quiet">
                You have read every lesson{goal ? ` for ${goal.title}` : ''}
              </span>
            </a>
          </li>
        )}
      </ul>
      {begun && (
        <p className="overall">
          <span className="meter" aria-hidden="true">
            <i style={{ width: percent(share) }} />
          </span>
          <span>
            {percent(share)} of {goal ? goal.title : 'the course'}, counted by weight
          </span>
        </p>
      )}
      <form className="day">
        {parts(app.data).size > 0 && (
          <label>
            You prepare for{' '}
            <select value={goal?.id ?? ''} onChange={(e) => choose(e.target.value)}>
              <option value="">{app.data.exams.length === 2 ? 'Both exams' : 'All exams'}</option>
              {app.data.exams.map((exam) => (
                <option key={exam.id} value={exam.id}>
                  {exam.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          The day of your exam{' '}
          <input
            type="date"
            value={dayOf(app.data, state) ?? ''}
            onChange={(e) => setDay(e.target.value)}
          />
        </label>
        {daily && (
          <p role="status">
            {plural(days!, 'day')} left. That is about{' '}
            {[
              lessons && plural(daily.lessons, 'lesson'),
              questions && plural(daily.questions, 'question'),
              labs && plural(daily.labs, 'lab'),
            ]
              .filter(Boolean)
              .join(', ') || 'nothing new'}{' '}
            a day.
          </p>
        )}
        {days !== null && days <= 0 && (
          <p role="status">{days === 0 ? 'It is today. Good luck!' : 'That day has passed.'}</p>
        )}
      </form>
    </section>
  );
}
