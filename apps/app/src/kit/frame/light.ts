import { LIGHT } from '@almodeer/tokens';
import { LEAVING } from './smooth';

/** The rim turns in steps of this many degrees: a smaller turn can't be seen, and would be drawn again for nothing. */
const STEP = 3;

/** Where a pointer stands from the middle of a box, in degrees round from the top. */
export function facing(box: { x: number; y: number; width: number; height: number }, x: number, y: number): number {
  const turn = (Math.atan2(x - (box.x + box.width / 2), box.y + box.height / 2 - y) * 180) / Math.PI;
  return (Math.round((turn + 360) / STEP) * STEP) % 360;
}

const panes = new Map<HTMLElement, number>();
let waiting = 0;
let at = { x: 0, y: 0 };

function turn() {
  waiting = 0;
  for (const [pane, was] of panes) {
    const now = facing(pane.getBoundingClientRect(), at.x, at.y);
    if (now === was) continue;
    panes.set(pane, now);
    pane.style.setProperty('--light', `${now}deg`);
  }
}

function moved(e: PointerEvent) {
  // A finger has no place while it isn't down.
  if (e.pointerType === 'touch') return;
  at = { x: e.clientX, y: e.clientY };
  waiting ||= requestAnimationFrame(turn);
}

/** The rim of a pane faces the pointer from now on, until what is returned is called. One ear serves every pane. */
export function followed(pane: HTMLElement): () => void {
  if (!panes.size) window.addEventListener('pointermove', moved, { passive: true });
  panes.set(pane, LIGHT);
  return () => {
    panes.delete(pane);
    // One that is leaving keeps the light it had.
    if (!pane.closest(`[${LEAVING}]`)) pane.style.removeProperty('--light');
    if (!panes.size) window.removeEventListener('pointermove', moved);
  };
}
