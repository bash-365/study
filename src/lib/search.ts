export interface Entry {
  kind: 'Lesson' | 'Concept' | 'Lab';
  title: string;
  href: string;
  /** Headings and terms: a hit here counts more than one in the text. */
  keys: string;
  text: string;
}
export interface Hit {
  entry: Entry;
  snippet: string;
}

const split = (text: string) =>
  text
    .toLowerCase()
    .split(/[\s,;()"']+/)
    .filter(Boolean);

/** Every word of the query has to be there. */
export function search(entries: Entry[], query: string, most = 12): Hit[] {
  const words = split(query);
  if (!words.length) return [];
  const hits: { entry: Entry; points: number }[] = [];
  for (const entry of entries) {
    const title = entry.title.toLowerCase();
    const keys = entry.keys.toLowerCase();
    const text = entry.text.toLowerCase();
    let points = 0;
    for (const word of words) {
      const here =
        (title.includes(word) ? 8 : 0) +
        (split(keys).includes(word) ? 6 : keys.includes(word) ? 3 : 0) +
        (text.includes(word) ? 1 + Math.min(3, text.split(word).length - 2) / 3 : 0);
      if (!here) {
        points = 0;
        break;
      }
      points += here;
    }
    if (points) hits.push({ entry, points });
  }
  return hits
    .sort((a, b) => b.points - a.points)
    .slice(0, most)
    .map(({ entry }) => ({ entry, snippet: snippet(entry.text, words) }));
}

function snippet(text: string, words: string[]): string {
  const at = Math.max(
    0,
    ...words
      .map((word) => text.toLowerCase().indexOf(word))
      .filter((i) => i >= 0)
      .slice(0, 1)
  );
  const from = Math.max(0, text.lastIndexOf(' ', Math.max(0, at - 50)) + 1);
  return (
    (from ? '… ' : '') +
    text.slice(from, from + 150).trim() +
    (from + 150 < text.length ? ' …' : '')
  );
}
