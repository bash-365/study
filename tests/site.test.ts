import { expect, test } from 'vitest';
import { site } from '../src/render/site';
import { tiny } from './helpers';

const files = site(tiny(), { js: '', css: '', licences: '' }, 'https://example.org/tiny/');
const pages = [...files].filter(([path]) => path.endsWith('.html')) as [string, string][];

test('every link inside the site leads to a page, and to a place on it', () => {
  const missing: string[] = [];
  for (const [path, html] of pages) {
    for (const [, target] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^(https:|mailto:|data:)/.test(target!)) continue;
      const url = new URL(target!.replaceAll('&amp;', '&'), `https://x.test/${path}`);
      const file = files.get(url.pathname.slice(1));
      const id = decodeURIComponent(url.hash.slice(1));
      if (file === undefined || (id && !String(file).includes(`id="${id}"`)))
        missing.push(`${path}: ${target}`);
    }
  }
  expect(missing).toEqual([]);
});
test('no address begins at the top of the server, so the site works in any directory', () => {
  for (const [path, html] of pages) expect(html.match(/(?:href|src)="\/[^"]*"/g), path).toBeNull();
});
test('every page has a title of its own, one h1, a language and a description', () => {
  const titles = pages.map(([, html]) => /<title>(.*?)<\/title>/.exec(html)![1]);
  expect(new Set(titles).size).toBe(titles.length);
  for (const [path, html] of pages) {
    expect(html.match(/<h1[ >]/g), path).toHaveLength(1);
    expect(html, path).toMatch(/<html lang="en"/);
    expect(html, path).toMatch(/<meta name="description" content="[^"]{10,}/);
  }
});
test('the right answers are in no page', () => {
  for (const [path, html] of pages)
    expect(html, path).not.toContain('Nothing else happened that made people drive less');
});
test('nothing is loaded from another server', () => {
  for (const [path, html] of pages)
    expect(
      html
        .match(/<(?:script|link|img|iframe)[^>]+(?:src|href)="https?:[^"]*"/g)
        ?.filter((tag) => !tag.includes('canonical')) ?? [],
      path
    ).toEqual([]);
});
