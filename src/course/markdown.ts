// The Markdown of a course: CommonMark, tables, GitHub's callouts, and links inside the course
// written as [[lesson:103.7]] or [[concept:contrapositive|the contrapositive]].
import MarkdownIt from 'markdown-it';

export type LinkKind = 'lesson' | 'concept' | 'lab' | 'topic' | 'exam' | 'option';
export interface CourseLink {
  kind: LinkKind;
  id: string;
  text?: string;
}
/** Address and name of a link's target; null if there is none. */
export type Resolve = (link: CourseLink) => { href: string; title: string } | null;

export const LINK = /\[\[(lesson|concept|lab|topic|exam|option):([^\]|]+)(?:\|([^\]]+))?\]\]/;
const CALLOUT = /^\[!(\w+)\][ \t]*(.*)$/;
const CALLOUTS: Record<string, string> = {
  note: 'Note',
  tip: 'Tip',
  important: 'Important',
  warning: 'Warning',
  caution: 'Careful',
  example: 'Example',
  trap: 'Trap',
  takeaway: 'Remember',
};

export interface Heading {
  id: string;
  text: string;
  level: number;
}

export function slug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[`*_]/g, '')
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-|-$/g, '') || 'section'
  );
}

function create(resolve: Resolve) {
  const md = new MarkdownIt({ html: false, linkify: false, typographer: false });

  md.inline.ruler.before('link', 'course-link', (state, silent) => {
    if (!state.src.startsWith('[[', state.pos)) return false;
    const match = LINK.exec(state.src.slice(state.pos));
    if (!match || match.index !== 0) return false;
    if (!silent) {
      const kind = match[1] as LinkKind;
      const id = match[2]!.trim();
      if (kind === 'option') {
        // Options are shuffled, so their letter is only known on the screen: app/Html.tsx fills it in.
        state.push('option', '', 0).meta = { option: Number(id) };
      } else {
        const target = resolve({ kind, id, text: match[3] });
        const open = state.push('link_open', 'a', 1);
        open.attrSet('href', target?.href ?? '#');
        open.attrSet('class', `to-${kind}`);
        state.push('text', '', 0).content = match[3] ?? target?.title ?? id;
        state.push('link_close', 'a', -1);
      }
    }
    state.pos += match[0].length;
    return true;
  });
  md.renderer.rules.option = (tokens, i) =>
    `<b data-option="${Number(tokens[i]!.meta?.option)}"></b>`;

  // > [!tip] Title      becomes a box with that title
  md.core.ruler.after('inline', 'callouts', (state) => {
    const tokens = state.tokens;
    for (let i = 0; i < tokens.length - 2; i++) {
      if (tokens[i]!.type !== 'blockquote_open' || tokens[i + 2]!.type !== 'inline') continue;
      const inline = tokens[i + 2]!;
      const [first = '', ...rest] = inline.content.split('\n');
      const match = CALLOUT.exec(first);
      const kind = match?.[1]?.toLowerCase();
      if (!match || !kind) continue;
      let depth = 0;
      for (let j = i; j < tokens.length; j++) {
        if (tokens[j]!.type === 'blockquote_open') depth++;
        else if (tokens[j]!.type === 'blockquote_close' && --depth === 0) {
          tokens[j]!.tag = 'aside';
          break;
        }
      }
      tokens[i]!.tag = 'aside';
      tokens[i]!.attrSet('class', `callout callout-${kind}`);
      const title = new state.Token('html_block', '', 0);
      title.content = `<p class="callout-title">${md.renderInline(match[2] || CALLOUTS[kind] || kind)}</p>\n`;
      inline.content = rest.join('\n');
      inline.children = [];
      state.md.inline.parse(inline.content, state.md, state.env, inline.children);
      if (inline.content) tokens.splice(i + 1, 0, title);
      else tokens.splice(i + 1, 3, title);
    }
  });

  md.core.ruler.push('headings', (state) => {
    const headings = ((state.env as { headings?: Heading[] }).headings ??= []);
    const used = new Set<string>();
    state.tokens.forEach((token, i) => {
      if (token.type !== 'heading_open') return;
      const text = (state.tokens[i + 1]!.children ?? [])
        .filter((t) => t.type === 'text' || t.type === 'code_inline')
        .map((t) => t.content)
        .join('');
      let id = slug(text);
      for (let n = 2; used.has(id); n++) id = `${slug(text)}-${n}`;
      used.add(id);
      token.attrSet('id', id);
      headings.push({ id, text, level: Number(token.tag.slice(1)) });
    });
  });

  // A wide table scrolls by itself, and can be reached with the keyboard to do so.
  md.renderer.rules.table_open = () =>
    '<div class="table" tabindex="0" role="group" aria-label="Table"><table>\n';
  md.renderer.rules.table_close = () => '</table></div>\n';
  md.renderer.rules.fence = (tokens, i) => {
    const token = tokens[i]!;
    const language = md.utils.escapeHtml(token.info.trim().split(/\s+/)[0] ?? '');
    return `<pre tabindex="0"${language ? ` data-language="${language}"` : ''}><code>${md.utils.escapeHtml(token.content)}</code></pre>\n`;
  };
  const open = md.renderer.rules.link_open;
  md.renderer.rules.link_open = (tokens, i, options, env, self) => {
    if (/^https?:/.test(String(tokens[i]!.attrGet('href') ?? '')))
      tokens[i]!.attrSet('rel', 'noopener');
    return open ? open(tokens, i, options, env, self) : self.renderToken(tokens, i, options);
  };
  return md;
}

export interface Renderer {
  block(text: string): string;
  inline(text: string): string;
  page(text: string): { html: string; headings: Heading[] };
}

export function renderer(resolve: Resolve): Renderer {
  const md = create(resolve);
  return {
    block: (text) => md.render(text, {}),
    inline: (text) => md.renderInline(text, {}),
    page(text) {
      const env: { headings?: Heading[] } = {};
      const html = md.render(text, env);
      return { html, headings: env.headings ?? [] };
    },
  };
}

/** Every link of a text, for the check: those inside the course, and the addresses. */
export function links(text: string): { inside: CourseLink[]; outside: string[] } {
  const inside: CourseLink[] = [];
  const outside: string[] = [];
  const md = create((link) => {
    inside.push(link);
    return null;
  });
  const walk = (tokens: ReturnType<typeof md.parse>) => {
    for (const token of tokens) {
      if (token.type === 'link_open' && !/^to-/.test(String(token.attrGet('class') ?? '')))
        outside.push(String(token.attrGet('href') ?? ''));
      if (token.type === 'image') outside.push(String(token.attrGet('src') ?? ''));
      if (token.type === 'option') inside.push({ kind: 'option', id: String(token.meta?.option) });
      if (token.children) walk(token.children);
    }
  };
  walk(md.parse(text, {}));
  return { inside, outside };
}

/** The words of a text, for the search. */
export function words(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}
