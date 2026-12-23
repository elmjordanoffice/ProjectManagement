import { useEffect, useRef, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';
import { isWeb } from '../ui/web';
import type { TasksPage } from './useTasks';

/** On the names of the list the arrows go from one to the next, with Shift they choose on the way, Ctrl or Cmd with A chooses all, and Escape lets go. */
export function useListKeys(page: TasksPage, area: RefObject<ComponentRef<typeof View> | null>): void {
  const now = useRef(page);
  useEffect(() => {
    now.current = page;
  });
  useEffect(() => {
    const node = area.current as unknown as HTMLElement | null;
    if (!isWeb || !node) return;
    const down = (e: KeyboardEvent) => {
      const { canEdit, chosen, several, extendTo, chooseAll, letGo } = now.current;
      const row = (e.target as HTMLElement).closest<HTMLElement>('[data-row]');
      if (e.key === 'Escape' && (chosen.size || several)) {
        e.preventDefault();
        letGo();
        return;
      }
      if (!row) return;
      if (canEdit && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        chooseAll();
        return;
      }
      if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || e.altKey || e.metaKey || e.ctrlKey) return;
      const all = [...node.querySelectorAll<HTMLElement>('[data-row]')];
      const next = all[all.indexOf(row) + (e.key === 'ArrowDown' ? 1 : -1)];
      if (!next) return;
      e.preventDefault();
      next.focus();
      if (e.shiftKey && canEdit) extendTo(next.dataset.row!);
    };
    node.addEventListener('keydown', down);
    return () => node.removeEventListener('keydown', down);
  }, [area]);
}
