import { useMemo } from 'react';
import { letter } from '../lib/mark';

/** HTML from the course's own Markdown. `order` tells which letter an option has on this screen. */
export function Html({
  html,
  order,
  className,
  inline,
  id,
}: {
  html: string;
  order?: number[];
  className?: string;
  inline?: boolean;
  id?: string;
}) {
  const filled = useMemo(
    () => ({
      __html: html.replace(
        /<b data-option="(\d+)"><\/b>/g,
        (_, n: string) => `<b>${letter(Math.max(0, order?.indexOf(Number(n) - 1) ?? 0))}</b>`
      ),
    }),
    [html, order]
  );
  return inline ? (
    <span id={id} className={className} dangerouslySetInnerHTML={filled} />
  ) : (
    <div id={id} className={className} dangerouslySetInnerHTML={filled} />
  );
}
