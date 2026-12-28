import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { version } from '../package.json';
import { check } from './course/check';
import type { Course } from './course/types';
import { site } from './render/site';

const USAGE = `study check <course.json>
study build <course.json> --out <directory> [--url <address>]
study version

check   says what is wrong with a course file
build   checks it, and writes a static site that any web server can serve; the address is for its sitemap
`;
/** Written into each site, so that a build only ever empties a directory of its own. */
const MARK = '.study';

function main(): number {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      out: { type: 'string' },
      url: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  const [command, file] = positionals;
  if (values.help) {
    process.stdout.write(USAGE);
    return 0;
  }
  if (command === 'version') {
    process.stdout.write(`${version}\n`);
    return 0;
  }
  if (
    !command ||
    !['check', 'build'].includes(command) ||
    !file ||
    (command === 'build' && !values.out)
  ) {
    process.stderr.write(USAGE);
    return 2;
  }
  let course: Course;
  try {
    course = JSON.parse(readFileSync(file, 'utf8')) as Course;
  } catch (error) {
    process.stderr.write(`${file}: ${(error as Error).message}\n`);
    return 1;
  }
  const problems = check(course);
  if (problems.length) {
    process.stderr.write(
      `${file} has ${problems.length} problem${problems.length === 1 ? '' : 's'}:\n${problems.map((problem) => `  ${problem}`).join('\n')}\n`
    );
    return 1;
  }
  const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
  const said = `${course.title}: ${[count(course.lessons.length, 'lesson'), count(course.questions.length, 'question'), count(course.labs?.length ?? 0, 'lab'), count(course.exams?.length ?? 0, 'exam')].join(', ')}`;
  if (command === 'check') {
    process.stdout.write(`${said}. No problems.\n`);
    return 0;
  }
  const out = resolve(values.out!);
  if (existsSync(out) && readdirSync(out).length) {
    if (!existsSync(join(out, MARK))) {
      process.stderr.write(
        `${out} is not empty, and was not made by study. Choose another directory.\n`
      );
      return 1;
    }
    rmSync(out, { recursive: true });
  }
  const here = dirname(fileURLToPath(import.meta.url));
  const asset = (name: string) => readFileSync(join(here, 'assets', name), 'utf8');
  const files = site(
    course,
    { css: asset('study.css'), js: asset('study.js'), licences: asset('licences.txt') },
    values.url
  );
  files.set(MARK, 'Made by study. The next build empties this directory first.\n');
  for (const [path, content] of files) {
    mkdirSync(dirname(join(out, path)), { recursive: true });
    writeFileSync(join(out, path), content);
  }
  process.stdout.write(
    `${said}. ${[...files.keys()].filter((path) => path.endsWith('.html')).length} pages in ${out}\n`
  );
  return 0;
}

process.exitCode = main();
