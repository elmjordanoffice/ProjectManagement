import { useEffect, useRef } from 'react';
import { turnBack, typing } from '../schedule/keys';
import { isWeb } from '../ui/web';
import type { TasksPage } from './useTasks';

/** Keys that work anywhere on the page but in a field or under something that is open: the last change taken back or made again, and Escape, which lets go of what is chosen. */
export function usePageKeys(page: TasksPage): void {
  const now = useRef(page);
  useEffect(() => {
    now.current = page;
  });
  useEffect(() => {
    if (!isWeb) return;
    const down = (e: KeyboardEvent) => {
      const { canEdit, actions, taskOpen, open, chosen, several, letGo } = now.current;
      const turn = turnBack(e);
      const lets = e.key === 'Escape' && (chosen.size > 0 || several);
      if (!canEdit || (!turn && !lets) || taskOpen || open) return;
      if (e.defaultPrevented || typing(e.target as HTMLElement | null) || document.querySelector('[aria-modal="true"], [role="menu"]')) return;
      e.preventDefault();
      if (turn) void actions[turn]();
      else letGo();
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);
}
