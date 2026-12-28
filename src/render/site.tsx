import { renderToStaticMarkup } from 'react-dom/server';
import { createHash } from 'node:crypto';
import { compile, index } from '../course/data';
import type { Course } from '../course/types';
import { Document, pages } from './pages';

/** `</script>` in a text must not end the script that carries it. */
const script = (name: string, value: unknown) =>
  `globalThis.${name}=${JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028|\u2029/g, ' ')};\n`;

/** Every file of the site: path to content. */
export function site(
  course: Course,
  assets: { css: string; js: string; licences: string },
  url?: string
): Map<string, string> {
  const files = new Map<string, string>();
  files.set('data/course.js', script('__course', compile(course)));
  files.set('data/search.js', script('__search', index(course)));
  files.set('assets/study.css', assets.css);
  files.set('assets/study.js', assets.js);
  files.set('assets/licences.txt', assets.licences);
  const version = createHash('sha256')
    .update([...files.values()].join('\0'))
    .digest('hex')
    .slice(0, 10);
  const all = pages(course);
  for (const page of all)
    files.set(
      page.path,
      `<!DOCTYPE html>${renderToStaticMarkup(<Document course={course} page={page} all={all} version={version} url={url} />)}\n`
    );
  if (url) {
    const base = url.replace(/\/?$/, '/');
    files.set(
      'sitemap.xml',
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${all.map((p) => `<url><loc>${base}${p.path.replace(/index\.html$/, '')}</loc></url>`).join('\n')}\n</urlset>\n`
    );
  }
  return files;
}
