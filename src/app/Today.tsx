// The home page's first question: what now?
import { useState } from 'react';
import { due } from '../lib/review';
import { plan, standing, together } from '../lib/progress';
import { type App, label, percent, plural, useStudy } from './context';

export function Today({ app }: { app: App }) {
  const state = useStudy(app);
  const [now] = useState(() => Date.now());
  const { days, next, daily, lessons, questions, labs } = plan(app.data, state, now);
  const waiting = due(state, now).filter((id) => app.question.has(id)).length;
  const share = together([...standing(app.data, state).values()]);
  const begun = state.answers.length > 0 || Object.keys(state.read).length > 0;
  const running = state.running && app.data.exams.find((e) => e.id === state.running!.exam);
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
            <a href="exams/index.html">
              <strong>Take a mock exam</strong>
              <span className="quiet">You have read every lesson</span>
            </a>
          </li>
        )}
      </ul>
      {begun && (
        <p className="overall">
          <span className="meter" aria-hidden="true">
            <i style={{ width: percent(share) }} />
          </span>
          <span>{percent(share)} of the course, counted by weight</span>
        </p>
      )}
      <form className="day">
        <label>
          The day of your exam{' '}
          <input
            type="date"
            value={state.day ?? ''}
            onChange={(e) =>
              app.store.set(({ day: _, ...s }) =>
                e.target.value ? { ...s, day: e.target.value } : s
              )
            }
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
