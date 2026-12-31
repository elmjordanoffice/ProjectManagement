import { DIMS, QUIET } from './carry';

const REST = '[data-line]:not([data-hangs]):not([data-faint]) [data-marks]';

/** What a bar in the hand does to itself and to the bars that don't hang on it (`hand.ts`), said to the browser once: hundreds of rows are never drawn again for it. */
export function HandStyle({ raised, still }: { raised: string; still: boolean }) {
  const slowly = `[data-dims] ${REST}{transition:opacity ${DIMS}ms linear}\n`;
  return <style>{`[data-lift=shadow]~svg path[fill=none]{fill:${raised}}\n${still ? '' : slowly}[data-dims=on] ${REST}{opacity:${QUIET}}`}</style>;
}
