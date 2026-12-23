import { useSyncExternalStore } from 'react';
import { Platform, useWindowDimensions } from 'react-native';

/** A browser keeps the reader's text size as the page's root size; 16 is the usual one. */
const readRoot = () => Number.parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1;

/** Tells when the root size changes: something one rem wide changes with it. */
function watchRoot(changed: () => void): () => void {
  const rem = document.createElement('div');
  rem.setAttribute('aria-hidden', 'true');
  rem.style.cssText = 'position:absolute;top:0;width:1rem;height:0;visibility:hidden;pointer-events:none';
  document.body.append(rem);
  const seen = new ResizeObserver(changed);
  seen.observe(rem);
  return () => {
    seen.disconnect();
    rem.remove();
  };
}

const still = () => () => undefined;
const usual = () => 1;
const onWeb = Platform.OS === 'web';

/** How many times the usual size the reader asks text to be: the system's setting in the apps, the browser's on the web. */
export function useTextScale(): number {
  const { fontScale } = useWindowDimensions();
  const root = useSyncExternalStore(onWeb ? watchRoot : still, onWeb ? readRoot : usual, usual);
  return onWeb ? root : fontScale;
}
