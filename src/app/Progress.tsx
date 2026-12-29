import { useRef, useState } from 'react';
import { keyOf, merge, parse, EMPTY } from '../lib/store';
import { score } from '../lib/exam';
import { goalOf, parts, standing, together, wanted } from '../lib/progress';
import { type App, label, percent, plural, useStudy } from './context';
import { History } from './ExamRoom';

const WORDS = { new: 'Not begun', begun: 'Begun', firm: 'Firm' };

export function Progress({ app }: { app: App }) {
  const state = useStudy(app);
  const all = standing(app.data, state);
  const share = together([...all.values()]);
  const goal = goalOf(app.data, state);
  const want = wanted(app.data, state);
  const exams = parts(app.data);
  const weak = [...all.values()]
    .filter((s) => s.tried >= 1 && s.right / s.of < 0.8 && (!goal || want(s.id)))
    .sort((a, b) => b.weight * (1 - b.share) - a.weight * (1 - a.share))
    .slice(0, 3);
  const of = (id: string) => app.data.objectives.find((o) => o.id === id)!;
  return (
    <>
      <p className="overall big">
        <span className="meter" aria-hidden="true">
          <i style={{ width: percent(share) }} />
        </span>
        <span>
          <strong>{percent(share)}</strong> of the course, counted by weight
        </span>
      </p>
      <p className="quiet">
        Lessons read, questions right at the last try, and labs done count the same within an
        objective. This does not predict a result: a{' '}
        <a href={`${app.root}exams/index.html`}>mock exam</a> is the better test.
      </p>
      {exams.size > 0 && (
        <section aria-labelledby="by-exam">
          <h2 id="by-exam">By exam</h2>
          <ul className="bars">
            {app.data.exams.map((exam) => {
              const done = together([...exams.get(exam.id)!].map((id) => all.get(id)!));
              const mocks = state.exams.filter((e) => e.exam === exam.id);
              return (
                <li key={exam.id}>
                  <span>
                    <a href={`${app.root}exams/${exam.id}.html`}>{exam.title}</a>{' '}
                    <span className="quiet">
                      {mocks.length
                        ? `best mock exam ${percent(Math.max(...mocks.map((e) => score(e).share)))}`
                        : 'no mock exam yet'}
                    </span>
                  </span>
                  <span className="meter" aria-hidden="true">
                    <i style={{ width: percent(done) }} />
                  </span>
                  <span>{percent(done)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {!!weak.length && (
        <section>
          <h2>Most worth your time{goal ? ` for ${goal.title}` : ''}</h2>
          <ul className="rows">
            {weak.map((s) => (
              <li key={s.id}>
                <a href={`${app.root}practice/index.html?objective=${encodeURIComponent(s.id)}`}>
                  <span className="name">{label(of(s.id))}</span>
                  <span className="quiet">
                    {s.right} of {s.of} right
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!!state.exams.length && (
        <section>
          <h2>Mock exams</h2>
          <History
            results={state.exams}
            name={(id) => app.data.exams.find((e) => e.id === id)?.title ?? id}
          />
        </section>
      )}
      <section>
        <h2>By objective</h2>
        {app.data.topics.map((topic) => {
          const mine = app.data.objectives
            .filter((o) => o.topic === topic.id)
            .map((o) => all.get(o.id)!);
          return !mine.length ? null : (
            <details key={topic.id} className="reveal">
              <summary>
                <span className="badge">{topic.code}</span> {topic.title}{' '}
                <span className="quiet">{percent(together(mine))}</span>
              </summary>
              <div className="table" tabIndex={0} role="group" aria-label={topic.title}>
                <table>
                  <thead>
                    <tr>
                      <th>Objective</th>
                      <th>Read</th>
                      <th>Right</th>
                      {!!app.data.labs.length && <th>Labs</th>}
                      <th>State</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mine.map((s) => (
                      <tr key={s.id}>
                        <td>{label(of(s.id))}</td>
                        <td>{s.lessons ? `${s.read} of ${s.lessons}` : ''}</td>
                        <td>{s.of ? `${s.right} of ${s.of}` : ''}</td>
                        {!!app.data.labs.length && (
                          <td>{s.labs ? `${s.done} of ${s.labs}` : ''}</td>
                        )}
                        <td>
                          <span className={`state ${s.state}`}>{WORDS[s.state]}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          );
        })}
      </section>
      <Backup app={app} />
    </>
  );
}

function Backup({ app }: { app: App }) {
  const [said, setSaid] = useState('');
  const [sure, setSure] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const save = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob(
        [
          JSON.stringify(
            { course: app.data.id, saved: new Date().toISOString(), state: app.store.get() },
            null,
            1
          ),
        ],
        { type: 'application/json' }
      )
    );
    link.download = `${keyOf(app.data.id)}.${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    setSaid('Saved to your downloads.');
  };
  const load = async (chosen: File | undefined) => {
    if (!chosen) return;
    try {
      const content = JSON.parse(await chosen.text()) as { course?: string; state?: unknown };
      const state = parse(content.state);
      if (content.course !== app.data.id || !state) throw new Error();
      app.store.set((mine) => merge(mine, state));
      setSaid(
        `Added: ${plural(state.answers.length, 'answer')} and ${plural(state.exams.length, 'exam')}. What was here is still here.`
      );
    } catch {
      setSaid(`That file does not hold the progress of ${app.data.title}. Nothing was changed.`);
    }
    if (file.current) file.current.value = '';
  };
  return (
    <section className="backup">
      <h2>Your data</h2>
      <p>
        {app.store.keeps()
          ? 'Everything is in this browser, on this device. A file takes it to another one, or keeps it safe.'
          : 'This browser keeps nothing, perhaps because the window is private. Save a file before you close it.'}
      </p>
      <p className="actions">
        <button type="button" onClick={save}>
          Save a file
        </button>
        <button type="button" onClick={() => file.current?.click()}>
          Add a file
        </button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          hidden
          aria-label="File with progress"
          onChange={(e) => void load(e.target.files?.[0])}
        />
        {sure ? (
          <>
            <button
              type="button"
              className="danger"
              onClick={() => {
                app.store.set(() => EMPTY);
                setSure(false);
                setSaid('Everything is deleted.');
              }}
            >
              Yes, delete all of it
            </button>
            <button type="button" onClick={() => setSure(false)}>
              Keep it
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setSure(true)}>
            Delete everything
          </button>
        )}
      </p>
      <p role="status">{said}</p>
    </section>
  );
}
