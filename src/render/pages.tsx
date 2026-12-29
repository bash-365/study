// The static pages. They can be read without JavaScript; <Island> marks where the browser adds
// what depends on the reader.
import { homepage } from '../../package.json';
import type { ReactNode } from 'react';
import {
  type Course,
  type Lab,
  type Lesson,
  type Link,
  type Objective,
  type Topic,
} from '../course/types';
import { DEEP, paths, resolver } from '../course/data';
import { type Heading, renderer, words } from '../course/markdown';
import { parts } from '../lib/progress';

export interface Page {
  path: string;
  title: string;
  description: string;
  body: ReactNode;
  /** The entry of the navigation it belongs to. */
  nav: string;
}

const Island = ({
  name,
  props,
  children,
}: {
  name: string;
  props?: object;
  children?: ReactNode;
}) => (
  <div data-island={name} data-props={props ? JSON.stringify(props) : undefined}>
    {children}
  </div>
);
const NeedsScript = ({ what }: { what: string }) => (
  <p className="quiet">{what} needs JavaScript. The guide works without it.</p>
);
const Html = ({ html, className }: { html: string; className?: string }) => (
  <div className={className} dangerouslySetInnerHTML={{ __html: html }} />
);
const code = (item: { code?: string; title: string }) =>
  item.code ? `${item.code} ${item.title}` : item.title;
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function Weight({ objective, total }: { objective: Objective; total: number }) {
  if (!objective.weight) return null;
  return (
    <span
      className="weight"
      title={`Weight ${objective.weight}: about ${objective.weight} of ${total} questions`}
    >
      <span aria-hidden="true">{'●'.repeat(Math.min(8, objective.weight))}</span>
      <span className="hidden">weight {objective.weight}</span>
    </span>
  );
}

const Links = ({ title, links }: { title: string; links?: Link[] }) =>
  links?.length ? (
    <section className="links">
      <h2>{title}</h2>
      <ul>
        {links.map((link) => (
          <li key={link.url}>
            <a href={link.url} rel="noopener">
              {link.title}
            </a>
            {link.note && <span className="quiet"> · {link.note}</span>}
          </li>
        ))}
      </ul>
    </section>
  ) : null;

export function pages(course: Course): Page[] {
  const top = renderer(resolver(course, ''));
  const deep = renderer(resolver(course, DEEP));
  const Line = ({ text, md = deep }: { text: string; md?: typeof deep }) => (
    <span dangerouslySetInnerHTML={{ __html: md.inline(text) }} />
  );
  const bare = (text: string) => words(deep.inline(text));
  const objectives = new Map(course.objectives.map((o) => [o.id, o]));
  const labs = course.labs ?? [];
  const exams = course.exams ?? [];
  const concepts = course.concepts ?? [];
  const examOf = (topic: Topic) => {
    const mine = course.objectives.filter((o) => o.topic === topic.id).map((o) => o.id);
    return exams.find((e) =>
      e.sections.some((s) =>
        s.pick.some((p) => p.topic === topic.id || mine.includes(p.objective ?? ''))
      )
    );
  };
  const totalOf = (topic: string) => {
    const exam = course.topics.filter((t) => t.id === topic).map(examOf)[0];
    return exam ? exam.sections.flatMap((s) => s.pick).reduce((sum, p) => sum + p.count, 0) : 0;
  };
  // "Exam questions" is enough where there is one exam, and says too little where there are two.
  const divided = parts(course).size > 0;
  const lessonsOf = (topic: string) => course.lessons.filter((l) => l.topic === topic);
  const weightOf = (topic: string) =>
    course.objectives.filter((o) => o.topic === topic).reduce((sum, o) => sum + (o.weight ?? 0), 0);

  const home: Page = {
    path: 'index.html',
    nav: '',
    title: course.title,
    description: bare(course.summary),
    body: (
      <>
        <section className="hero">
          <p className="edition">{course.edition}</p>
          <h1>{course.title}</h1>
          <p className="lead">
            <Line text={course.summary} md={top} />
          </p>
          <p className="actions">
            <a className="button primary" href={paths.lesson(course.lessons[0]!.id)}>
              Start with the first lesson
            </a>
            <a className="button" href="practice/index.html">
              Practise questions
            </a>
          </p>
          <dl className="facts">
            {[
              [course.lessons.length, 'lesson'],
              [course.questions.length, 'question'],
              [labs.length, 'lab'],
              [exams.length, 'mock exam'],
              [concepts.length, 'concept'],
            ]
              .filter(([n]) => n)
              .map(([n, name]) => (
                <div key={name}>
                  <dt>
                    {name}
                    {n === 1 ? '' : 's'}
                  </dt>
                  <dd>{n}</dd>
                </div>
              ))}
          </dl>
        </section>
        <Island name="today" />
        <section aria-labelledby="topics">
          <h2 id="topics">What you learn</h2>
          <ol className="topics">
            {course.topics.map((topic) => (
              <li key={topic.id}>
                <a href={paths.topic(topic.id)}>
                  <span className="badge">{topic.code ?? topic.id}</span>
                  <strong>{topic.title}</strong>
                  <span className="quiet">
                    {[
                      count(lessonsOf(topic.id).length, 'lesson'),
                      weightOf(topic.id) && totalOf(topic.id)
                        ? `${weightOf(topic.id)} of ${totalOf(topic.id)} ${divided ? `questions in ${examOf(topic)!.title}` : 'exam questions'}`
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  <span className="meter" data-topic={topic.id} aria-hidden="true">
                    <i />
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </section>
        {course.start && (
          <section className="start" aria-labelledby="start">
            <h2 id="start">How to use this course</h2>
            <Html className="prose" html={top.block(course.start)} />
          </section>
        )}
        <Links title="More" links={course.links} />
        {course.notice && <Html className="notice" html={top.block(course.notice)} />}
      </>
    ),
  };

  const LessonRow = ({ lesson }: { lesson: Lesson }) => {
    const objective = objectives.get(lesson.objectives?.[0] ?? '');
    return (
      <li>
        <a href={DEEP + paths.lesson(lesson.id)} data-lesson={lesson.id}>
          <span className="tick" aria-hidden="true" />
          {lesson.code && <span className="code">{lesson.code}</span>}
          <span className="name">{lesson.title}</span>
          {objective?.weight && lesson.objectives?.length === 1 ? (
            <Weight objective={objective} total={totalOf(lesson.topic)} />
          ) : null}
        </a>
        {lesson.summary && (
          <p className="quiet">
            <Line text={lesson.summary} />
          </p>
        )}
      </li>
    );
  };

  const guide: Page = {
    path: 'guide/index.html',
    nav: 'guide',
    title: 'Guide',
    description: `Every lesson of ${course.title}, by topic.`,
    body: (
      <>
        <h1>Guide</h1>
        {!!course.tracks?.length && (
          <section aria-labelledby="tracks">
            <h2 id="tracks">Ways through it</h2>
            <div className="cards">
              {course.tracks.map((track) => (
                <details key={track.id} className="card">
                  <summary>
                    <strong>{track.title}</strong>{' '}
                    <span className="quiet">{count(track.lessons.length, 'lesson')}</span>
                    <br />
                    <span className="quiet">
                      <Line text={track.summary} />
                    </span>
                  </summary>
                  <ol>
                    {track.lessons.map((id) => (
                      <li key={id}>
                        <a href={DEEP + paths.lesson(id)} data-lesson={id}>
                          {course.lessons.find((l) => l.id === id)!.title}
                        </a>
                      </li>
                    ))}
                  </ol>
                </details>
              ))}
            </div>
          </section>
        )}
        {course.topics.map((topic) => (
          <section key={topic.id} className="topic" aria-labelledby={`topic-${topic.id}`}>
            <h2 id={`topic-${topic.id}`}>
              <span className="badge">{topic.code ?? topic.id}</span> {topic.title}
            </h2>
            {topic.summary && (
              <p>
                <Line text={topic.summary} />
              </p>
            )}
            {topic.about && <Html className="prose" html={deep.block(topic.about)} />}
            <ol className="rows">
              {lessonsOf(topic.id).map((lesson) => (
                <LessonRow key={lesson.id} lesson={lesson} />
              ))}
            </ol>
            <p className="actions">
              <a
                className="button"
                href={`${DEEP}practice/index.html?topic=${encodeURIComponent(topic.id)}`}
              >
                Practise {topic.code ?? topic.title}
              </a>
            </p>
            <Links title="This topic elsewhere" links={topic.links} />
          </section>
        ))}
      </>
    ),
  };

  const Contents = ({ headings }: { headings: Heading[] }) => {
    const shown = headings.filter((h) => h.level <= 3);
    return shown.length < 2 ? null : (
      <nav className="contents" aria-label="On this page">
        <p>On this page</p>
        <ul>
          {shown.map((h) => (
            <li key={h.id} className={`level-${h.level}`}>
              <a href={`#${h.id}`}>{h.text}</a>
            </li>
          ))}
        </ul>
      </nav>
    );
  };
  const Around = ({
    list,
    at,
    path,
  }: {
    list: { id: string; code?: string; title: string }[];
    at: number;
    path: (id: string) => string;
  }) => (
    <nav className="around" aria-label="Before and after">
      {list[at - 1] ? (
        <a rel="prev" href={DEEP + path(list[at - 1]!.id)}>
          <span className="quiet">Before</span>
          {code(list[at - 1]!)}
        </a>
      ) : (
        <span />
      )}
      {list[at + 1] ? (
        <a rel="next" href={DEEP + path(list[at + 1]!.id)}>
          <span className="quiet">Next</span>
          {code(list[at + 1]!)}
        </a>
      ) : (
        <span />
      )}
    </nav>
  );
  const Report = ({ what }: { what: string }) =>
    course.feedback ? (
      <p className="quiet report">
        <a
          href={`${course.feedback}${course.feedback.includes('?') ? '&' : '?'}title=${encodeURIComponent(`${course.title}: ${what}`)}`}
          rel="noopener"
        >
          Report a mistake on this page
        </a>
      </p>
    ) : null;

  const lessonPages = course.lessons.map((lesson, at): Page => {
    const { html, headings } = deep.page(lesson.body);
    const topic = course.topics.find((t) => t.id === lesson.topic)!;
    const mine = (lesson.objectives ?? []).map((id) => objectives.get(id)!);
    const myLabs = labs.filter((lab) => lesson.objectives?.includes(lab.objective));
    const terms = mine.flatMap((o) => o.terms ?? []);
    return {
      path: paths.lesson(lesson.id),
      nav: 'guide',
      title: code(lesson),
      description: lesson.summary
        ? bare(lesson.summary)
        : `${code(lesson)}: a lesson of ${course.title}.`,
      body: (
        <div className="reading">
          <article>
            <p className="crumbs">
              <a href={`${DEEP}guide/index.html`}>Guide</a> /{' '}
              <a href={DEEP + paths.topic(topic.id)}>{topic.title}</a>
            </p>
            <h1>
              {lesson.code && <span className="code">{lesson.code}</span>} {lesson.title}
            </h1>
            {lesson.summary && (
              <p className="lead">
                <Line text={lesson.summary} />
              </p>
            )}
            {mine.length === 1 && mine[0]!.weight ? (
              <p className="quiet">
                <Weight objective={mine[0]!} total={totalOf(lesson.topic)} /> about{' '}
                {count(mine[0]!.weight!, 'question')} of {totalOf(lesson.topic)} in the exam
              </p>
            ) : null}
            <Html className="prose" html={html} />
            {!!terms.length && (
              <details className="terms">
                <summary>Terms the exam may ask about</summary>
                <ul>
                  {terms.map((term) => (
                    <li key={term}>
                      <code>{term}</code>
                    </li>
                  ))}
                </ul>
              </details>
            )}
            {!!myLabs.length && (
              <section className="links">
                <h2>Labs</h2>
                <ul>
                  {myLabs.map((lab) => (
                    <li key={lab.id}>
                      <a href={DEEP + paths.lab(lab.id)} data-lab={lab.id}>
                        {lab.title}
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <Links title="Sources" links={lesson.references} />
            <Island name="lesson" props={{ id: lesson.id }}>
              <p className="actions">
                <a
                  className="button"
                  href={`${DEEP}practice/index.html?lesson=${encodeURIComponent(lesson.id)}`}
                >
                  Practise this lesson
                </a>
              </p>
            </Island>
            <Around list={course.lessons} at={at} path={paths.lesson} />
            <Report what={code(lesson)} />
          </article>
          <Contents headings={headings} />
        </div>
      ),
    };
  });

  const labPage = (lab: Lab, at: number): Page => {
    const objective = objectives.get(lab.objective)!;
    const lesson = course.lessons.find((l) => l.objectives?.includes(lab.objective));
    return {
      path: paths.lab(lab.id),
      nav: 'labs',
      title: `Lab: ${lab.title}`,
      description: `A lab of ${course.title}: ${lab.title}.`,
      body: (
        <article className="narrow">
          <p className="crumbs">
            <a href={`${DEEP}labs/index.html`}>Labs</a> /{' '}
            {lesson ? (
              <a href={DEEP + paths.lesson(lesson.id)}>{code(objective)}</a>
            ) : (
              code(objective)
            )}
          </p>
          <h1>{lab.title}</h1>
          {lab.needs && <p className="quiet">You need: {lab.needs}</p>}
          {!!lab.commands?.length && (
            <ol className="commands">
              {lab.commands.map((command) => (
                <li key={command.run}>
                  <span>{command.title}</span>
                  <pre tabIndex={0} data-copy="">
                    <code>{command.run}</code>
                  </pre>
                </li>
              ))}
            </ol>
          )}
          <h2>The task</h2>
          <Html className="prose" html={deep.block(lab.task)} />
          {lab.hint && (
            <details className="reveal">
              <summary>A hint</summary>
              <Html className="prose" html={deep.block(lab.hint)} />
            </details>
          )}
          {lab.solution && (
            <details className="reveal">
              <summary>One solution</summary>
              <p className="quiet">Try it first. There is often more than one right way.</p>
              <Html className="prose" html={deep.block(lab.solution)} />
            </details>
          )}
          <Island name="lab" props={{ id: lab.id }} />
          <Around list={labs} at={at} path={paths.lab} />
          <Report what={`lab ${lab.id}`} />
        </article>
      ),
    };
  };

  const tool = (
    path: string,
    nav: string,
    title: string,
    description: string,
    island: string,
    props?: object,
    before?: ReactNode
  ): Page => ({
    path,
    nav,
    title,
    description,
    body: (
      <>
        <h1>{title}</h1>
        {before}
        <Island name={island} props={props}>
          <NeedsScript what={title} />
        </Island>
      </>
    ),
  });

  const all: Page[] = [
    home,
    guide,
    ...lessonPages,
    tool(
      'practice/index.html',
      'practice',
      'Practice',
      `Questions of ${course.title} with explanations, by topic and objective.`,
      'practice'
    ),
    tool(
      'review/index.html',
      'review',
      'Review',
      'Questions you missed, when it is time to see them again.',
      'review'
    ),
    tool(
      'progress/index.html',
      'progress',
      'Progress',
      'What you have done, what is still weak, and your data as a file.',
      'progress'
    ),
  ];
  if (exams.length) {
    all.push({
      path: 'exams/index.html',
      nav: 'exams',
      title: 'Mock exams',
      description: `Timed exams with the length and weights of the real ones.`,
      body: (
        <>
          <h1>Mock exams</h1>
          <div className="cards">
            {exams.map((exam) => (
              <article key={exam.id} className="card">
                <h2>{exam.title}</h2>
                <p className="quiet">
                  {[
                    exam.code,
                    count(
                      exam.sections.flatMap((s) => s.pick).reduce((sum, p) => sum + p.count, 0),
                      'question'
                    ),
                    `${exam.sections.reduce((sum, s) => sum + s.minutes, 0)} minutes`,
                    exam.sections.length > 1 ? count(exam.sections.length, 'section') : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <p>
                  <a className="button primary" href={DEEP + paths.exam(exam.id)}>
                    Open<span className="hidden"> {exam.title}</span>
                  </a>
                </p>
                <p className="quiet" data-exam={exam.id} />
              </article>
            ))}
          </div>
        </>
      ),
    });
    for (const exam of exams)
      all.push(
        tool(
          paths.exam(exam.id),
          'exams',
          exam.title,
          `A mock exam of ${course.title}.`,
          'exam',
          { id: exam.id },
          exam.about ? <Html className="prose about" html={deep.block(exam.about)} /> : undefined
        )
      );
  }
  if (labs.length) {
    all.push(
      {
        path: 'labs/index.html',
        nav: 'labs',
        title: 'Labs',
        description: `Hands-on tasks of ${course.title}, each with a check.`,
        body: (
          <>
            <h1>Labs</h1>
            {course.topics
              .filter((t) => labs.some((l) => objectives.get(l.objective)!.topic === t.id))
              .map((topic) => (
                <section key={topic.id} className="topic" aria-labelledby={`labs-${topic.id}`}>
                  <h2 id={`labs-${topic.id}`}>
                    <span className="badge">{topic.code ?? topic.id}</span> {topic.title}
                  </h2>
                  <ol className="rows">
                    {labs
                      .filter((l) => objectives.get(l.objective)!.topic === topic.id)
                      .map((lab) => (
                        <li key={lab.id}>
                          <a href={DEEP + paths.lab(lab.id)} data-lab={lab.id}>
                            <span className="tick" aria-hidden="true" />
                            {objectives.get(lab.objective)!.code && (
                              <span className="code">{objectives.get(lab.objective)!.code}</span>
                            )}
                            <span className="name">{lab.title}</span>
                            {lab.needs && <span className="quiet">{lab.needs}</span>}
                          </a>
                        </li>
                      ))}
                  </ol>
                </section>
              ))}
          </>
        ),
      },
      ...labs.map(labPage)
    );
  }
  if (concepts.length) {
    const title = new Map(concepts.map((c) => [c.id, c.title]));
    all.push({
      path: 'concepts/index.html',
      nav: 'concepts',
      title: 'Concepts',
      description: `The vocabulary of ${course.title}.`,
      body: (
        <>
          <h1>Concepts</h1>
          <div className="glossary">
            {[...concepts]
              .sort((a, b) => a.title.localeCompare(b.title))
              .map((c) => (
                <article key={c.id} id={c.id} tabIndex={-1}>
                  <h2>{c.title}</h2>
                  <Html html={deep.block(c.summary)} />
                  {c.body && <Html className="prose" html={deep.block(c.body)} />}
                  <p className="quiet">
                    {!!c.related?.length && (
                      <>
                        See also{' '}
                        {c.related.map((id, i) => (
                          <span key={id}>
                            {i ? ', ' : ''}
                            <a href={`#${id}`}>{title.get(id)}</a>
                          </span>
                        ))}{' '}
                        ·{' '}
                      </>
                    )}
                    {course.questions.some((q) => q.concepts?.includes(c.id)) && (
                      <a href={`${DEEP}practice/index.html?concept=${encodeURIComponent(c.id)}`}>
                        Practise it
                      </a>
                    )}
                  </p>
                  {!!c.references?.length && (
                    <p className="quiet">
                      {c.references.map((r) => (
                        <a key={r.url} href={r.url} rel="noopener">
                          {r.title}
                        </a>
                      ))}
                    </p>
                  )}
                </article>
              ))}
          </div>
        </>
      ),
    });
  }
  if (course.essays?.length)
    all.push(
      tool(
        'writing/index.html',
        'writing',
        'Writing',
        'Write against the clock, then judge the text with the rubric and a model.',
        'writing'
      )
    );
  return all;
}

export const NAV: [string, string, string][] = [
  ['guide', 'Guide', 'guide/index.html'],
  ['concepts', 'Concepts', 'concepts/index.html'],
  ['practice', 'Practice', 'practice/index.html'],
  ['labs', 'Labs', 'labs/index.html'],
  ['writing', 'Writing', 'writing/index.html'],
  ['exams', 'Exams', 'exams/index.html'],
  ['review', 'Review', 'review/index.html'],
  ['progress', 'Progress', 'progress/index.html'],
];

const THEME = `(function(){var t;try{t=localStorage.getItem('study.theme')}catch(e){}document.documentElement.setAttribute('data-bs-theme',t||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'))})()`;

export function Document({
  course,
  page,
  all,
  version,
  url,
}: {
  course: Course;
  page: Page;
  all: Page[];
  version: string;
  url?: string;
}) {
  const root = page.path.includes('/') ? DEEP : '';
  const there = new Set(all.map((p) => p.path));
  const title = page.path === 'index.html' ? course.title : `${page.title} · ${course.title}`;
  const address = url && url.replace(/\/?$/, '/') + page.path.replace(/index\.html$/, '');
  return (
    <html lang={course.language ?? 'en'} data-theme-skin={course.skin}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title}</title>
        <meta name="description" content={page.description} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={page.description} />
        <meta property="og:type" content="website" />
        <meta name="color-scheme" content="light dark" />
        {address && <link rel="canonical" href={address} />}
        <link
          rel="icon"
          href={`data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="7" fill="#1f2937"/><path d="M8 9h7a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H8zM24 9h-5a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h5z" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>`)}`}
        />
        <script dangerouslySetInnerHTML={{ __html: THEME }} />
        <link rel="stylesheet" href={`${root}assets/study.css?${version}`} />
        <script defer src={`${root}data/course.js?${version}`} />
        <script defer src={`${root}assets/study.js?${version}`} />
      </head>
      <body data-root={root} data-search={`${root}data/search.js?${version}`}>
        <a className="skip" href="#main">
          Skip to the content
        </a>
        <header className="bar">
          <a className="brand" href={`${root}index.html`}>
            {course.title}
          </a>
          <nav aria-label="Course">
            <ul>
              {NAV.filter(([, , path]) => there.has(path)).map(([id, name, path]) => (
                <li key={id}>
                  <a href={root + path} aria-current={page.nav === id ? 'page' : undefined}>
                    {name}
                    {id === 'review' && <span className="due" data-due="" />}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="tools">
            <Island name="search" />
            <Island name="theme" />
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          {page.body}
        </main>
        <footer>
          <p>
            {course.edition}. Compared with the official source on{' '}
            <time dateTime={course.checked}>{course.checked}</time>.
          </p>
          <p>
            Your progress stays in this browser.{' '}
            {course.source && (
              <>
                <a href={course.source} rel="noopener">
                  Source of this course
                </a>{' '}
                ·{' '}
              </>
            )}
            Made with{' '}
            <a href={homepage} rel="noopener">
              study
            </a>
          </p>
        </footer>
      </body>
    </html>
  );
}
