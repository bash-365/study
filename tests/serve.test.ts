// @vitest-environment node
import type { AddressInfo } from 'node:net';
import { expect, test } from 'vitest';
import { find, serve } from '../src/serve';

const files = new Map([
  ['index.html', 'home'],
  ['guide/index.html', 'guide'],
  ['guide/103.7.html', 'lesson'],
  ['assets/study.css', 'css'],
]);

test('an address leads to its file, with or without what follows it', () => {
  expect(find(files, '/')).toMatchObject({ body: 'home', type: 'text/html; charset=utf-8' });
  expect(find(files, '/guide/')).toMatchObject({ body: 'guide' });
  expect(find(files, '/guide/103.7.html?x=1#y')).toMatchObject({ body: 'lesson' });
  expect(find(files, '/assets/study.css?abc')).toMatchObject({ type: 'text/css; charset=utf-8' });
});
test('a directory gets its slash, as the links on its page are relative', () => {
  expect(find(files, '/guide')).toEqual({ to: '/guide/' });
});
test('nothing but the site can be asked for', () => {
  for (const address of ['/../package.json', '/%2e%2e/package.json', '//etc/passwd', '/%', '/nope'])
    expect(find(files, address), address).toBeNull();
});
test('serves this computer only, and what the site is at that moment', async () => {
  let now = files;
  const server = await serve(() => now, 0);
  try {
    const { address, port } = server.address() as AddressInfo;
    expect(address).toBe('127.0.0.1');
    const get = (path: string, init?: RequestInit) =>
      fetch(`http://127.0.0.1:${port}${path}`, init);
    expect(await (await get('/')).text()).toBe('home');
    now = new Map([['index.html', 'new']]);
    expect(await (await get('/')).text()).toBe('new');
    expect((await get('/guide/')).status).toBe(404);
    expect((await get('/', { method: 'POST' })).status).toBe(405);
    await expect(serve(() => now, port)).rejects.toMatchObject({ code: 'EADDRINUSE' });
  } finally {
    server.close();
  }
});
test('serves others only when it is told to, as in a container', async () => {
  const server = await serve(() => files, 0, '0.0.0.0');
  try {
    expect((server.address() as AddressInfo).address).toBe('0.0.0.0');
  } finally {
    server.close();
  }
});
