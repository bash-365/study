import { useEffect, useState } from 'react';
import type { Data } from '../course/data';
import { clock } from '../lib/exam';
import { type App, plural, useStudy } from './context';
import { Html } from './Html';

export function Writing({ app }: { app: App }) {
  const [id, setId] = useState(app.data.essays[0]!.id);
  const essay = app.data.essays.find((e) => e.id === id)!;
  return (
    <>
      {app.data.essays.length > 1 && (
        <form className="chooser">
          <label>
            Task
            <select value={id} onChange={(e) => setId(e.target.value)}>
              {app.data.essays.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
            </select>
          </label>
        </form>
      )}
      <Task key={id} app={app} essay={essay} />
    </>
  );
}

function Task({ app, essay }: { app: App; essay: Data['essays'][number] }) {
  const state = useStudy(app);
  const mine = state.essays[essay.id] ?? { text: '' };
  const [ends, setEnds] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!ends) return;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [ends]);
  const change = (part: Partial<typeof mine>) =>
    app.store.set((s) => ({ ...s, essays: { ...s.essays, [essay.id]: { ...mine, ...part } } }));
  const words = mine.text.trim() ? mine.text.trim().split(/\s+/).length : 0;
  const points = Object.values(mine.points ?? {}).reduce((a, b) => a + b, 0);
  const most = essay.rubric.reduce((sum, r) => sum + Math.max(...r.levels.map((l) => l.points)), 0);
  return (
    <article className="essay">
      <h2>{essay.title}</h2>
      <Html html={essay.task} className="prose" />
      <div className="controls">
        {essay.minutes &&
          (ends ? (
            <span className={`clock${ends - now < 300_000 ? ' late' : ''}`} role="timer">
              {clock(ends - now)}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => {
                setNow(Date.now());
                setEnds(Date.now() + essay.minutes! * 60_000);
              }}
            >
              Start {essay.minutes} minutes
            </button>
          ))}
        <span className="quiet">{plural(words, 'word')}</span>
      </div>
      <label className="hidden" htmlFor="essay">
        Your text
      </label>
      <textarea
        id="essay"
        rows={16}
        value={mine.text}
        onChange={(e) => change({ text: e.target.value })}
        placeholder="Your text is kept in this browser while you write."
      />
      {!mine.handed ? (
        <p className="actions">
          <button
            type="button"
            className="primary"
            disabled={!words}
            onClick={() => change({ handed: Date.now() })}
          >
            I am done: show the rubric and the model
          </button>
        </p>
      ) : (
        <>
          <h3>Judge it yourself</h3>
          {essay.rubric.map((row, i) => (
            <fieldset key={row.title} className="rubric">
              <legend>{row.title}</legend>
              {row.levels.map((level) => (
                <label key={level.points}>
                  <input
                    type="radio"
                    name={`${essay.id}-${i}`}
                    checked={mine.points?.[i] === level.points}
                    onChange={() => change({ points: { ...mine.points, [i]: level.points } })}
                  />
                  <strong>{level.points}</strong> {level.text}
                </label>
              ))}
            </fieldset>
          ))}
          <p role="status">
            <strong>
              {points} of {most} points
            </strong>
          </p>
          {essay.model && (
            <details className="reveal">
              <summary>A model text</summary>
              <Html html={essay.model} className="prose" />
            </details>
          )}
          <p className="actions">
            <button type="button" onClick={() => change({ handed: undefined, points: {} })}>
              Go on writing
            </button>
          </p>
        </>
      )}
    </article>
  );
}
