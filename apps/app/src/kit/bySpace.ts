import type { GestureResponderEvent } from 'react-native';

/** What React Native's own press takes Space for, on the web, is a button alone. These are pressed by it too, as every browser's own are. */
const BY_SPACE = new Set(['radio', 'checkbox', 'switch', 'option', 'tab', 'menuitem', 'menuitemradio', 'menuitemcheckbox']);

/** For `onKeyDown`, on the web: Space on one of these does what a press does. */
export const bySpace = (press: (e: GestureResponderEvent) => void) => (e: KeyboardEvent & GestureResponderEvent) => {
  const on = e.currentTarget as unknown as HTMLElement;
  if (e.key !== ' ' || (e.target as unknown) !== on || !BY_SPACE.has(on.getAttribute('role') ?? '')) return;
  // Or the page would scroll.
  e.preventDefault();
  if (!e.repeat) press(e);
};
