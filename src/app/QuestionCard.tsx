import { useEffect, useId, useRef } from 'react';
import type { DataQuestion } from '../course/data';
import { answered, isRight, letter, rightOptions } from '../lib/mark';
import type { Given } from '../lib/store';
import { type App, label } from './context';
import { Html } from './Html';
import { useKeys } from './keys';

const NUMBERS = ['', 'one', 'two', 'three', 'four', 'five'];

interface Props {
  app: App;
  question: DataQuestion;
  order: number[];
  given: Given | undefined;
  onGive: (given: Given) => void;
  /** True once the answer is in: right and wrong are shown, with the explanation. */
  shown: boolean;
  /** Where the question stands: "3 of 20". */
  place?: string;
  /** Moves the focus here when the question changes by a key or a button. */
  focus?: boolean;
  onEnter?: () => void;
  hideObjective?: boolean;
}

export function QuestionCard({
  app,
  question,
  order,
  given,
  onGive,
  shown,
  place,
  focus,
  onEnter,
  hideObjective,
}: Props) {
  const id = useId();
  const ref = useRef<HTMLElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const right = rightOptions(question);
  const many = right.length > 1;
  const chosen = Array.isArray(given) ? given : [];
  const good = shown && isRight(question, given);
  const objective = app.data.objectives.find((o) => o.id === question.objective);
  const passage = question.passage ? app.data.passages[question.passage] : undefined;

  useEffect(() => {
    if (!focus) return;
    ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView?.({ block: 'nearest' });
  }, [focus, question.id]);

  const choose = (option: number) => {
    if (shown) return;
    if (!many) return onGive([option]);
    if (chosen.includes(option)) return onGive(chosen.filter((o) => o !== option));
    // One more than asked for replaces the oldest choice.
    onGive([...chosen, option].slice(-right.length));
  };
  useKeys({
    ...Object.fromEntries(
      (question.options ? order : []).flatMap((option, i) => [
        [letter(i).toLowerCase(), () => choose(option)],
        [String(i + 1), () => choose(option)],
      ])
    ),
    ...(onEnter ? { Enter: onEnter } : {}),
    ...(question.accept && !shown ? { i: () => field.current?.focus() } : {}),
  });

  return (
    <article
      className={`question${passage ? ' with-passage' : ''}`}
      ref={ref}
      tabIndex={-1}
      aria-labelledby={`${id}-ask`}
    >
      {passage && (
        <section className="passage" tabIndex={0} aria-label={passage.title}>
          <h3>{passage.title}</h3>
          <Html html={passage.body} className="prose" />
        </section>
      )}
      <div>
        <p className="question-head">
          {place && <span>{place}</span>}
          {!hideObjective && objective && <span className="quiet">{label(objective)}</span>}
          {question.level && !hideObjective && <span className="quiet">{question.level}</span>}
        </p>
        <Html id={`${id}-ask`} html={question.ask} className="ask prose" />
        {question.options ? (
          <fieldset className="options" aria-labelledby={`${id}-ask`}>
            {many && <p className="quiet">Choose {NUMBERS[right.length] ?? right.length}.</p>}
            {order.map((option, i) => {
              const is = question.options![option]!;
              const mine = chosen.includes(option);
              const verdict = !shown ? '' : is.right ? 'right' : mine ? 'wrong' : '';
              return (
                <label key={option} className={`option ${verdict}${mine ? ' mine' : ''}`}>
                  <input
                    type={many ? 'checkbox' : 'radio'}
                    name={id}
                    checked={mine}
                    disabled={shown}
                    onChange={() => choose(option)}
                  />
                  <span className="letter" aria-hidden="true">
                    {letter(i)}
                  </span>
                  <Html inline html={is.text} />
                  {verdict && (
                    <span className="verdict">
                      {is.right
                        ? mine
                          ? 'Right, and your answer'
                          : 'Right answer'
                        : 'Your answer'}
                    </span>
                  )}
                </label>
              );
            })}
          </fieldset>
        ) : (
          <form
            className="typed"
            onSubmit={(event) => {
              event.preventDefault();
              if (answered(question, given)) onEnter?.();
            }}
          >
            <label htmlFor={`${id}-field`}>Type the answer</label>
            <input
              id={`${id}-field`}
              ref={field}
              type="text"
              value={typeof given === 'string' ? given : ''}
              readOnly={shown}
              onChange={(event) => onGive(event.target.value)}
              className={shown ? (good ? 'right' : 'wrong') : ''}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
          </form>
        )}
        <div aria-live="polite">
          {shown && (
            <div className={`why ${good ? 'good' : 'bad'}`}>
              <p className="why-title">
                {good
                  ? 'Right.'
                  : given === undefined || !answered(question, given)
                    ? 'No answer.'
                    : 'Not right.'}
                {question.accept && !good && (
                  <>
                    {' '}
                    Accepted:{' '}
                    {question.accept.map((a, i) => (
                      <span key={a}>
                        {i ? ' or ' : ' '}
                        <code>{a}</code>
                      </span>
                    ))}
                  </>
                )}
              </p>
              <Html html={question.why} order={order} className="prose" />
              {question.note && <Html html={question.note} order={order} className="prose quiet" />}
              {!!question.concepts.length && (
                <p className="quiet">
                  Concepts:{' '}
                  {question.concepts.map((c, i) => {
                    const concept = app.data.concepts.find((x) => x.id === c);
                    return concept ? (
                      <span key={c}>
                        {i ? ', ' : ''}
                        <a href={app.root + concept.href}>{concept.title}</a>
                      </span>
                    ) : null;
                  })}
                </p>
              )}
              {question.references?.map((r) => (
                <p key={r.url} className="quiet">
                  <a href={r.url} rel="noopener">
                    {r.title}
                  </a>
                </p>
              ))}
              <Relearn app={app} question={question} />
            </div>
          )}
        </div>
        {!question.steps && !hideObjective && objective?.method && (
          <details className="reveal steps">
            <summary>How to work a question of this kind</summary>
            <Html html={objective.method} className="prose" />
          </details>
        )}
        {question.steps && (
          <Steps question={question} order={order} shown={shown} key={question.id} />
        )}
      </div>
    </article>
  );
}

function Relearn({ app, question }: { app: App; question: DataQuestion }) {
  const lessons = app.data.lessons
    .filter((l) => l.objectives.includes(question.objective))
    .slice(0, 3);
  const feedback = app.data.feedback;
  if (!lessons.length && !feedback) return null;
  return (
    <p className="quiet">
      {lessons.map((lesson, i) => (
        <span key={lesson.id}>
          {i ? ' · ' : 'Read: '}
          <a href={app.root + lesson.href}>{label(lesson)}</a>
        </span>
      ))}
      {!!lessons.length && feedback && ' · '}
      {feedback && (
        <a
          href={`${feedback}${feedback.includes('?') ? '&' : '?'}title=${encodeURIComponent(`${app.data.title}: question ${question.id}`)}`}
          rel="noopener"
        >
          Report a mistake
        </a>
      )}
    </p>
  );
}

/** The worked way, one step at a time. What gives the answer away waits for the answer. */
function Steps({
  question,
  order,
  shown,
}: {
  question: DataQuestion;
  order: number[];
  shown: boolean;
}) {
  const open = question.steps!.filter((step) => shown || !step.spoiler);
  const held = question.steps!.length - open.length;
  return (
    <details className="reveal steps">
      <summary>Work it out step by step</summary>
      <ol>
        {open.map((step) => (
          <li key={step.title}>
            <strong>{step.title}</strong>
            <Html html={step.text} order={order} className="prose" />
          </li>
        ))}
      </ol>
      {held > 0 && (
        <p className="quiet">
          {held === 1 ? 'One more step follows' : `${held} more steps follow`} once you have
          answered.
        </p>
      )}
    </details>
  );
}
