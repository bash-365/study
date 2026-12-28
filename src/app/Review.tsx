import { useState } from 'react';
import type { DataQuestion } from '../course/data';
import { due } from '../lib/review';
import { type App, plural, useStudy } from './context';
import { Ended, Session } from './Session';

export function Review({ app }: { app: App }) {
  const state = useStudy(app);
  const [round, setRound] = useState<DataQuestion[] | null>(null);
  const [end, setEnd] = useState<{ right: number; of: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const known = Object.keys(state.cards).filter((id) => app.question.has(id));
  const waiting = due(state, now).filter((id) => app.question.has(id));
  if (round && end)
    return (
      <Ended {...end}>
        <button
          type="button"
          className="primary"
          onClick={() => {
            setNow(Date.now());
            setRound(null);
            setEnd(null);
          }}
        >
          Back to the review
        </button>
      </Ended>
    );
  if (round)
    return (
      <Session
        app={app}
        questions={round}
        where="review"
        onEnd={(right, of) => setEnd({ right, of })}
      />
    );
  const next = known
    .map((id) => state.cards[id]!.due)
    .filter((at) => at > now)
    .sort((a, b) => a - b)[0];
  return (
    <section>
      <p>
        A question you miss comes back after a day, and then later and later while you get it right.
        That is when repeating helps most.
      </p>
      {waiting.length ? (
        <p className="actions">
          <button
            type="button"
            className="primary"
            onClick={() => setRound(waiting.slice(0, 20).map((id) => app.question.get(id)!))}
          >
            Review {plural(Math.min(20, waiting.length), 'question')}
          </button>
          {waiting.length > 20 && <span className="quiet">{waiting.length} are due</span>}
        </p>
      ) : (
        <p className="empty">
          Nothing is due.
          {next ? (
            <>
              {' '}
              The next one comes back on{' '}
              {new Date(next).toLocaleDateString(undefined, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
              .
            </>
          ) : (
            <>
              {' '}
              Miss a question in <a href={`${app.root}practice/index.html`}>practice</a> or in an
              exam, and it turns up here.
            </>
          )}
        </p>
      )}
      {!!known.length && (
        <p className="quiet">{plural(known.length, 'question')} in your review.</p>
      )}
    </section>
  );
}
