import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Exam } from '../course/types';
import { advance, begin, clock, finish, score } from '../lib/exam';
import { answered, ordered } from '../lib/mark';
import { record } from '../lib/review';
import type { Answer, ExamResult, Running } from '../lib/store';
import { type App, percent, plural, useStudy } from './context';
import { useKeys } from './keys';
import { QuestionCard } from './QuestionCard';

export function ExamRoom({ app, id }: { app: App; id: string }) {
  const state = useStudy(app);
  const exam = app.data.exams.find((e) => e.id === id)!;
  const [result, setResult] = useState<{ result: ExamResult; running: Running } | null>(null);
  const running = state.running;
  // A course can change while an exam is open: one whose questions are gone cannot go on.
  const usable =
    running &&
    app.data.exams.some((e) => e.id === running.exam) &&
    running.questions.flat().every((q) => app.question.has(q));

  const end = useCallback(
    (from: Running) => {
      const done = finish(from, app.question);
      const answers: Answer[] = Object.entries(done.marks).map(([q, ok]) => ({
        q,
        ok,
        at: done.at,
        in: 'exam',
      }));
      app.store.set((s) => record({ ...s, running: null, exams: [...s.exams, done] }, answers));
      setResult({ result: done, running: from });
      window.scrollTo?.(0, 0);
    },
    [app]
  );

  if (result) return <Result app={app} exam={exam} {...result} onAgain={() => setResult(null)} />;
  if (usable && running.exam === id)
    return <Sitting key={running.begun} app={app} exam={exam} running={running} onEnd={end} />;

  const total = exam.sections.flatMap((s) => s.pick).reduce((sum, p) => sum + p.count, 0);
  const before = state.exams.filter((e) => e.exam === id);
  const start = () =>
    app.store.set((s) => ({ ...s, running: begin(exam, app.data.questions, app.topicOf, s) }));
  return (
    <section>
      <ul className="facts-list">
        {exam.sections.map((s, i) => (
          <li key={i}>
            <strong>{s.title}</strong>{' '}
            {plural(
              s.pick.reduce((sum, p) => sum + p.count, 0),
              'question'
            )}{' '}
            in {s.minutes} minutes{s.break ? `, then ${s.break} minutes of rest` : ''}
          </li>
        ))}
      </ul>
      <p>
        You see no answers until the end. The clock goes on if you close the page, and you can come
        back to the exam while there is time.
      </p>
      {usable ? (
        <p>
          An exam is open:{' '}
          <a href={`${running.exam}.html`}>
            {app.data.exams.find((e) => e.id === running.exam)!.title}
          </a>
          .{' '}
          <button type="button" onClick={() => app.store.set((s) => ({ ...s, running: null }))}>
            Give it up
          </button>
        </p>
      ) : (
        <p className="actions">
          <button type="button" className="primary" onClick={start}>
            Start: {plural(total, 'question')}
          </button>
        </p>
      )}
      {!!before.length && (
        <>
          <h2>Your results</h2>
          <History results={before} />
        </>
      )}
    </section>
  );
}

export function History({
  results,
  name,
}: {
  results: ExamResult[];
  name?: (exam: string) => string;
}) {
  return (
    <div className="table" tabIndex={0} role="group" aria-label="Results">
      <table>
        <thead>
          <tr>
            <th>Day</th>
            {name && <th>Exam</th>}
            <th>Right</th>
            <th>Share</th>
            <th>Time</th>
          </tr>
        </thead>
        <tbody>
          {[...results].reverse().map((r) => {
            const s = score(r);
            return (
              <tr key={r.at}>
                <td>{new Date(r.at).toLocaleDateString()}</td>
                {name && <td>{name(r.exam)}</td>}
                <td>
                  {s.right} of {s.of}
                </td>
                <td>{percent(s.share)}</td>
                <td>{clock(r.seconds * 1000)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Sitting({
  app,
  exam,
  running,
  onEnd,
}: {
  app: App;
  exam: Exam;
  running: Running;
  onEnd: (running: Running) => void;
}) {
  const [at, setAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [moved, setMoved] = useState(false);
  const [sure, setSure] = useState(false);
  const section = exam.sections[running.section]!;
  const ids = running.questions[running.section]!;
  const question = app.question.get(ids[Math.min(at, ids.length - 1)]!)!;
  const orders = useMemo(
    () =>
      new Map(
        running.questions
          .flat()
          .map((q) => [q, ordered(app.question.get(q)!, seeded(running.begun, q))])
      ),
    [app, running.begun, running.questions]
  );

  const forward = useCallback(() => {
    const next = advance(running, exam);
    if (!next) return onEnd(running);
    app.store.set((s) => ({ ...s, running: next }));
    if (!next.resting) setAt(0);
    setSure(false);
  }, [app, exam, onEnd, running]);
  useEffect(() => {
    const timer = window.setInterval(() => {
      const time = Date.now();
      setNow(time);
      if (time < running.ends) return;
      // Whoever comes back long after the end finds the exam handed in, and no rows of empty sections.
      if (time - running.ends > 6 * 3_600_000) onEnd(running);
      else forward();
    }, 500);
    return () => window.clearInterval(timer);
  }, [forward, onEnd, running]);
  const left = running.ends - now;

  const change = (part: Partial<Running>) =>
    app.store.set((s) => (s.running ? { ...s, running: { ...s.running, ...part } } : s));
  const go = (to: number) => {
    if (to < 0 || to >= ids.length) return;
    setMoved(true);
    setAt(to);
  };
  const flagged = running.flags.includes(question.id);
  const flag = () =>
    change({
      flags: flagged
        ? running.flags.filter((f) => f !== question.id)
        : [...running.flags, question.id],
    });
  useKeys(
    running.resting || sure
      ? {}
      : {
          n: () => go(at + 1),
          p: () => go(at - 1),
          ArrowRight: () => go(at + 1),
          ArrowLeft: () => go(at - 1),
          f: flag,
        }
  );

  if (running.resting) {
    return (
      <section className="ended">
        <h2>Rest</h2>
        <p className="clock">{clock(left)}</p>
        <p>The next section begins by itself.</p>
        <p className="actions">
          <button type="button" className="primary" onClick={forward}>
            Begin it now
          </button>
        </p>
      </section>
    );
  }
  const open = ids.filter((q) => !answered(app.question.get(q)!, running.given[q])).length;
  const last = running.section === exam.sections.length - 1;
  return (
    <section className="exam" aria-label={section.title}>
      <div className="exam-bar">
        <span>
          {exam.sections.length > 1 &&
            `Section ${running.section + 1} of ${exam.sections.length}: `}
          {section.title}
        </span>
        <span
          className={`clock${left < 300_000 ? ' late' : ''}`}
          role="timer"
          aria-label="Time left"
        >
          {clock(left)}
        </span>
        <button type="button" onClick={() => setSure(true)}>
          {last ? 'Hand in' : 'End this section'}
        </button>
      </div>
      {left < 300_000 && (
        <p className="hidden" role="status">
          Less than five minutes left.
        </p>
      )}
      {sure ? (
        <section className="ended">
          <h2 tabIndex={-1} ref={(el) => el?.focus()}>
            {last ? 'Hand it in?' : 'End this section?'}
          </h2>
          <p>
            {open
              ? `${plural(open, 'question')} without an answer ${open === 1 ? 'counts' : 'count'} as wrong.`
              : 'Every question has an answer.'}
            {running.flags.filter((f) => ids.includes(f)).length
              ? ` ${plural(running.flags.filter((f) => ids.includes(f)).length, 'question is', 'questions are')} flagged.`
              : ''}
          </p>
          <p className="actions">
            <button type="button" className="primary" onClick={forward}>
              {last ? 'Hand in' : 'End the section'}
            </button>
            <button type="button" onClick={() => setSure(false)}>
              Go back
            </button>
          </p>
        </section>
      ) : (
        <>
          <QuestionCard
            key={question.id}
            app={app}
            question={question}
            order={orders.get(question.id)!}
            given={running.given[question.id]}
            shown={false}
            focus={moved}
            hideObjective
            place={`Question ${at + 1} of ${ids.length}`}
            onGive={(value) => change({ given: { ...running.given, [question.id]: value } })}
            onEnter={() => go(at + 1)}
          />
          <div className="controls">
            <button type="button" onClick={() => go(at - 1)} disabled={!at}>
              Back
            </button>
            <button
              type="button"
              className="primary"
              onClick={() => (at + 1 < ids.length ? go(at + 1) : setSure(true))}
            >
              {at + 1 < ids.length ? 'Next' : 'To the end'}
            </button>
            <button type="button" aria-pressed={flagged} onClick={flag}>
              {flagged ? 'Flagged' : 'Flag'}
            </button>
          </div>
          <ol className="palette" aria-label="Questions of this section">
            {ids.map((q, i) => {
              const has = answered(app.question.get(q)!, running.given[q]);
              const mark = running.flags.includes(q);
              return (
                <li key={q}>
                  <button
                    type="button"
                    className={`${has ? 'has' : ''}${mark ? ' flag' : ''}`}
                    aria-current={i === at ? 'true' : undefined}
                    aria-label={`Question ${i + 1}, ${has ? 'answered' : 'open'}${mark ? ', flagged' : ''}`}
                    onClick={() => go(i)}
                  >
                    {i + 1}
                  </button>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}

/** The same order of options after a reload of the page. */
function seeded(begun: number, id: string): () => number {
  let h = begun >>> 0;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function Result({
  app,
  exam,
  result,
  running,
  onAgain,
}: {
  app: App;
  exam: Exam;
  result: ExamResult;
  running: Running;
  onAgain: () => void;
}) {
  const [which, setWhich] = useState<'missed' | 'all'>('missed');
  const s = score(result);
  const rows = app.data.topics
    .map((topic) => {
      const mine = Object.entries(result.marks).filter(
        ([q]) => app.topicOf.get(app.question.get(q)!.objective) === topic.id
      );
      return { topic, of: mine.length, right: mine.filter(([, ok]) => ok).length };
    })
    .filter((row) => row.of);
  const list = running.questions.flat().filter((q) => which === 'all' || !result.marks[q]);
  return (
    <section className="result">
      <h2 tabIndex={-1} ref={(el) => el?.focus()}>
        {s.right} of {s.of} right, {percent(s.share)}
      </h2>
      <p>
        You took {clock(result.seconds * 1000)}. This share is not an official score: the real exam
        weighs its questions in its own way.
      </p>
      <ul className="bars">
        {rows.map(({ topic, of, right }) => (
          <li key={topic.id}>
            <span>
              {topic.code} {topic.title}
            </span>
            <span className="meter" aria-hidden="true">
              <i style={{ width: percent(right / of) }} />
            </span>
            <span>
              {right} of {of}
            </span>
          </li>
        ))}
      </ul>
      <p className="actions">
        <button type="button" onClick={onAgain}>
          Another exam
        </button>
        <a className="button" href={`${app.root}progress/index.html`}>
          Progress
        </a>
      </p>
      <h2>{which === 'missed' ? 'What went wrong' : 'All questions'}</h2>
      <p>
        <button type="button" onClick={() => setWhich(which === 'missed' ? 'all' : 'missed')}>
          {which === 'missed' ? 'Show all questions' : 'Show only the missed ones'}
        </button>
      </p>
      {!list.length && <p className="empty">Nothing. Every answer was right.</p>}
      {list.map((q) => (
        <QuestionCard
          key={q}
          app={app}
          question={app.question.get(q)!}
          order={app.question.get(q)!.options?.map((_, i) => i) ?? []}
          given={running.given[q]}
          shown
          onGive={() => {}}
          place={`${exam.sections.length > 1 ? `Section ${running.questions.findIndex((x) => x.includes(q)) + 1}, q` : 'Q'}uestion ${running.questions.find((x) => x.includes(q))!.indexOf(q) + 1}`}
        />
      ))}
    </section>
  );
}
