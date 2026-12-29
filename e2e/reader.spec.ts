// What a reader does, on the example course.
import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

const RIGHT = JSON.parse(readFileSync('examples/tiny.json', 'utf8')).questions as {
  ask: string;
  accept?: string[];
  options?: { text: string; right?: boolean }[];
}[];
const plain = (text: string) => text.replace(/[`*]/g, '').replace(/\s+/g, ' ').trim();

/** Answers the question on the screen. */
async function answer(page: Page, right: boolean) {
  const ask = plain(await page.locator('.ask').innerText());
  const question = RIGHT.find((q) => plain(q.ask) === ask)!;
  if (question.accept)
    return page.getByLabel('Type the answer').fill(right ? question.accept[0]! : 'nonsense');
  const wanted = question
    .options!.filter((o) => Boolean(o.right) === right)
    .slice(0, question.options!.filter((o) => o.right).length);
  for (const option of wanted)
    await page
      .locator('.option', { has: page.getByText(plain(option.text), { exact: true }) })
      .click();
}
const axe = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map(
    (v) => `${v.id}: ${v.nodes[0]!.target.join(' ')}`
  );

test('practice: right, wrong, and what comes of it', async ({ page }) => {
  await page.goto('practice/index.html?objective=1.1');
  await expect(page.getByRole('status')).toHaveText('4 questions fit');
  await page.getByRole('button', { name: 'Start' }).click();
  for (let i = 0; i < 4; i++) {
    await expect(page.getByRole('button', { name: 'Check' })).toBeDisabled();
    await answer(page, i > 0);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.locator('.why-title')).toContainText(i ? 'Right.' : 'Not right.');
    if (!i) expect(await axe(page)).toEqual([]);
    await page.getByRole('button', { name: /Next question|Finish/ }).click();
  }
  await expect(page.getByRole('heading', { name: '3 of 4 right' })).toBeFocused();
  await page.goto('review/index.html');
  await expect(page.getByText('Nothing is due')).toBeVisible();
  await page.clock.setFixedTime(Date.now() + 86_400_000);
  await page.reload();
  await expect(page.getByRole('link', { name: /Review.*1 due/ })).toBeVisible();
  await page.getByRole('button', { name: 'Review 1 question' }).click();
  await answer(page, true);
  await page.getByRole('button', { name: 'Check' }).click();
  await page.getByRole('button', { name: 'Finish' }).click();
  await page.getByRole('button', { name: 'Back to the review' }).click();
  await expect(page.getByText('Nothing is due')).toBeVisible();
});

test('practice with the keyboard alone', async ({ page, isMobile }) => {
  test.skip(isMobile);
  await page.goto('practice/index.html?objective=1.2');
  await page.getByRole('button', { name: 'Start' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.option')).toHaveCount(3);
  await page.keyboard.press('b');
  await expect(page.locator('.option').nth(1).locator('input')).toBeChecked();
  await page.keyboard.press('1');
  await expect(page.locator('.option').nth(0).locator('input')).toBeChecked();
  await page.keyboard.press('Enter');
  await expect(page.locator('.why')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('.question-head')).toContainText('2 of 2');
  await page.keyboard.press('p');
  await expect(page.locator('.question-head')).toContainText('1 of 2');
});

test('an explanation names the letters on the screen', async ({ page }) => {
  await page.goto('practice/index.html?concept=assumption');
  await page.getByRole('button', { name: 'Start' }).click();
  await answer(page, true);
  await page.getByText('Work it out step by step').click();
  await expect(page.locator('.steps')).not.toContainText('closes this gap');
  await page.getByRole('button', { name: 'Check' }).click();
  const letters = await page.locator('.why .prose b').allInnerTexts();
  const texts = ['The bus was cheap.', 'Every driver owns one car.'];
  for (const [i, letter] of letters.entries())
    await expect(page.locator('.option', { hasText: texts[i]! }).locator('.letter')).toHaveText(
      letter
    );
  await expect(page.locator('.steps')).toContainText('closes this gap');
});

test('an exam: answers survive a reload, the rest, the end, the result', async ({ page }) => {
  await page.clock.install();
  await page.goto('exams/short.html');
  await page.getByRole('button', { name: 'Start: 5 questions' }).click();
  await answer(page, true);
  await page.getByRole('button', { name: 'Flag', exact: true }).click();
  await expect(page.locator('.why')).toHaveCount(0);
  const order = await page.locator('.option').allInnerTexts();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Question 1, answered, flagged' })).toBeVisible();
  expect(await page.locator('.option').allInnerTexts()).toEqual(order);
  expect(await axe(page)).toEqual([]);
  await page.getByRole('button', { name: 'Next' }).click();
  await answer(page, false);
  await page.getByRole('button', { name: 'End this section' }).click();
  await expect(
    page.getByText('1 question without an answer counts as wrong. 1 question is flagged.')
  ).toBeVisible();
  await page.getByRole('button', { name: 'End the section' }).click();
  await expect(page.getByRole('heading', { name: 'Rest' })).toBeVisible();
  // The rest ends by itself.
  await page.clock.runFor(61_000);
  await expect(page.locator('.exam-bar')).toContainText('Section 2 of 2: Reasoning');
  await expect(page.locator('.passage')).toBeVisible();
  await answer(page, true);
  // So does the last section, and the exam is handed in as it is.
  await page.clock.runFor(4 * 60_000 + 1000);
  await expect(page.getByRole('heading', { name: '2 of 5 right, 40%' })).toBeVisible();
  await expect(page.locator('.result .question')).toHaveCount(3);
  expect(await axe(page)).toEqual([]);
  await page.getByRole('link', { name: 'Progress' }).last().click();
  await expect(page.getByRole('cell', { name: '2 of 5' })).toBeVisible();
  await page.goto('exams/index.html');
  await expect(page.getByText('Taken once, best 40%')).toBeVisible();
});

test('lessons and labs: done stays done, and the home page knows what is next', async ({
  page,
}) => {
  await page.goto('index.html');
  await page.getByRole('link', { name: /The first lesson/ }).click();
  await page.getByRole('button', { name: 'Mark as read' }).click();
  await page.goto('index.html');
  await expect(page.getByRole('link', { name: /Your next lesson/ })).toContainText('Read files');
  await page
    .getByLabel('The day of your exam')
    .fill(new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10));
  await expect(page.locator('.day [role=status]')).toContainText('days left');
  await page.goto('guide/index.html');
  await expect(page.locator('[data-lesson=list-files]').first()).toHaveClass(/is-done/);
  await page.goto('labs/count.html');
  await page.getByRole('button', { name: 'Mark as done' }).click();
  await page.goto('labs/index.html');
  await expect(page.locator('[data-lab=count]')).toHaveClass(/is-done/);
});

test('labs: what one needs is below its name, not beside it', async ({ page }) => {
  await page.goto('labs/index.html');
  const row = page.locator('[data-lab]', { has: page.locator('.quiet') }).first();
  const name = (await row.locator('.name').boundingBox())!;
  const needs = (await row.locator('.quiet').boundingBox())!;
  expect(needs.y).toBeGreaterThanOrEqual(name.y + name.height);
});

test('practice names the keys that the question has', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keys are not shown where there is no keyboard');
  await page.goto('practice/index.html?objective=1.1');
  await page.getByRole('button', { name: 'Start' }).click();
  for (let i = 0; i < 4; i++) {
    const options = await page.locator('.option').count();
    await expect(page.locator('.keys')).toContainText(
      options ? `A to ${'ABCDE'[options - 1]} choose` : 'I goes to the field'
    );
    await page.getByRole('button', { name: 'Skip' }).click();
  }
});

test('search', async ({ page, isMobile }) => {
  await page.goto('guide/read-files.html');
  if (isMobile) await page.getByRole('button', { name: /Search/ }).click();
  else await page.keyboard.press('/');
  await page.getByLabel('Search the course').fill('hidden');
  await expect(page.getByRole('dialog').getByRole('listitem').first()).toContainText('Hidden file');
  expect(await axe(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('progress goes into a file and into another browser', async ({ page, browser }) => {
  await page.goto('guide/list-files.html');
  await page.getByRole('button', { name: 'Mark as read' }).click();
  await page.goto('progress/index.html');
  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save a file' }).click();
  const file = await (await waiting).path();
  const other = await browser.newPage();
  await other.goto('progress/index.html');
  await other.getByLabel('File with progress').setInputFiles({
    name: 'x.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"course":"other"}'),
  });
  await expect(other.getByText('Nothing was changed')).toBeVisible();
  await other.getByLabel('File with progress').setInputFiles(file);
  await expect(other.getByText('Added:')).toBeVisible();
  await other.goto('guide/list-files.html');
  await expect(other.getByRole('button', { name: 'Read', exact: true })).toBeVisible();
  await other.goto('progress/index.html');
  await other.getByRole('button', { name: 'Delete everything' }).click();
  await other.getByRole('button', { name: 'Yes, delete all of it' }).click();
  await other.goto('guide/list-files.html');
  await expect(other.getByRole('button', { name: 'Mark as read' })).toBeVisible();
});

test('writing: the text stays, and the rubric adds up', async ({ page }) => {
  await page.goto('writing/index.html');
  await page.getByLabel('Your text').fill('The mayor assumes too much.');
  await page.reload();
  await expect(page.getByLabel('Your text')).toHaveValue('The mayor assumes too much.');
  await page.getByRole('button', { name: /I am done/ }).click();
  await page.getByText('Is named, and you say why').click();
  await expect(page.getByText('2 of 3 points')).toBeVisible();
});

test('the site also works from a disk, without a server', async ({ page }) => {
  await page.goto(`file://${process.cwd()}/dist-example/index.html`);
  await page.getByRole('link', { name: 'Practice', exact: true }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('.ask')).toBeVisible();
});

test('the pages can be read without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('guide/list-files.html');
  await expect(page.getByRole('heading', { name: 'The long form' })).toBeVisible();
  await context.close();
});
