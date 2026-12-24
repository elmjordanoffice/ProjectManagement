/** What tells of a press on its way: the pointer, then the mouse, which a finger's press also says it is. */
const DOWN = ['pointerdown', 'mousedown'];
const UP = ['pointerup', 'pointercancel', 'mouseup'];

/** `afterPress` for one document, or for none where there is no page to press. */
export function pressesOn(page: EventTarget | null): (then: () => void) => void {
  let down = false;
  let waits: (() => void)[] = [];
  const go = () => {
    const now = waits;
    waits = [];
    for (const then of now) then();
  };
  for (const name of DOWN) page?.addEventListener(name, () => (go(), (down = true)), true);
  // The click comes after the button is up, and in the same breath.
  for (const name of UP) page?.addEventListener(name, () => ((down = false), setTimeout(go)), true);
  return (then) => (down ? void waits.push(then) : then());
}

/**
 * Does something once the press that is on its way has landed. A field is left as the pointer goes down on what comes next:
 * whatever then came or went under the field would move that away before the pointer is up, and the press would land on
 * something else, or on nothing.
 */
export const afterPress = pressesOn(typeof document === 'undefined' ? null : document);
