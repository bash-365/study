import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  watchFile,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { version } from '../package.json';
import { check } from './course/check';
import type { Course } from './course/types';
import { site } from './render/site';
import { type Files, serve } from './serve';

/** The same each time: a browser keeps the progress of a reader by address, and the port is in it. */
const PORT = 4180;
const USAGE = `study check <course.json>
study build <course.json> --out <directory> [--url <address>]
study serve <course.json> [--port <number>] [--host <address>]
study version

check   says what is wrong with a course file
build   checks it, and writes a static site that any web server can serve; the address is for its sitemap
serve   checks it, and shows the site on this computer, at port ${PORT}; a change of the file is there after a reload.
        With --host, others can open it too: 0.0.0.0 is for a container
`;
/** Written into each site, so that a build only ever empties a directory of its own. */
const MARK = '.study';

/** The course in a file, or what is wrong with it. */
function load(file: string): Course | string {
  let course: Course;
  try {
    course = JSON.parse(readFileSync(file, 'utf8')) as Course;
  } catch (error) {
    return `${file}: ${(error as Error).message}\n`;
  }
  const problems = check(course);
  return problems.length
    ? `${file} has ${problems.length} problem${problems.length === 1 ? '' : 's'}:\n${problems.map((problem) => `  ${problem}`).join('\n')}\n`
    : course;
}

function summary(course: Course): string {
  const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
  return `${course.title}: ${[count(course.lessons.length, 'lesson'), count(course.questions.length, 'question'), count(course.labs?.length ?? 0, 'lab'), count(course.exams?.length ?? 0, 'exam')].join(', ')}`;
}

function make(course: Course, url?: string): Files {
  const here = dirname(fileURLToPath(import.meta.url));
  const asset = (name: string) => readFileSync(join(here, 'assets', name), 'utf8');
  return site(
    course,
    { css: asset('study.css'), js: asset('study.js'), licences: asset('licences.txt') },
    url
  );
}

function build(course: Course, directory: string, url?: string): number {
  const out = resolve(directory);
  if (existsSync(out) && readdirSync(out).length) {
    if (!existsSync(join(out, MARK))) {
      process.stderr.write(
        `${out} is not empty, and was not made by study. Choose another directory.\n`
      );
      return 1;
    }
    rmSync(out, { recursive: true });
  }
  const files = make(course, url);
  files.set(MARK, 'Made by study. The next build empties this directory first.\n');
  for (const [path, content] of files) {
    mkdirSync(dirname(join(out, path)), { recursive: true });
    writeFileSync(join(out, path), content);
  }
  process.stdout.write(
    `${summary(course)}. ${[...files.keys()].filter((path) => path.endsWith('.html')).length} pages in ${out}\n`
  );
  return 0;
}

async function show(course: Course, file: string, port: number, host: string): Promise<number> {
  let files = make(course);
  try {
    await serve(() => files, port, host);
  } catch (error) {
    const taken = (error as NodeJS.ErrnoException).code === 'EADDRINUSE';
    process.stderr.write(
      taken
        ? `Port ${port} is in use. Stop the program that has it, or choose another with --port. Your progress stays with the port you had.\n`
        : `${(error as Error).message}\n`
    );
    return 1;
  }
  process.stdout.write(`${summary(course)}\nhttp://${host}:${port}/  (Ctrl+C stops it)\n`);
  // The first process of a container gets no default for these, and would only stop when it is killed.
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => process.exit(0));
  // Asked again and again, because an editor may replace the file, which ends other ways to watch it.
  watchFile(file, { interval: 300 }, ({ size }) => {
    // Gone or empty: somebody is writing it.
    if (!size) return;
    const next = load(file);
    if (typeof next === 'string') {
      process.stderr.write(`${next}The site stays as it was.\n`);
      return;
    }
    files = make(next);
    process.stdout.write(`${summary(next)}. Changed: reload the page.\n`);
  });
  return 0;
}

async function main(): Promise<number> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      out: { type: 'string' },
      url: { type: 'string' },
      port: { type: 'string' },
      host: { type: 'string', default: '127.0.0.1' },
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
  const port = Number(values.port ?? PORT);
  if (
    !command ||
    !['check', 'build', 'serve'].includes(command) ||
    !file ||
    (command === 'build' && !values.out) ||
    !(Number.isInteger(port) && port > 0 && port < 65536)
  ) {
    process.stderr.write(USAGE);
    return 2;
  }
  const course = load(file);
  if (typeof course === 'string') {
    process.stderr.write(course);
    return 1;
  }
  if (command === 'build') return build(course, values.out!, values.url);
  if (command === 'serve') return show(course, file, port, values.host);
  process.stdout.write(`${summary(course)}. No problems.\n`);
  return 0;
}

process.exitCode = await main();
