// `study serve` as a person uses it: the built program, a course file, and a browser.
import { expect, test } from '@playwright/test';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PORT = 4181;

test('serve: a course on this computer, and its changes after a reload', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'the same program for each screen');
  const directory = mkdtempSync(join(tmpdir(), 'study-'));
  const file = join(directory, 'course.json');
  const course = JSON.parse(readFileSync('examples/tiny.json', 'utf8')) as { title: string };
  writeFileSync(file, JSON.stringify(course));
  const program = spawn('node', ['dist/study.mjs', 'serve', file, '--port', String(PORT)]);
  let said = '';
  program.stdout.on('data', (data) => (said += data));
  program.stderr.on('data', (data) => (said += data));
  try {
    await expect.poll(() => said).toContain(`http://127.0.0.1:${PORT}/`);
    await page.goto(`http://127.0.0.1:${PORT}/`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(course.title);
    await page.getByRole('link', { name: 'Guide', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Guide');

    // A mistake is reported, and the reader keeps the site that worked.
    writeFileSync(file, JSON.stringify({ ...course, title: '' }));
    await expect.poll(() => said).toContain('The site stays as it was');
    await page.goto(`http://127.0.0.1:${PORT}/`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(course.title);

    writeFileSync(file, JSON.stringify({ ...course, title: 'Another title' }));
    await expect.poll(() => said).toContain('Changed: reload the page');
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Another title');

    const second = spawn('node', ['dist/study.mjs', 'serve', file, '--port', String(PORT)]);
    expect((await once(second, 'exit'))[0]).toBe(1);
  } finally {
    program.kill();
    rmSync(directory, { recursive: true });
  }
});
