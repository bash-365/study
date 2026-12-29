import { describe, expect, test } from 'vitest';
import { compile } from '../src/course/data';
import { advance, begin, choose, clock, finish, score } from '../src/lib/exam';
import { answered, isRight, ordered, shuffled } from '../src/lib/mark';
import { lsatStaticAddress } from '../src/lib/legacy';
import { dayOf, goalOf, latest, parts, plan, standing, together } from '../src/lib/progress';
import { due, record, schedule } from '../src/lib/review';
import { type Entry, search } from '../src/lib/search';
import { type Answer, createStore, EMPTY, keyOf, merge, parse } from '../src/lib/store';
import { dice, Memory, tiny, twoExams } from './helpers';

const DAY = 86_400_000;
const NOW = new Date('2027-01-10T12:00:00').getTime();
const answer = (q: string, ok: boolean, at = NOW): Answer => ({ q, ok, at, in: 'practice' });

describe('marking', () => {
  const one = { options: [{ text: 'a', right: true as const }, { text: 'b' }] };
  const two = {
    options: [
      { text: 'a', right: true as const },
      { text: 'b' },
      { text: 'c', right: true as const },
    ],
  };
  test('one right option', () => {
    expect(isRight(one, [0])).toBe(true);
    expect(isRight(one, [1])).toBe(false);
    expect(isRight(one, undefined)).toBe(false);
  });
  test('two right options need both, and nothing else', () => {
    expect(isRight(two, [2, 0])).toBe(true);
    expect(isRight(two, [0])).toBe(false);
    expect(isRight(two, [0, 1])).toBe(false);
    expect(answered(two, [0])).toBe(false);
  });
  test('typed answers: spaces do not matter, the case does unless the question says otherwise', () => {
    expect(isRight({ accept: ['ls -l'] }, '  ls   -l ')).toBe(true);
    expect(isRight({ accept: ['ls -l'] }, 'LS -l')).toBe(false);
    expect(isRight({ accept: ['ls -l'], anyCase: true }, 'LS -L')).toBe(true);
    expect(answered({ accept: ['x'] }, '  ')).toBe(false);
  });
  test('options stay in place where the text needs it', () =>
    expect(ordered({ options: [1, 2, 3, 4, 5, 6, 7, 8], keep: true }, dice())).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7,
    ]));
  test('shuffling keeps every option', () =>
    expect([...shuffled(5, dice())].sort()).toEqual([0, 1, 2, 3, 4]));
});

describe('review', () => {
  test('a right answer to a new question needs no card', () =>
    expect(schedule(undefined, true, NOW)).toBeUndefined());
  test('a missed question is due the next day, and then later and later', () => {
    let card = schedule(undefined, false, NOW)!;
    const pauses = [card.due - NOW];
    for (let i = 0; i < 5; i++) {
      // What is stored is JSON: the dates have to survive it.
      card = JSON.parse(JSON.stringify(card)) as typeof card;
      const at = card.due;
      card = schedule(card, true, at)!;
      pauses.push(card.due - at);
    }
    expect(pauses[0]).toBe(DAY);
    for (let i = 2; i < pauses.length; i++) expect(pauses[i]!).toBeGreaterThan(pauses[i - 1]!);
    expect(Math.max(...pauses)).toBeLessThanOrEqual(180 * DAY);
    const again = schedule(card, false, card.due)!;
    expect(again.due - card.due).toBeLessThan(pauses.at(-1)!);
  });
  test('a card is due from the morning of its day', () => {
    const state = record(EMPTY, [answer('a', false, NOW)]);
    expect(due(state, NOW)).toEqual([]);
    expect(due(state, new Date('2027-01-11T00:10:00').getTime())).toEqual(['a']);
  });
  test('two answers to one question in one call build on each other', () => {
    const state = record(EMPTY, [answer('a', false, NOW), answer('a', true, NOW + DAY)]);
    expect(state.answers).toHaveLength(2);
    expect(state.cards.a!.due).toBeGreaterThan(NOW + 2 * DAY - 1);
  });
});

describe('exams', () => {
  const course = tiny();
  const topicOf = new Map(course.objectives.map((o) => [o.id, o.topic]));
  const exam = course.exams![0]!;
  const questions = new Map(course.questions.map((q) => [q.id, q]));
  test('an exam has as many questions of each objective as it asks for, and none twice', () => {
    for (let seed = 1; seed < 40; seed++) {
      const running = begin(exam, course.questions, topicOf, EMPTY, NOW, dice(seed));
      expect(running.questions.map((s) => s.length)).toEqual([3, 2]);
      expect(new Set(running.questions.flat()).size).toBe(5);
      expect(
        running.questions[0]!.filter((q) => questions.get(q)!.objective === '1.1')
      ).toHaveLength(2);
    }
  });
  test('questions that were in an exam come last', () => {
    const section = { title: '', minutes: 1, pick: [{ objective: '1.1', count: 2 }] };
    const seen = new Map([
      ['q-long', 5],
      ['q-type', 5],
    ]);
    for (let seed = 1; seed < 20; seed++)
      expect(
        choose(section, course.questions, topicOf, seen, new Set(), dice(seed)).sort()
      ).toEqual(['q-hidden', 'q-one']);
  });
  test('a passage comes whole and in its order', () => {
    const items = [...'abc']
      .map((id) => ({ id: `x${id}`, objective: 'o', passage: 'p' }))
      .concat(
        [...'defgh'].map((id) => ({ id, objective: 'o', passage: undefined as unknown as string }))
      );
    for (let seed = 1; seed < 30; seed++) {
      const got = choose(
        { title: '', minutes: 1, pick: [{ topic: 't', count: 5 }] },
        items,
        new Map([['o', 't']]),
        new Map(),
        new Set(),
        dice(seed)
      ).join('');
      if (got.includes('x')) expect(got).toContain('xaxbxc');
    }
  });
  test('sections, the rest between them, and the end', () => {
    const first = begin(exam, course.questions, topicOf, EMPTY, NOW);
    expect(first.ends).toBe(NOW + 5 * 60_000);
    const rest = advance(first, exam, NOW + 1000)!;
    expect(rest).toMatchObject({ section: 0, resting: true, ends: NOW + 1000 + 60_000 });
    const second = advance(rest, exam, NOW + 2000)!;
    expect(second).toMatchObject({ section: 1, resting: false, ends: NOW + 2000 + 4 * 60_000 });
    expect(advance(second, exam)).toBeNull();
  });
  test('what has no answer is wrong', () => {
    const running = {
      ...begin(exam, course.questions, topicOf, EMPTY, NOW),
      questions: [['q-long', 'q-type'], ['q-cat']],
      given: { 'q-long': [0], 'q-type': 'ls' },
    };
    expect(score(finish(running, questions, NOW + 90_000))).toEqual({
      right: 2,
      of: 3,
      share: 2 / 3,
    });
  });
  test('the clock', () =>
    expect([clock(90 * 60_000), clock(61_000), clock(-5)]).toEqual(['1:30:00', '1:01', '0:00']));
});

describe('progress', () => {
  const data = compile(tiny());
  test('the last answer counts', () =>
    expect(latest({ ...EMPTY, answers: [answer('a', true), answer('a', false)] }).get('a')).toBe(
      false
    ));
  test('an objective counts by its weight', () => {
    const state = {
      ...EMPTY,
      read: { 'list-files': 1 },
      labs: { count: 1 },
      answers: ['q-long', 'q-hidden', 'q-type', 'q-one'].map((q) => answer(q, true)),
    };
    const all = standing(data, state);
    expect(all.get('1.1')).toMatchObject({ share: 1, state: 'firm' });
    expect(all.get('1.2')).toMatchObject({ share: 0, state: 'new' });
    expect(together([...all.values()])).toBeCloseTo(3 / 6);
  });
  test('what the exam no longer asks for is neither planned nor counted', () => {
    const old = {
      ...data,
      objectives: data.objectives.map((o) => (o.topic === 'reasoning' ? { ...o, weight: 0 } : o)),
    };
    expect(plan(old, EMPTY, NOW)).toMatchObject({ lessons: 2, questions: 6 });
    const all = standing(old, { ...EMPTY, read: { assumptions: 1 } });
    expect(together([...all.values()])).toBe(0);
    expect(together([all.get('assume')!])).toBe(0.5);
  });
  test('what is left is spread over the days', () => {
    const { days, daily, next } = plan(data, { ...EMPTY, day: '2027-01-14' }, NOW);
    expect(days).toBe(4);
    expect(daily).toEqual({ lessons: 1, labs: 1, questions: 2 });
    expect(next!.id).toBe('list-files');
  });
});

describe('a course with several exams', () => {
  const data = compile(twoExams());
  const first = { ...EMPTY, goal: 'one' };
  test('exams for different objectives are parts, and one can be chosen', () => {
    expect([...parts(data)].map(([id, scope]) => [id, [...scope]])).toEqual([
      ['one', ['1.1', '1.2']],
      ['two', ['assume']],
    ]);
    expect(goalOf(data, first)!.id).toBe('one');
    expect(goalOf(data, EMPTY)).toBeNull();
    expect(goalOf(data, { ...EMPTY, goal: 'gone' })).toBeNull();
  });
  test('exams that share an objective leave nothing to choose', () => {
    const one = compile(tiny());
    expect(parts(one).size).toBe(0);
    const again = { ...one, exams: [...one.exams, { ...one.exams[0]!, id: 'again' }] };
    expect(parts(again).size).toBe(0);
    expect(goalOf(again, { ...EMPTY, goal: 'short' })).toBeNull();
  });
  test('the plan keeps to the chosen exam', () => {
    expect(plan(data, EMPTY, NOW)).toMatchObject({ lessons: 3, questions: 8, labs: 1 });
    expect(plan(data, first, NOW)).toMatchObject({ lessons: 2, questions: 6, labs: 1 });
    const second = plan(data, { ...EMPTY, goal: 'two' }, NOW);
    expect(second).toMatchObject({ lessons: 1, questions: 2, labs: 0 });
    expect(second.next!.id).toBe('assumptions');
  });
  test('each exam has its own day', () => {
    const state = { ...first, day: '2027-05-01', days: { one: '2027-01-14' } };
    expect(plan(data, state, NOW).days).toBe(4);
    expect(plan(data, { ...state, goal: 'two' }, NOW).days).toBeNull();
    expect(dayOf(data, { ...EMPTY, day: '2027-05-01', days: state.days })).toBe('2027-05-01');
  });
  test('the choice is stored, checked and merged like the rest', () => {
    const state = { ...first, days: { one: '2027-01-14' } };
    expect(parse(JSON.parse(JSON.stringify(state)))).toEqual(state);
    expect(parse({ v: 1, goal: 3, days: { one: 'soon', two: 4 } })).toEqual(EMPTY);
    expect(merge(state, { ...EMPTY, goal: 'two', days: { one: 'x', two: '2027-06-01' } })).toEqual({
      ...EMPTY,
      goal: 'one',
      days: { one: '2027-01-14', two: '2027-06-01' },
    });
  });
});

describe('storage', () => {
  test('what was written comes back', () => {
    const storage = new Memory();
    createStore({ id: 'tiny' }, storage).set((s) => ({ ...s, day: '2027-02-01' }));
    expect(createStore({ id: 'tiny' }, storage).get().day).toBe('2027-02-01');
    expect(storage.key(0)).toBe(keyOf('tiny'));
  });
  test('a browser that keeps nothing still works', () => {
    const full = new Memory();
    full.setItem = () => {
      throw new Error('full');
    };
    const store = createStore({ id: 'tiny' }, full);
    store.set((s) => ({ ...s, day: '2027-02-01' }));
    expect(store.get().day).toBe('2027-02-01');
    expect(store.keeps()).toBe(false);
    expect(createStore({ id: 'tiny' }, null).keeps()).toBe(false);
  });
  test('broken data is dropped, piece by piece', () => {
    expect(parse({ v: 2 })).toBeNull();
    expect(parse('x')).toBeNull();
    expect(
      parse({
        v: 1,
        answers: [answer('a', true), null, { q: 3 }],
        cards: { a: null, b: { due: 1, card: {} } },
        day: 'soon',
        running: 'yes',
      })
    ).toEqual({ ...EMPTY, answers: [answer('a', true)], cards: { b: { due: 1, card: {} } } });
    expect(createStore({ id: 'tiny' }, new Memory({ [keyOf('tiny')]: '{"v":1,' })).get()).toEqual(
      EMPTY
    );
  });
  test('merging loses nothing, counts nothing twice, and can be repeated', () => {
    const a = record({ ...EMPTY, read: { x: 5 } }, [answer('a', false)]);
    const b = record({ ...EMPTY, read: { x: 3, y: 4 }, day: '2027-02-01' }, [
      answer('a', false),
      answer('b', true),
    ]);
    const both = merge(a, b);
    expect(both.answers).toHaveLength(2);
    expect(both.read).toEqual({ x: 3, y: 4 });
    expect(both.day).toBe('2027-02-01');
    expect(merge(both, b)).toEqual(both);
  });
  test('the history of the first LSAT site is taken over once', () => {
    const storage = new Memory({
      'lsat-practice.attempts.v1': JSON.stringify([
        { qid: 'lr-1', correct: false, ts: 7 },
        { qid: 4 },
      ]),
      'lsat-library-read': JSON.stringify(['flaws']),
      'lsat-writing:draft:w1': 'My essay',
    });
    const state = createStore({ id: 'lsat', legacy: 'lsat-static' }, storage).get();
    expect(state.answers).toEqual([{ q: 'lr-1', ok: false, at: 7, in: 'practice' }]);
    expect(Object.keys(state.read)).toEqual(['flaws']);
    expect(state.essays.w1!.text).toBe('My essay');
    expect(createStore({ id: 'other' }, storage).get()).toEqual(EMPTY);
  });
  test('the addresses of the first LSAT site still lead somewhere', () => {
    expect(
      [
        '#lr',
        '#RC',
        '#article-flaws',
        '#catalog-modus-ponens',
        '#stats',
        '#main',
        '#article-../x',
      ].map(lsatStaticAddress)
    ).toEqual([
      'practice/index.html?topic=LR',
      'practice/index.html?topic=RC',
      'guide/flaws.html',
      'concepts/index.html#modus-ponens',
      'progress/index.html',
      null,
      null,
    ]);
  });
});

test('search wants every word, and prefers titles', () => {
  const entries: Entry[] = [
    { kind: 'Lesson', title: 'Pipes', keys: 'filters', text: 'sort and uniq', href: 'a' },
    { kind: 'Lesson', title: 'Sort', keys: '', text: 'about pipes', href: 'b' },
    { kind: 'Lab', title: 'Users', keys: 'useradd', text: '', href: 'c' },
  ];
  expect(search(entries, 'pipes').map((h) => h.entry.href)).toEqual(['a', 'b']);
  expect(search(entries, 'pipes uniq').map((h) => h.entry.href)).toEqual(['a']);
  expect(search(entries, '  ')).toEqual([]);
});
