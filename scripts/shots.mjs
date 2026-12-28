// Pictures of a built site, for a look at it: node scripts/shots.mjs <site> <directory> [page …]
import { chromium, devices } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const [site, out, ...pages] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
await Promise.all(
  [
    ['wide', { viewport: { width: 1280, height: 860 } }, 'light'],
    ['phone', devices['Pixel 7'], 'dark'],
  ].map(async ([name, device, colorScheme]) => {
    const context = await browser.newContext({ ...device, colorScheme, reducedMotion: 'reduce' });
    await Promise.all(
      pages.map(async (path) => {
        const page = await context.newPage();
        await page.goto(`file://${resolve(site)}/${path}`);
        if (path.startsWith('practice/')) {
          await page.getByRole('button', { name: 'Start' }).click();
          // The first question may be one to type an answer to.
          const option = page.locator('.option').first();
          await page.locator('.ask').waitFor();
          if (await option.count()) await option.click();
        }
        await page.screenshot({
          path: `${out}/${name}-${path.split('?')[0].replaceAll('/', '-').replace('.html', '')}.png`,
          fullPage: name === 'wide',
        });
      })
    );
  })
);
await browser.close();
