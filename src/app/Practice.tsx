import { useMemo, useState } from 'react';
import type { DataQuestion } from '../course/data';
import { shuffled } from '../lib/mark';
import { extras, goalOf, latest, parts } from '../lib/progress';
import { type App, label, useStudy } from './context';
import { Ended, Session } from './Session';

interface Filter {
  exam: string;
  topic: string;
  objective: string;
  level: string;
  answer: '' | 'choose' | 'type';
  which: 'all' | 'new' | 'missed';
  count: number;
  lesson: string;
  concept: string;
}

function fromAddress(app: App): Filter {
  const query = new URLSearchParams(window.location.search);
  const known = (list: { id: string }[], id: string | null) =>
    id && list.some((item) => item.id === id) ? id : '';
  const objective = known(app.data.objectives, query.get('objective'));
  const topic = objective
    ? app.topicOf.get(objective)!
    : known(app.data.topics, query.get('topic'));
  const lesson = known(app.data.lessons, query.get('lesson'));
  const concept = known(app.data.concepts, query.get('concept'));
  // An address that asks for something gets it, whatever exam the reader prepares for.
  const goal = topic || lesson || concept ? '' : (goalOf(app.data, app.store.get())?.id ?? '');
  const exams = app.data.exams.filter((exam) => parts(app.data).has(exam.id));
  return {
    exam: known(exams, query.get('exam')) || goal,
    objective,
    topic,
    lesson,
    concept,
    level: '',
    answer: '',
    which: 'all',
    count: 10,
  };
}

export function Practice({ app }: { app: App }) {
  const state = useStudy(app);
  const [filter, setFilter] = useState(() => fromAddress(app));
  const [round, setRound] = useState<DataQuestion[] | null>(null);
  const [end, setEnd] = useState<{ right: number; of: number } | null>(null);
  const last = useMemo(() => latest(state), [state]);
  const { data } = app;
  // Without a choice, practice keeps to what the exam asks for.
  const extra = filter.topic || filter.lesson || filter.concept ? new Set<string>() : extras(data);
  const lesson = data.lessons.find((l) => l.id === filter.lesson);
  const concept = data.concepts.find((c) => c.id === filter.concept);
  const exams = useMemo(() => parts(data), [data]);
  const scope = exams.get(filter.exam);
  const pool = data.questions.filter(
    (q) =>
      !extra.has(q.objective) &&
      (!scope || scope.has(q.objective)) &&
      (!filter.answer || (filter.answer === 'type') === Boolean(q.accept)) &&
      (!filter.topic || app.topicOf.get(q.objective) === filter.topic) &&
      (!filter.objective || q.objective === filter.objective) &&
      (!filter.level || q.level === filter.level) &&
      (!lesson || lesson.objectives.includes(q.objective)) &&
      (!concept || q.concepts.includes(concept.id)) &&
      (filter.which === 'all' ||
        (filter.which === 'new' ? !last.has(q.id) : last.get(q.id) === false))
  );
  const set = (change: Partial<Filter>) => setFilter((f) => ({ ...f, ...change }));
  const start = () => {
    // Unanswered first, then missed, then the rest. Questions about one passage stay together.
    const rank = (q: DataQuestion) => (!last.has(q.id) ? 0 : last.get(q.id) ? 2 : 1);
    const mixed = shuffled(pool.length)
      .map((i) => pool[i]!)
      .sort((a, b) => rank(a) - rank(b))
      .slice(0, filter.count || pool.length);
    const first = new Map<string, number>();
    mixed.forEach((q, i) => q.passage && !first.has(q.passage) && first.set(q.passage, i));
    const place = new Map(mixed.map((q, i) => [q.id, q.passage ? first.get(q.passage)! : i]));
    setRound([...mixed].sort((a, b) => place.get(a.id)! - place.get(b.id)!));
    setEnd(null);
  };

  if (round && end)
    return (
      <Ended {...end}>
        <button type="button" className="primary" onClick={start}>
          Another round
        </button>
        <button type="button" onClick={() => setRound(null)}>
          Choose other questions
        </button>
      </Ended>
    );
  if (round)
    return (
      <>
        <p className="actions">
          <button type="button" onClick={() => setRound(null)}>
            Choose other questions
          </button>
        </p>
        <Session
          key={round.map((q) => q.id).join()}
          app={app}
          questions={round}
          where="practice"
          onEnd={(right, of) => setEnd({ right, of })}
        />
      </>
    );

  const levels = ['easy', 'medium', 'hard'].filter((level) =>
    data.questions.some((q) => q.level === level)
  );
  const inExam = data.objectives.filter((o) => !scope || scope.has(o.id));
  const typed = data.questions.filter((q) => q.accept).length;
  const objectives = inExam.filter(
    (o) =>
      (!filter.topic || o.topic === filter.topic) &&
      data.questions.some((q) => q.objective === o.id)
  );
  return (
    <form
      className="chooser"
      onSubmit={(event) => {
        event.preventDefault();
        if (pool.length) start();
      }}
    >
      {(lesson || concept) && (
        <p className="chosen">
          Only{' '}
          {lesson ? (
            <>
              the lesson <strong>{label(lesson)}</strong>
            </>
          ) : (
            <>
              the concept <strong>{concept!.title}</strong>
            </>
          )}{' '}
          <button type="button" onClick={() => set({ lesson: '', concept: '' })}>
            All questions
          </button>
        </p>
      )}
      {!lesson && !concept && (
        <>
          {exams.size > 0 && (
            <label>
              Exam
              <select
                value={filter.exam}
                onChange={(e) => set({ exam: e.target.value, topic: '', objective: '' })}
              >
                <option value="">{exams.size === 2 ? 'Both exams' : 'All exams'}</option>
                {data.exams.map((exam) => (
                  <option key={exam.id} value={exam.id}>
                    {exam.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Topic
            <select
              value={filter.topic}
              onChange={(e) => set({ topic: e.target.value, objective: '' })}
            >
              <option value="">All topics</option>
              {data.topics
                .filter((t) => !scope || inExam.some((o) => o.topic === t.id))
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.code} {t.title}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Objective
            <select value={filter.objective} onChange={(e) => set({ objective: e.target.value })}>
              <option value="">All objectives</option>
              {objectives.map((o) => (
                <option key={o.id} value={o.id}>
                  {label(o)}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      {levels.length > 1 && (
        <label>
          Level
          <select value={filter.level} onChange={(e) => set({ level: e.target.value })}>
            <option value="">Any level</option>
            {levels.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
      )}
      {typed > 0 && typed < data.questions.length && (
        <label>
          Answers
          <select
            value={filter.answer}
            onChange={(e) => set({ answer: e.target.value as Filter['answer'] })}
          >
            <option value="">To choose or to type</option>
            <option value="choose">To choose</option>
            <option value="type">To type</option>
          </select>
        </label>
      )}
      <label>
        Which
        <select
          value={filter.which}
          onChange={(e) => set({ which: e.target.value as Filter['which'] })}
        >
          <option value="all">All of them</option>
          <option value="new">Not answered yet</option>
          <option value="missed">Missed last time</option>
        </select>
      </label>
      <label>
        How many
        <select value={filter.count} onChange={(e) => set({ count: Number(e.target.value) })}>
          {[5, 10, 20, 40].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
          <option value={0}>All</option>
        </select>
      </label>
      <p className="actions">
        <button className="primary" disabled={!pool.length}>
          Start
        </button>{' '}
        <span className="quiet" role="status">
          {pool.length
            ? `${pool.length} ${pool.length === 1 ? 'question fits' : 'questions fit'}`
            : 'No question fits. Choose something else.'}
        </span>
      </p>
    </form>
  );
}
