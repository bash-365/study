import { expect, test } from 'vitest';
import { renderer } from '../src/course/markdown';

const md = renderer(({ kind, id }) =>
  id === 'gone' ? null : { href: `${kind}/${id}.html`, title: `The ${id}` }
);

test('HTML in a text is shown, and not run', () => {
  const html = md.block('<script>alert(1)</script> <img src=x onerror=alert(1)>');
  expect(html).not.toContain('<script');
  expect(html).not.toContain('<img');
});
test('links to other parts of the course', () => {
  expect(md.block('See [[lesson:pipes]] and [[concept:pipe|a pipe]].')).toMatch(
    /href="lesson\/pipes.html"[^>]*>The pipes<.*href="concept\/pipe.html"[^>]*>a pipe</
  );
});
test('code keeps its brackets', () => {
  const html = md.block('`[[ -f x ]]`\n\n```bash\n[[ $a == b ]] && echo "[[lesson:x]]"\n```');
  expect(html).toContain('[[ -f x ]]');
  expect(html).toContain('[[lesson:x]]');
  expect(html).not.toContain('href');
});
test('a letter waits for the browser', () =>
  expect(md.inline('[[option:2]] is wrong')).toContain('<b data-option="2"></b>'));
test('a callout has a title', () => {
  const html = md.block('> [!warning] Mind the *case*\n> `-A` is not `-a`.');
  expect(html).toContain('class="callout callout-warning"');
  expect(html).toMatch(/callout-title">Mind the <em>case<\/em>/);
  expect(html).toContain('<code>-A</code>');
});
test('two headings with the same words get two ids', () => {
  const page = md.page('## Tests\n\n## Tests');
  expect(new Set([...page.html.matchAll(/id="([^"]+)"/g)].map((m) => m[1])).size).toBe(2);
});
