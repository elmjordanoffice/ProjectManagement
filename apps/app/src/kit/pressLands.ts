/**
 * A press goes to what it went down on, wherever the page puts that before it comes up.
 *
 * A browser gives a click to what both halves of a press were on. A page that moves in between, as an answer is drawn, a fold shuts
 * or a message comes, gives it to neither, and the press does nothing. Under a finger the click even goes to whatever has come there
 * instead. Nobody who presses a button means anything else by it, and a press lasts about a tenth of a second. So a click that went
 * astray is taken from where it came and given to what was pressed, if that is still there and still the same. Whoever thinks better
 * of it takes the pointer away from where the button stood, and then nothing is pressed, as everywhere.
 */

/** Whatever can be pressed can be reached by the keyboard, or is a link or a button to the browser. */
const CONTROL = 'a[href], button, [tabindex]';
/** What a button belongs to, where the next thing takes the place of the one before it (Today). */
const OF = '[data-kept], [data-scope], [data-said]';
/** A finger's click may come this long after it is up. */
const COMES_MS = 400;

/** What a press went down on, and what that was then: the same element may be another button by the time the pointer is up. */
export interface Pressed {
  on: HTMLElement;
  was: string;
}

const whatIs = (on: HTMLElement): string => {
  const { scope, said, kept } = on.closest<HTMLElement>(OF)?.dataset ?? {};
  return JSON.stringify([on.getAttribute('href') ?? on.getAttribute('aria-label') ?? on.textContent, scope ?? said ?? kept]);
};

export function pressedOn(at: EventTarget | null): Pressed | null {
  const on = (at as HTMLElement | null)?.closest?.<HTMLElement>(CONTROL);
  return on ? { on, was: whatIs(on) } : null;
}

/** It hasn't gone, it can be pressed, and it isn't another one now. */
export const stillThere = ({ on, was }: Pressed): boolean => on.isConnected && !on.matches(':disabled') && !on.closest('[inert]') && whatIs(on) === was;

interface Down extends Pressed {
  /** Where in the window it stood. */
  box: DOMRect;
  /** What in it was under the pointer. */
  node: Node;
  /** The pointer is up again, where it stood. */
  up: boolean;
  /** It was pressed for the pointer, so a click that still comes is the same press. */
  given: boolean;
}

const within = (box: DOMRect, { clientX: x, clientY: y }: MouseEvent) => x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;

/** Presses it as the pointer has just done. */
function press(of: Pressed, by: MouseEvent): void {
  if (!stillThere(of)) return;
  const { clientX, clientY, screenX, screenY, ctrlKey, shiftKey, altKey, metaKey } = by;
  const { pointerId, pointerType } = by as PointerEvent;
  of.on.dispatchEvent(
    new PointerEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, detail: by.detail || 1, clientX, clientY, screenX, screenY, ctrlKey, shiftKey, altKey, metaKey, pointerId, pointerType }),
  );
}

/** Hears every press in the window. */
function pressesLand(page: Window): void {
  let down: Down | null = null;
  let waits: ReturnType<typeof setTimeout> | undefined;
  const ends = () => {
    clearTimeout(waits);
    down = null;
  };
  const hear = <K extends keyof WindowEventMap>(name: K, does: (e: WindowEventMap[K]) => void) => page.addEventListener(name, does, true);
  hear('pointerdown', (e) => {
    ends();
    const of = e.isPrimary && e.button === 0 ? pressedOn(e.target) : null;
    if (of) down = { ...of, box: of.on.getBoundingClientRect(), node: e.target as Node, up: false, given: false };
  });
  hear('pointerup', (e) => {
    const of = down;
    if (!of) return;
    if (!within(of.box, e)) return ends();
    of.up = true;
    waits = setTimeout(ends, COMES_MS);
    // A mouse's click comes in the same breath, and not at all where what it went down on was drawn anew or has another place in the page.
    if (e.pointerType === 'mouse')
      setTimeout(() => {
        if (down !== of) return;
        of.given = true;
        press(of, e);
      });
  });
  hear('click', (e) => {
    const of = down;
    if (!of?.up || !e.isTrusted) return;
    ends();
    if (!of.given && of.on.contains(e.target as Node)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!of.given) press(of, e);
  });
  for (const name of ['pointercancel', 'contextmenu', 'keydown'] as const) hear(name, ends);
  // What takes the pointer for itself, such as a bar that is dragged, knows best what was done with it. A finger is always taken by what it went down on.
  hear('gotpointercapture', (e) => {
    if (e.target !== down?.node) ends();
  });
}

if (typeof document !== 'undefined') pressesLand(window);
