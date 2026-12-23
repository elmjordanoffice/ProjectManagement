import { useEffect, useRef, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';
import { useLook } from '../kit/look';
import { isWeb } from '../ui/web';

/** What a part of the Schedule is, written on its element, so that one listener on the whole drawing finds it (`data-row`, `data-line`). */
export const mark = (as: Record<string, string>): object => (isWeb ? { dataSet: as } : {});

/** What asks for rows to be chosen: a press with Shift takes all up to this one, with Ctrl or Cmd just this one. */
export const chooses = ({ shiftKey, metaKey, ctrlKey }: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean }): 'range' | 'toggle' | null => (shiftKey ? 'range' : metaKey || ctrlKey ? 'toggle' : null);

/** Presses on a row's name or ring that choose it, and two presses on a cell that change it, heard once for all the rows. */
export function useRowPresses(area: RefObject<ComponentRef<typeof View> | null>, on: { choose?: ((id: string, how: 'range' | 'toggle') => void) | undefined; twice?: ((cell: string) => void) | undefined }): void {
  const now = useRef(on);
  useEffect(() => {
    now.current = on;
  });
  useEffect(() => {
    const node = area.current as unknown as HTMLElement | null;
    if (!isWeb || !node) return;
    const once = (e: MouseEvent) => {
      const how = chooses(e);
      const at = e.target as HTMLElement;
      const id = at.closest<HTMLElement>('[data-line]')?.dataset.line;
      if (!how || !id || !now.current.choose || !at.closest('[data-row], [data-ring]')) return;
      e.preventDefault();
      e.stopPropagation();
      now.current.choose(id, how);
    };
    const twice = (e: MouseEvent) => {
      const at = e.target as HTMLElement;
      const cell = at.closest<HTMLElement>('[data-cell]')?.dataset.cell;
      if (!cell || !now.current.twice || at.closest('input')) return;
      e.preventDefault();
      now.current.twice(cell);
    };
    node.addEventListener('click', once, true);
    node.addEventListener('dblclick', twice);
    return () => {
      node.removeEventListener('click', once, true);
      node.removeEventListener('dblclick', twice);
    };
  }, [area]);
}

/** Whether the drawing and the table are sized for a finger: on a touch screen of any width, and in a window as narrow as a tablet. */
export function useFinger(): boolean {
  const { layout, touch } = useLook();
  return touch || layout !== 'desktop';
}
