// Serves a built site below a path, as GitHub Pages does. Only for tests.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const root = process.env.STUDY_SITE ?? 'dist-example';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.xml': 'application/xml',
};
createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://x').pathname);
  const file = join(root, normalize(path.replace(/^\/deep\/down\//, '/')));
  if (
    !path.startsWith('/deep/down/') ||
    !file.startsWith(root) ||
    !existsSync(file) ||
    !statSync(file).isFile()
  )
    return response.writeHead(404).end('Not found');
  response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
}).listen(Number(process.argv[2] ?? 4179), '127.0.0.1');
