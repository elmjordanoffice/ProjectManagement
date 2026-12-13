/**
 * Dragging on a pointer (docs/delivery-and-agile.md sections 6.2 and 9.3): a backlog row to another
 * place in its group, and a card to another column of the board. It is built as the plan's timeline
 * drags its bars (plan/Timeline.tsx): one PanResponder per grip, kept across renders and reading what is
 * current through a ref, a move of more than a few pixels counted as a drag, and its release the one
 * change. Only on a pointer: on a touch screen the row's or the card's "⋯" menu moves it, and on every
 * input the menu and the keyboard do, so nothing needs dragging (WCAG 2.5.7).
 */
import { useRef, useState } from 'react';
import { PanResponder, type GestureResponderHandlers, type PanResponderInstance } from 'react-native';

export interface DragState {
  key: string;
  dx: number;
  dy: number;
}

/** How far a pointer moves before a press on a grip counts as a drag. */
const SLOP = 4;

/**
 * Grips for a list's rows or a board's cards: `handlers(key)` for each grip, and the drag under way.
 * `onDrop` is called once on release with how far the grip moved; a press that does not move is no drag.
 */
export function useDrag(onDrop: (key: string, d: { dx: number; dy: number }) => void): { drag: DragState | null; handlers: (key: string) => GestureResponderHandlers } {
  const [drag, setDrag] = useState<DragState | null>(null);
  const latest = useRef(onDrop);
  latest.current = onDrop;
  const responders = useRef(new Map<string, PanResponderInstance>());
  const handlers = (key: string): GestureResponderHandlers => {
    let responder = responders.current.get(key);
    if (!responder) {
      responder = PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => setDrag({ key, dx: 0, dy: 0 }),
        onPanResponderMove: (_, g) => setDrag({ key, dx: g.dx, dy: g.dy }),
        onPanResponderRelease: (_, g) => {
          setDrag(null);
          if (Math.abs(g.dx) > SLOP || Math.abs(g.dy) > SLOP) latest.current(key, { dx: g.dx, dy: g.dy });
        },
        onPanResponderTerminate: () => setDrag(null),
      });
      responders.current.set(key, responder);
    }
    return responder.panHandlers;
  };
  return { drag, handlers };
}
