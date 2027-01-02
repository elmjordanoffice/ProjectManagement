import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { ON_SCREEN, type OnPaper } from './sheet';

/**
 * What stands on a sheet beside each other and across it, whatever paper is in the printer: the browser makes it smaller to fit
 * the sheet, but by a quarter and no more, and cuts the rest away. So these are what A4 and Letter both have room for then.
 */
const UPRIGHT = { width: 900, height: 1240 };
const LYING = { width: 1280, height: 860 };
const larger = (by: number): typeof LYING => ({ width: LYING.width * by, height: LYING.height * by });
/** A grid tells its tiles how wide they are, they their parts, and those theirs. */
const TIMES = 4;

const TILES = '[data-testid="tile"], [data-testid="tile-lead"]';
/** A tile that takes more of a sheet than this goes over two, between its rows: kept whole it would leave the sheet before it empty. */
const MOST = 0.5;

/**
 * The page alone, from its first line to its last, black on white. What isn't on the way to it is left out, whatever scrolls
 * is as long as what it holds, without the room it keeps for a bar at its foot, and a sheet ends between two things wherever
 * they are shorter than a sheet. A browser makes smaller only what is too wide at the right, so an Arabic page starts at the
 * left as well, and reads from the right inside that.
 */
const sheetOf = ({ width, height }: typeof LYING) => `
@page { ${width > height ? 'size: landscape; ' : ''}margin: 12mm; }
html, body { height: auto !important; overflow: visible !important; direction: ltr !important; background: #fff !important; }
[data-printed] { background: none !important; }
[data-printed='way'] { display: block !important; position: static !important; width: auto !important; height: auto !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; transform: none !important; }
[data-printed='way'] > :not([data-printed]), [data-paper='off'] { display: none !important; }
#root[data-printed] { width: ${width}px !important; zoom: ${Math.min(1, LYING.width / width)}; direction: ${document.documentElement.dir || 'ltr'}; }
[data-printed='long'], [data-printed='scrolls'], [data-printed='page'] { height: auto !important; max-height: none !important; min-height: 0 !important; overflow: visible !important; }
[data-printed='scrolls'] > * { padding-bottom: 0 !important; }
[data-printed='held'] { position: relative !important; inset: auto !important; }
[data-printed] * { animation: none !important; transition: none !important; content-visibility: visible !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
${TILES}, [role='row'], [role='listitem'], [role='figure'], [role='img'], [lang][dir]:not([data-printed]) { break-inside: avoid; }
[data-tall] { break-inside: auto !important; }
[role='heading'] { break-after: avoid; }
`;

/** A page of its own paper prints that paper: a report, a closure pack. Any other prints all of what stands between its bars. */
const pageItself = () => document.querySelector<HTMLElement>('[data-sheet]') ?? document.querySelector<HTMLElement>('#main, [role="main"]');

const SCROLLS = /auto|scroll/;

/** Marks what is printed and how, on a sheet as high as `height`. Says by how much what it holds is wider than the sheet. */
function mark(page: HTMLElement, height: number): number {
  const sideways: HTMLElement[] = [];
  const held: HTMLElement[] = [];
  const scrolls: HTMLElement[] = [];
  const long = new Set<HTMLElement>();
  for (const part of page.querySelectorAll<HTMLElement>('*')) {
    const { overflowX, overflowY, position } = getComputedStyle(part);
    if (position === 'sticky' || position === 'fixed') held.push(part);
    if (!SCROLLS.test(overflowX) && !SCROLLS.test(overflowY)) continue;
    if (SCROLLS.test(overflowX)) sideways.push(part);
    scrolls.push(part);
    for (let at = part.parentElement; at && at !== page && !long.has(at); at = at.parentElement) long.add(at);
  }
  for (const part of held) part.dataset.printed = 'held';
  for (const part of long) part.dataset.printed = 'long';
  for (const part of scrolls) part.dataset.printed = 'scrolls';
  page.dataset.printed = 'page';
  for (const tile of page.querySelectorAll<HTMLElement>(TILES)) if (tile.offsetHeight > height * MOST) tile.dataset.tall = '';
  for (let at = page.parentElement; at && at !== document.documentElement; at = at.parentElement) at.dataset.printed = 'way';
  return Math.max(0, ...sideways.map((part) => part.scrollWidth - part.clientWidth));
}

const unmark = () =>
  document.querySelectorAll<HTMLElement>('[data-printed], [data-tall]').forEach((part) => {
    delete part.dataset.printed;
    delete part.dataset.tall;
  });

/** Where everything that scrolls stood, to be put back: what is as long as its content stands at its head. */
function places(page: HTMLElement): () => void {
  const stood = [...page.querySelectorAll('*')].flatMap((part) => (part.scrollTop || part.scrollLeft ? [[part, part.scrollTop, part.scrollLeft] as const] : []));
  return () => {
    for (const [part, top, left] of stood) {
      part.scrollTop = top;
      part.scrollLeft = left;
    }
  };
}

/**
 * A browser prints what its window shows: the bars, as much of the page as fits, and a dark page's white words on white. So
 * from the moment it asks until it has done, the page is drawn on a sheet. It says so as it starts and waits for nothing, which
 * is why all of it happens at once. What is wider than an upright sheet, as the Schedule's days are, has one that lies.
 */
export function useOnPaper(): OnPaper {
  const [paper, setPaper] = useState(ON_SCREEN);
  useEffect(() => {
    let back: (() => void) | null = null;
    const draw = (sheet: OnPaper['sheet']) => {
      for (let n = 0; n < TIMES; n++) flushSync(() => setPaper((was) => ({ sheet, drawn: was.drawn + 1 })));
    };
    const starts = () => {
      const page = pageItself();
      if (back || !page) return;
      const put = places(page);
      const style = document.head.appendChild(document.createElement('style'));
      const on = (sheet: typeof UPRIGHT) => {
        unmark();
        style.textContent = sheetOf(sheet);
        mark(pageItself() ?? page, sheet.height);
        draw(sheet);
        unmark();
        return mark(pageItself() ?? page, sheet.height);
      };
      // What one that lies has no room for either, a table of many columns, makes that one wider: all on it is smaller, and nothing is cut.
      if (on(UPRIGHT) > 1) {
        const more = on(LYING);
        if (more > 1) on(larger(1 + more / LYING.width));
      }
      back = () => {
        unmark();
        style.remove();
        draw(null);
        put();
      };
    };
    const ends = () => {
      back?.();
      back = null;
    };
    window.addEventListener('beforeprint', starts);
    window.addEventListener('afterprint', ends);
    return () => {
      window.removeEventListener('beforeprint', starts);
      window.removeEventListener('afterprint', ends);
      ends();
    };
  }, []);
  return paper;
}
