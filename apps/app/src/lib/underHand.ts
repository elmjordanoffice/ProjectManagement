/**
 * Where the person's hand is on the page, for what changes by itself while they read it (`catchUp.ts`): whether it is at work, and
 * what it is on, which is held where it stands while the page is drawn anew. Without that a line that came in above would push
 * another under the finger as it goes down.
 */
import { isWeb } from '../ui/web';

/** How long after each the hand counts as still at work. */
const TYPES_MS = 1_200;
const SCROLLS_MS = 500;
const MOVES_MS = 250;
/** A hand that has left the mouse is not on what lies under it. */
const LEFT_MS = 60_000;

const last = { typed: -Infinity, scrolled: -Infinity, moved: -Infinity };
let down = false;
let at: { x: number; y: number } | null = null;

/** Follows the hand for as long as somebody's pages are open. */
export function followHand(): () => void {
  if (!isWeb) return () => undefined;
  const notes: Record<string, (e: Event) => void> = {
    keydown: () => void (last.typed = Date.now()),
    input: () => void (last.typed = Date.now()),
    wheel: () => void (last.scrolled = Date.now()),
    scroll: () => void (last.scrolled = Date.now()),
    pointerdown: () => void (down = true),
    pointerup: () => void (down = false),
    pointercancel: () => void (down = false),
    pointermove: (e) => {
      const { clientX: x, clientY: y, pointerType } = e as PointerEvent;
      last.moved = Date.now();
      at = pointerType === 'mouse' ? { x, y } : null;
    },
  };
  for (const [name, note] of Object.entries(notes)) addEventListener(name, note, { capture: true, passive: true });
  return () => {
    for (const [name, note] of Object.entries(notes)) removeEventListener(name, note, true);
    down = false;
    at = null;
  };
}

/** For how long still the hand is at work; 0 once it is at rest. */
export function handFor(): number {
  const now = Date.now();
  return down ? MOVES_MS : Math.max(0, last.typed + TYPES_MS - now, last.scrolled + SCROLLS_MS - now, last.moved + MOVES_MS - now);
}

/** What the hand is on: where the keyboard writes, or what lies under the mouse. */
function under(): Element | null {
  const writes = document.activeElement;
  if (writes?.matches('input, textarea, [contenteditable="true"]')) return writes;
  return at && Date.now() - last.moved < LEFT_MS ? document.elementFromPoint(at.x, at.y) : null;
}

const scrolls = (el: Element): boolean => /auto|scroll/.test(getComputedStyle(el).overflowY);
const topOf = (el: Element): number => el.getBoundingClientRect().top;

/** Runs what may draw the page anew, and holds what the hand is on where it stands: whatever that moves, the page is scrolled by. */
export async function steadily(read: () => Promise<void>): Promise<void> {
  const on = isWeb ? under() : null;
  let scroller = on?.parentElement ?? null;
  while (scroller && !scrolls(scroller)) scroller = scroller.parentElement;
  if (!on || !scroller) return read();
  const moves = scroller;
  // Where it stands in what it is scrolled in: that may be moved as a whole by what it stands in itself.
  const now = () => [topOf(on) - topOf(moves), moves.scrollTop] as const;
  let [stood, scrolledTo] = now();
  const note = () => void ([stood, scrolledTo] = now());
  const hold = () => {
    if (!on.isConnected) return;
    const [stands, at] = now();
    const by = stands - stood;
    // Scrolled since, by the person or by the page itself, it goes where that led: the browser tells of it only a frame later.
    // What went far away was put in order, and isn't followed there.
    if (at === scrolledTo && by !== 0 && Math.abs(by) < moves.clientHeight) moves.scrollTop += by;
    note();
  };
  // It is told once the page has changed and before it is painted.
  const changes = new MutationObserver(hold);
  changes.observe(moves, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['style', 'class'] });
  moves.addEventListener('scroll', note, { passive: true });
  try {
    await read();
    // What was read is drawn in the frame that follows.
    await new Promise((resolve) => setTimeout(resolve, 100));
  } finally {
    changes.disconnect();
    moves.removeEventListener('scroll', note);
  }
}
