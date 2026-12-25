import { DIMS } from './carry';

/** What doesn't hang on the bar in the hand steps back: its bars most, and its name and its words as little as they can and still be read. */
const BACK = { '[data-marks]': 0.42, '[data-row]': 0.7, '[data-hand=words]': 0.87 } as const;
const REST = '[data-line]:not([data-hangs]):not([data-faint])';

/** What a bar in the hand does to itself and to the rows that don't hang on it (`hand.ts`), said to the browser once: hundreds of rows are never drawn again for it. */
export function HandStyle({ raised, still }: { raised: string; still: boolean }) {
  const parts = Object.entries(BACK);
  const back = parts.map(([part, strength]) => `[data-dims=on] ${REST} ${part}{opacity:${strength}}`).join('\n');
  const slowly = `[data-dims] ${REST} :is(${parts.map(([part]) => part).join(',')}){transition:opacity ${DIMS}ms linear}\n`;
  return <style>{`[data-lift=shadow]~svg path[fill=none]{fill:${raised}}\n${still ? '' : slowly}${back}`}</style>;
}
