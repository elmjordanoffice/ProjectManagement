import { useEffect, useRef } from 'react';
import { typing } from '../schedule/keys';
import { isWeb } from '../ui/web';
import type { TasksPage } from './useTasks';

/** Escape lets go of what is chosen, anywhere on the page but in a field or under something that is open. */
export function usePageKeys(page: TasksPage): void {
  const now = useRef(page);
  useEffect(() => {
    now.current = page;
  });
  useEffect(() => {
    if (!isWeb) return;
    const down = (e: KeyboardEvent) => {
      const { canEdit, taskOpen, open, chosen, several, letGo } = now.current;
      if (e.key !== 'Escape' || !canEdit || (!chosen.size && !several) || taskOpen || open) return;
      if (e.defaultPrevented || typing(e.target as HTMLElement | null) || document.querySelector('[aria-modal="true"], [role="menu"]')) return;
      e.preventDefault();
      letGo();
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);
}
