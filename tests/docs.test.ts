// The documentation and the example have to know every field of the format.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { SHAPE } from '../src/course/fields';
import { SKINS } from '../src/course/check';
import { tiny } from './helpers';

type Shape = typeof SHAPE;
const text = readFileSync('docs/course-format.md', 'utf8');
const all = (shape: Shape): string[] => [
  ...shape.fields,
  ...Object.values(shape.parts ?? {}).flatMap(all),
];

test('the documentation names every field and every skin', () => {
  expect(
    [...new Set([...all(SHAPE), ...SKINS])].filter(
      (name) => !text.includes(`\`${name}\``) && !text.includes(`\`${name}: true\``)
    )
  ).toEqual([]);
});

test('the example uses every field, but for one that a single course needs, and one that is wrong for commands', () => {
  const missing: string[] = [];
  const walk = (shape: Shape, items: Record<string, unknown>[], where: string) => {
    for (const field of shape.fields) {
      const values = items.map((item) => item[field]).filter((value) => value !== undefined);
      if (!values.length) missing.push(`${where}.${field}`);
      else if (shape.parts?.[field] && field !== 'references')
        walk(shape.parts[field], values.flat() as Record<string, unknown>[], `${where}.${field}`);
    }
  };
  walk(SHAPE, [tiny() as unknown as Record<string, unknown>], 'course');
  expect(missing.sort()).toEqual(['course.legacy', 'course.questions.anyCase']);
});
