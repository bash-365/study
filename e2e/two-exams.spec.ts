// A certification with two exams, as LPIC-1 has them: the reader prepares for one at a time.
import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { twoExams } from '../tests/helpers';

test('one of two exams: the plan, the practice and the progress keep to it', async ({
  page,
  isMobile,
}) => {
  const port = isMobile ? 4183 : 4182;
  const site = `http://127.0.0.1:${port}/`;
  const directory = mkdtempSync(join(tmpdir(), 'study-'));
  const file = join(directory, 'course.json');
  writeFileSync(file, JSON.stringify(twoExams()));
  const program = spawn('node', ['dist/study.mjs', 'serve', file, '--port', String(port)]);
  let said = '';
  program.stdout.on('data', (data) => (said += data));
  try {
    await expect.poll(() => said).toContain(site);
    await page.clock.setFixedTime(new Date('2027-01-10T12:00:00'));
    await page.goto(site);
    await expect(page.locator('.topics')).toContainText('4 of 4 questions in Exam one');
    const today = page.locator('.today');
    await expect(today.getByRole('link')).toContainText('The first lesson');
    // A day from before the choice was meant for the exam that is chosen first.
    await page.getByLabel('The day of your exam').fill('2027-01-12');
    await expect(today).toContainText('2 days left. That is about 2 lessons, 4 questions, 1 lab');
    await page.getByLabel('You prepare for').selectOption('Exam two');
    await expect(page.getByLabel('The day of your exam')).toHaveValue('2027-01-12');
    await expect(today).toContainText('2 days left. That is about 1 lesson, 1 question a day');
    await expect(today.getByRole('link')).toContainText('What an argument assumes');
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);

    // Practice begins with that exam, also after a reload, and can still show the other one.
    await page.goto(`${site}practice/index.html`);
    const fit = page.getByRole('status');
    await expect(page.getByRole('combobox', { name: 'Exam', exact: true })).toHaveValue('two');
    await expect(fit).toHaveText('2 questions fit');
    await expect(page.getByRole('combobox', { name: 'Topic' }).getByRole('option')).toHaveCount(2);
    await page.getByRole('combobox', { name: 'Exam', exact: true }).selectOption('Both exams');
    await expect(fit).toHaveText('8 questions fit');
    await page.getByLabel('Answers').selectOption('To type');
    await expect(fit).toHaveText('1 question fits');
    await page.goto(`${site}practice/index.html?objective=1.2`);
    await expect(fit).toHaveText('2 questions fit');

    await page.goto(`${site}progress/index.html`);
    const exams = page.getByRole('region', { name: 'By exam' });
    await expect(exams.getByRole('listitem')).toHaveText([
      /Exam one no mock exam yet\s*0%/,
      /Exam two no mock exam yet\s*0%/,
    ]);
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  } finally {
    program.kill();
    rmSync(directory, { recursive: true });
  }
});
