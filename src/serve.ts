// `study serve`: a course on this computer, for its reader and for the person who writes it.
import { createServer, type Server } from 'node:http';
import { extname } from 'node:path';

export type Files = Map<string, string>;

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

/** The file at an address, or where to go instead. Only what the build made can be asked for. */
export function find(
  files: Files,
  address: string
): { type: string; body: string } | { to: string } | null {
  let path: string;
  try {
    path = decodeURIComponent(address.split(/[?#]/)[0]!).slice(1);
  } catch {
    return null;
  }
  // The pages link to each other relatively, so a directory needs its slash.
  if (files.has(`${path}/index.html`)) return { to: `/${path}/` };
  const file = path === '' || path.endsWith('/') ? `${path}index.html` : path;
  const body = files.get(file);
  const type = TYPES[extname(file)];
  return body === undefined || !type ? null : { type, body };
}

/** Serves what `files` gives at that moment: to this computer only, unless `host` says otherwise. */
export function serve(files: () => Files, port: number, host = '127.0.0.1'): Promise<Server> {
  const server = createServer((request, response) => {
    const found = find(files(), request.url ?? '/');
    if (request.method !== 'GET' && request.method !== 'HEAD')
      response.writeHead(405, { allow: 'GET, HEAD' }).end();
    else if (!found) response.writeHead(404, { 'content-type': TYPES['.txt'] }).end('Not found\n');
    else if ('to' in found) response.writeHead(301, { location: found.to }).end();
    else
      response
        .writeHead(200, { 'content-type': found.type, 'cache-control': 'no-store' })
        .end(request.method === 'HEAD' ? undefined : found.body);
  });
  return new Promise((done, failed) => {
    server.once('error', failed);
    server.listen(port, host, () => done(server));
  });
}
