import { useSyncExternalStore } from 'react';

const faces = typeof document === 'undefined' ? undefined : document.fonts;
let times = 0;
const tells = new Set<() => void>();
// The app waits for its letters, but not for ever: on a slow line it is drawn in the browser's own, and they come later.
faces?.addEventListener('loadingdone', () => {
  times += 1;
  tells.forEach((tell) => tell());
});

const listen = (tell: () => void) => {
  tells.add(tell);
  return () => void tells.delete(tell);
};
const now = () => times;

/** How many times letters have come in since the page was opened. What was measured in other letters is measured again. */
export const useLettersCame = (): number => useSyncExternalStore(listen, now, now);
