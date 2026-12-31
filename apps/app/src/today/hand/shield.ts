/** This long after what was answered began to leave, a second press on the same spot isn't meant for what stands there now. */
const SHIELD = 400;
const SPOT = 44;
const PRESSES = ['pointerdown', 'click'] as const;
const NOWHERE = -1e4;

/**
 * Holds back the second press of a pair, so that a double press never answers the next thing. Every other press goes through at
 * once: the next thing can be used as early as that is safe.
 */
export class Shield {
  private first = { x: NOWHERE, y: NOWHERE };
  private went = NOWHERE;

  /** The page has gone on: what stood under the pointer was answered. */
  goes(): void {
    this.went = performance.now();
  }
  private heard = (event: Event): void => {
    const { clientX: x, clientY: y } = event as MouseEvent;
    if (performance.now() - this.went < SHIELD && Math.hypot(x - this.first.x, y - this.first.y) < SPOT) {
      event.preventDefault();
      event.stopImmediatePropagation();
    } else if (event.type === 'pointerdown') this.first = { x, y };
  };
  starts(): void {
    for (const what of PRESSES) window.addEventListener(what, this.heard, true);
  }
  ends(): void {
    for (const what of PRESSES) window.removeEventListener(what, this.heard, true);
  }
}
