import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Portal from 'react-native-web/dist/exports/Modal/ModalPortal';
import { SheetToasts } from '../../ui/Toast';
import { useLook } from '../look';
import { OwnWords } from '../Words';
import type { LayerProps } from './Layer';
import { giveBack, headingsBefore, stands } from './landing';
import { useWayBack } from './wayBack';

/** What the keyboard was on when something opened. `in` is what that stood in, where that was open itself. */
interface Opened {
  opener: HTMLElement | null;
  headings: HTMLElement[];
  in: { node: HTMLElement; from: Opened } | null;
}
/** One panel may take the place of another, as a date's own takes its list's. Then the first one's opener is the one to go back to. */
const openerOf = (from: Opened): Opened => (from.in && !stands(from.in.node) ? openerOf(from.in.from) : from);

/** What is open, the latest last. Escape closes only that one. */
const open: { close: () => void; holds: (node: Node | null) => boolean; node: () => HTMLElement | null; from: Opened }[] = [];
let closed = 0;

function onKey(e: KeyboardEvent) {
  const top = open.at(-1);
  if (e.key !== 'Escape' || e.isComposing || !top) return;
  // On the page beside it, or in something that opened over it, Escape is theirs.
  const at = document.activeElement;
  if (at !== document.body && !top.holds(at)) return;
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
 * Holds what stands over the page, at the end of the document. A save that got no answer is said over it when the page
 * behind is out of reach. When it closes, the keyboard goes back to what opened
 * it, or to what stands there now, unless the person has gone somewhere else.
 */
export function Layer({ modal, here = false, onClose, children }: LayerProps) {
  const [from] = useState((): Opened => {
    const opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    const over = open.findLast((o) => o.holds(opener));
    const holder = over?.node();
    return { opener, headings: headingsBefore(opener), in: over && holder ? { node: holder, from: over.from } : null };
  });
  const node = useRef<HTMLDivElement>(null);
  useWayBack(useLook().layout === 'phone', onClose);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const own = { close: () => close.current(), holds: (at: Node | null) => !!node.current?.contains(at), node: () => node.current, from };
    if (!open.length) document.addEventListener('keydown', onKey, true);
    open.push(own);
    return () => {
      open.splice(open.indexOf(own), 1);
      if (!open.length) document.removeEventListener('keydown', onKey, true);
    };
  }, [from]);
  useLayoutEffect(() => {
    if (!modal) return;
    closeOff(1);
    return () => closeOff(-1);
  }, [modal]);
  // After what it held has left the page, so the keyboard is known to have nowhere to be.
  useEffect(
    () => () => {
      const { opener, headings } = openerOf(from);
      giveBack(opener, headings);
    },
    [from],
  );
  const held = (
    <div ref={node} data-layer="" style={{ display: 'contents' }}>
      <OwnWords>{children}</OwnWords>
      {modal ? <SheetToasts open /> : null}
    </div>
  );
  return here ? held : <Portal>{held}</Portal>;
}
