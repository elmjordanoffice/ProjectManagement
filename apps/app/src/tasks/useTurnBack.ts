import { useEffect, useRef } from 'react';
import { turnBack, typing } from '../schedule/keys';
import { isWeb } from '../ui/web';
import type { TasksPage } from './useTasks';

/** The keys that take the last change back, or make it again, anywhere on the page but in a field or under something that is open. */
export function useTurnBack(page: TasksPage): void {
  const now = useRef(page);
  useEffect(() => {
    now.current = page;
  });
  useEffect(() => {
    if (!isWeb) return;
    const down = (e: KeyboardEvent) => {
      const { canEdit, actions, taskOpen, open } = now.current;
      const turn = turnBack(e);
      if (!turn || !canEdit || taskOpen || open || typing(e.target as HTMLElement | null) || document.querySelector('[aria-modal="true"], [role="menu"]')) return;
      e.preventDefault();
      void actions[turn]();
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);
}
