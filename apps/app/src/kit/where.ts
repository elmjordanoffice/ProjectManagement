import type { GestureResponderEvent } from 'react-native';
import { isWeb } from '../ui/web';
import { isFirst } from './frame/smooth';

/**
 * The browser's own event of a press. Enter on what isn't a button or a link to the browser, such as a menu's row, a radio or a
 * checkbox, comes as the key's own event, with nothing around it.
 */
const browsers = (e: GestureResponderEvent) => ((e.nativeEvent as unknown) ?? e) as Event & Partial<MouseEvent>;

/** What was pressed. The key's own event is heard by the whole page, and only says what it was pressed on. */
const boxOf = (e: GestureResponderEvent): DOMRect | undefined =>
  [e.currentTarget, e.target].map((node) => node as unknown as Partial<Element> | null).find((node) => node?.getBoundingClientRect)?.getBoundingClientRect?.();

/** Where in the window it was pressed. By the keyboard, that is the middle of it. A phone's screen reader presses without a place. */
export function whereOf(e: GestureResponderEvent): { x: number; y: number } | null {
  if (!isWeb) {
    const { pageX: x, pageY: y } = e.nativeEvent;
    return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
  }
  const { clientX = 0, clientY = 0 } = browsers(e);
  if (clientX || clientY) return { x: clientX, y: clientY };
  const box = boxOf(e);
  return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
}

/** When it was pressed, however long the page took to hear of it. */
export const whenOf = (e: GestureResponderEvent): number => (isWeb ? browsers(e).timeStamp : performance.now());

/** Whether the browser counts it as a press of its own and no second half of a double one: a mouse's alone, on the web. */
export const isAlone = (e: GestureResponderEvent): boolean => isWeb && isFirst(browsers(e));
