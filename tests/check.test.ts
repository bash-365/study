import { expect, test } from 'vitest';
import { check } from '../src/course/check';
import type { Course } from '../src/course/types';
import { tiny } from './helpers';

const broken = (change: (course: Course) => void) => {
  const course = tiny();
  change(course);
  return check(course).join('\n');
};

test('the example has no problems', () => expect(check(tiny())).toEqual([]));

test('something else than a course is refused without an exception', () => {
  for (const other of [null, 3, 'x', [], {}, { schema: 'study/course/v9' }])
    expect(check(other).length).toBeGreaterThan(0);
});

test.each<[string, (course: Course) => void, RegExp]>([
  [
    'an unknown objective',
    (c) => {
      c.questions[0]!.objective = 'nowhere';
    },
    /q-long.*nowhere/,
  ],
  [
    'the same id twice',
    (c) => {
      c.questions[1]!.id = 'q-long';
    },
    /q-long/,
  ],
  [
    'the same question twice',
    (c) => {
      Object.assign(c.questions[1]!, {
        ask: c.questions[0]!.ask,
        options: c.questions[0]!.options,
      });
    },
    /asks the same/,
  ],
  [
    'no right option',
    (c) => {
      delete c.questions[0]!.options![0]!.right;
    },
    /q-long/,
  ],
  [
    'two answers, and the text does not say so',
    (c) => {
      c.questions[1]!.ask = 'Which command shows hidden files?';
    },
    /q-hidden/,
  ],
  [
    'a link to a lesson that does not exist',
    (c) => {
      c.lessons[0]!.body += ' [[lesson:gone]]';
    },
    /gone/,
  ],
  [
    'a letter for an option that does not exist',
    (c) => {
      c.questions[0]!.why += ' [[option:9]]';
    },
    /q-long/,
  ],
  [
    'an exam that wants more questions than there are',
    (c) => {
      c.exams![0]!.sections[0]!.pick[0]!.count = 40;
    },
    /short/,
  ],
  [
    'a link that is not https',
    (c) => {
      c.lessons[1]!.references = [{ title: 'x', url: 'http://example.org' }];
    },
    /http/,
  ],
  [
    'a script as a link',
    (c) => {
      c.links = [{ title: 'x', url: 'javascript:alert(1)' }];
    },
    /link/i,
  ],
  [
    'a misspelled field',
    (c) => {
      Object.assign(c.questions[0]!.options![1]!, { rigth: true });
    },
    /q-long.*rigth/,
  ],
  [
    'a heading of the first level',
    (c) => {
      c.lessons[1]!.body = '# Title';
    },
    /read-files/,
  ],
])('%s is found', (_, change, message) => expect(broken(change)).toMatch(message));
