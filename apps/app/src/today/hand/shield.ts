import { pressedOn, stillThere, type Pressed } from '../../kit/pressLands';

/** This long after what was answered began to leave, a second press on the same spot isn't meant for what stands there now. */
const SHIELD = 400;
const SPOT = 44;
const PRESSES = ['pointerdown', 'click'] as const;
const LONG_AGO = -1e9;

const hold = (event: Event): void => {
  event.preventDefault();
  event.stopImmediatePropagation();
};

/**
 * Holds back the second press of a pair, so that a double press never answers the next thing. Every other press goes through at
 * once: the next thing can be used as early as that is safe.
 */
export class Shield {
  /** Where the press before this one was made, on what, and when it began. One that is held back never takes its place. */
  private last: { x: number; y: number; at: number; of: Pressed | null } = { x: 0, y: 0, at: LONG_AGO, of: null };
  private went = LONG_AGO;
  private second = false;

  /** The page has gone on: what stood under the pointer was answered. */
  goes(): void {
    this.went = performance.now();
  }
  private heard = (event: Event): void => {
    const { clientX: x, clientY: y, detail } = event as MouseEvent;
    const at = performance.now();
    const before = at - this.went < SHIELD && this.last.at < this.went;
    if (event.type === 'pointerdown') {
      this.second = before && Math.hypot(x - this.last.x, y - this.last.y) < SPOT;
      if (!this.second) this.last = { x, y, at, of: pressedOn(event.target) };
      else hold(event);
    }
    // What began before the page went on was meant for what stood there then. Where that stands there still, as the way back does
    // while the page is read again, the press is for it. A key's own press has no spot, and goes through.
    else if (detail > 0 && (this.second || (before && !(this.last.of && stillThere(this.last.of))))) hold(event);
  };
  starts(): void {
    for (const what of PRESSES) window.addEventListener(what, this.heard, true);
  }
  ends(): void {
    for (const what of PRESSES) window.removeEventListener(what, this.heard, true);
  }
}
