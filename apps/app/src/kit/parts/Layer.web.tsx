import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Portal from 'react-native-web/dist/exports/Modal/ModalPortal';
import { OwnWords } from '../Words';
import type { LayerProps } from './Layer';
import { giveBack, headingsBefore } from './landing';

/** What is open, the latest last. Escape closes only that one. */
const open: { close: () => void }[] = [];
let closed = 0;

function onKey(e: KeyboardEvent) {
  const top = open.at(-1);
  if (e.key !== 'Escape' || e.isComposing || !top) return;
  e.preventDefault();
  e.stopPropagation();
  top.close();
}

/** Puts the page out of reach of the pointer, the keyboard and a screen reader while something modal is over it. */
function closeOff(by: 1 | -1) {
  closed += by;
  const page = document.getElementById('root');
  if (page) page.inert = closed > 0;
}

/**
 * Holds what stands over the page, at the end of the document. When it closes, the keyboard goes back to what opened
 * it, or to what stands there now, unless the person has gone somewhere else.
 */
export function Layer({ modal, onClose, children }: LayerProps) {
  const [from] = useState(() => {
    const opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    return { opener, headings: headingsBefore(opener) };
  });
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const own = { close: () => close.current() };
    if (!open.length) document.addEventListener('keydown', onKey, true);
    open.push(own);
    return () => {
      open.splice(open.indexOf(own), 1);
      if (!open.length) document.removeEventListener('keydown', onKey, true);
    };
  }, []);
  useLayoutEffect(() => {
    if (!modal) return;
    closeOff(1);
    return () => closeOff(-1);
  }, [modal]);
  // After what it held has left the page, so the keyboard is known to have nowhere to be.
  useEffect(() => () => giveBack(from.opener, from.headings), [from]);
  return (
    <Portal>
      <OwnWords>{children}</OwnWords>
    </Portal>
  );
}
