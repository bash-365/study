import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { readdirSync } from 'node:fs';

const site = process.env.STUDY_SITE ?? 'dist-example';
// Of a large course, a few pages of each kind stand for the others.
const all = readdirSync(site, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.html'))
  .sort();
const kinds = Map.groupBy(all, (file) =>
  file.endsWith('index.html') ? file : file.split('/')[0]!
);
const pages = [...kinds.values()].flatMap((files) => files.slice(0, 4));

for (const theme of ['light', 'dark'] as const) {
  for (const path of pages) {
    test(`${path} in ${theme}: accessible, no errors, nothing wider than the screen`, async ({
      page,
      baseURL,
    }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(String(error)));
      page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
      page.on(
        'request',
        (request) =>
          !request.url().startsWith(new URL('/', baseURL).href) &&
          errors.push(`asks another server: ${request.url()}`)
      );
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('data-bs-theme', theme);
      await expect(page.getByRole('button', { name: /colours/ })).toBeVisible();
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze();
      expect(
        violations.map(
          (v) =>
            `${v.id}: ${v.nodes
              .slice(0, 3)
              .map((n) => n.target.join(' '))
              .join(' | ')}`
        )
      ).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        )
      ).toBeLessThanOrEqual(0);
      expect(errors).toEqual([]);
    });
  }
}
