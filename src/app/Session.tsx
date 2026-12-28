// A row of questions, one at a time, each explained as soon as it is answered.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { DataQuestion } from '../course/data';
import { answered, isRight, letter, ordered } from '../lib/mark';
import { record } from '../lib/review';
import type { Answer, Given } from '../lib/store';
import { type App, plural } from './context';
import { useKeys } from './keys';
import { QuestionCard } from './QuestionCard';

export function Session({
  app,
  questions,
  where,
  onEnd,
}: {
  app: App;
  questions: DataQuestion[];
  where: Answer['in'];
  onEnd: (right: number, of: number) => void;
}) {
  const [at, setAt] = useState(0);
  const [given, setGiven] = useState<Record<string, Given>>({});
  const [shown, setShown] = useState<Record<string, boolean>>({});
  const [moved, setMoved] = useState(false);
  const orders = useMemo(() => new Map(questions.map((q) => [q.id, ordered(q)])), [questions]);
  const since = useRef(0);
  useEffect(() => {
    since.current = Date.now();
  }, [at]);
  const question = questions[at]!;
  const done = Object.keys(shown).length;
  const right = questions.filter((q) => shown[q.id] && isRight(q, given[q.id])).length;

  const submit = useCallback(() => {
    if (shown[question.id] || !answered(question, given[question.id])) return;
    const now = Date.now();
    setShown((all) => ({ ...all, [question.id]: true }));
    const answer: Answer = {
      q: question.id,
      ok: isRight(question, given[question.id]),
      at: now,
      in: where,
      seconds: Math.round((now - since.current) / 1000),
    };
    app.store.set((state) => record(state, [answer]));
  }, [app, given, question, shown, where]);
  const go = (to: number) => {
    if (to < 0) return;
    if (to >= questions.length) return onEnd(right, done);
    setMoved(true);
    setAt(to);
  };
  const enter = () => (shown[question.id] ? go(at + 1) : submit());
  useKeys({
    n: () => go(at + 1),
    p: () => go(at - 1),
    ArrowRight: () => go(at + 1),
    ArrowLeft: () => go(at - 1),
  });

  return (
    <section className="session" aria-label="Questions">
      <div
        className="track"
        role="progressbar"
        aria-label="Answered"
        aria-valuemin={0}
        aria-valuemax={questions.length}
        aria-valuenow={done}
      >
        <i style={{ width: `${(100 * done) / questions.length}%` }} />
      </div>
      <QuestionCard
        key={question.id}
        app={app}
        question={question}
        order={orders.get(question.id)!}
        given={given[question.id]}
        shown={!!shown[question.id]}
        focus={moved}
        place={`${at + 1} of ${questions.length}`}
        onGive={(value) => setGiven((all) => ({ ...all, [question.id]: value }))}
        onEnter={enter}
      />
      <div className="controls">
        <button type="button" onClick={() => go(at - 1)} disabled={!at}>
          Back
        </button>
        {shown[question.id] ? (
          <button type="button" className="primary" onClick={() => go(at + 1)}>
            {at + 1 < questions.length ? 'Next question' : 'Finish'}
          </button>
        ) : (
          <button
            type="button"
            className="primary"
            onClick={submit}
            disabled={!answered(question, given[question.id])}
          >
            Check
          </button>
        )}
        {!shown[question.id] && (
          <button type="button" onClick={() => go(at + 1)}>
            Skip
          </button>
        )}
        <span className="quiet">{done ? `${right} of ${plural(done, 'answer')} right` : ''}</span>
      </div>
      <p className="quiet keys">
        Keys:{' '}
        {question.options ? (
          <>
            <kbd>A</kbd> to <kbd>{letter(question.options.length - 1)}</kbd> choose
          </>
        ) : (
          <>
            <kbd>I</kbd> goes to the field
          </>
        )}
        , <kbd>Enter</kbd> checks and goes on, <kbd>N</kbd> and <kbd>P</kbd> move.
      </p>
    </section>
  );
}

export function Ended({
  right,
  of,
  children,
}: {
  right: number;
  of: number;
  children?: React.ReactNode;
}) {
  return (
    <section className="ended">
      <h2 tabIndex={-1} ref={(el) => el?.focus()}>
        {of ? `${right} of ${of} right` : 'Nothing answered'}
      </h2>
      <p>
        {of - right > 0
          ? `${plural(of - right, 'question')} will come back in your review, starting tomorrow.`
          : of
            ? 'Nothing to review from this round.'
            : ''}
      </p>
      <p className="actions">{children}</p>
    </section>
  );
}
