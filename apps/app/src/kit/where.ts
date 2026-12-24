import type { GestureResponderEvent } from 'react-native';
import { isWeb } from '../ui/web';

/** Where in the window it was pressed. By the keyboard, that is the middle of it. */
export function whereOf(e: GestureResponderEvent): { x: number; y: number } | null {
  const { pageX, pageY } = e.nativeEvent;
  if (!isWeb) return { x: pageX, y: pageY };
  const { clientX = 0, clientY = 0 } = e.nativeEvent as unknown as Partial<MouseEvent>;
  if (clientX || clientY) return { x: clientX, y: clientY };
  const box = (e.currentTarget as unknown as HTMLElement | null)?.getBoundingClientRect?.();
  return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
}

/** When it was pressed, however long the page took to hear of it. */
export const whenOf = (e: GestureResponderEvent): number => (isWeb ? (e.nativeEvent as unknown as Event).timeStamp : performance.now());
