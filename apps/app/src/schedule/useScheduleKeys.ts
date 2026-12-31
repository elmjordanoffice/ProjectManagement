import { useEffect, useRef, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';
import { useLook } from '../kit/look';
import { topMost } from '../plan/selection';
import { useSession } from '../state/session';
import { letterOf } from '../ui/keys';
import { isWeb } from '../ui/web';
import { outlineKeys, turnBack, typing } from './keys';
import { byItsEnd } from './pull';
import type { SchedulePage } from './useSchedule';

/**
 * The keyboard works the Schedule as it does in Microsoft Project, while it isn't in a field. The keys that act on the
 * row it is on (arrows, Enter, Space, Delete, F2) do so only on the rows themselves, or nowhere in particular: on a tool
 * or a link they keep their usual meaning. Rows copied from a spreadsheet and pasted there become tasks once the manager
 * has seen what they would add.
 */
export function useScheduleKeys(page: SchedulePage, area: RefObject<ComponentRef<typeof View> | null>, show: (id: string) => void): void {
  const { rtl } = useLook();
  const { oneKeyShortcuts } = useSession().me.user;
  const free = () => !page.taskOpen && !page.open && !page.paste && !page.starting && !page.editing && !document.querySelector('[aria-modal="true"], [role="menu"], [data-held]');
  const onRow = (target: HTMLElement | null) => !!(area.current as unknown as HTMLElement | null)?.contains(target);
  const onRows = (target: HTMLElement | null) => !target || target === document.body || target === document.documentElement || onRow(target);

  /** Goes to a row, with the keyboard's own focus on it. */
  const goTo = (id: string) => {
    show(id);
    (area.current as unknown as HTMLElement | null)?.querySelector<HTMLElement>(`[data-row="${id}"]`)?.focus({ preventScroll: true });
  };

  // Once a panel has closed and given its focus back, the row it was about takes it.
  const { returnTo, setReturnTo, taskOpen, open } = page;
  const there = returnTo !== null && page.rows.some((row) => row.task.id === returnTo);
  const go = useRef(goTo);
  useEffect(() => {
    go.current = goTo;
  });
  useEffect(() => {
    if (!isWeb || !there || taskOpen || open) return;
    const wait = setTimeout(() => {
      go.current(returnTo!);
      setReturnTo(null);
    }, 120);
    return () => clearTimeout(wait);
  }, [there, returnTo, taskOpen, open, setReturnTo]);

  const down = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (typing(target) || !free()) return;
    const { actions, canEdit, rows, current, acting, snapshot } = page;
    const mod = e.metaKey || e.ctrlKey;
    const take = () => {
      e.preventDefault();
      e.stopPropagation();
    };
    // A bar still on its way with the keyboard goes back first: nothing of it is saved yet.
    if ((e.key === 'Escape' || turnBack(e) === 'undo') && page.giveUp()) return take();
    if (e.key === 'Escape') {
      if (!page.chosen.size && !page.several) return;
      // It lets the rows go, and Deputy beside the page stays: the next Escape is for that.
      take();
      // Its bar goes with the choice, and the keyboard with it to the row it was on.
      if (!onRows(target)) page.setReturnTo(page.current);
      page.chooseNone();
      return;
    }
    const tops = topMost(snapshot.tasks, acting);
    if (canEdit && e.altKey && e.shiftKey && tops.length) {
      const { indent, outdent } = outlineKeys(rtl);
      const run = { [indent]: () => actions.indent(tops), [outdent]: () => actions.outdent(tops), ArrowUp: () => actions.move(tops, 'up'), ArrowDown: () => actions.move(tops, 'down') }[e.key];
      if (!run) return;
      take();
      void run();
      return;
    }
    if (canEdit && mod && !e.shiftKey && !e.altKey && letterOf(e) === 'a' && onRows(target) && rows.length) {
      take();
      page.chooseAll();
      return;
    }
    if (e.altKey || mod) return;
    if (canEdit && e.key === 'Insert') {
      take();
      page.add();
      return;
    }
    if (!onRows(target)) return;
    const index = rows.findIndex((row) => row.task.id === current);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
      const last = rows.length - 1;
      const at = e.key === 'Home' ? 0 : e.key === 'End' ? last : index < 0 ? 0 : Math.max(0, Math.min(last, index + (e.key === 'ArrowDown' ? 1 : -1)));
      const next = rows[at]?.task.id;
      if (!next) return;
      take();
      // Shift and an arrow grows or shrinks what is chosen from where it began.
      if (e.shiftKey && canEdit) page.extendTo(next);
      else page.stand(next);
      goTo(next);
      return;
    }
    if (!current || index < 0) return;
    const { task } = rows[index]!;
    // The two keys are known by their place, so they are there on an Arabic keyboard too, and each moves the bar to its own side.
    // Pressed with the keyboard nowhere in particular they are shortcuts of one key, which a person can turn off.
    if (canEdit && (oneKeyShortcuts || onRow(target)) && (e.code === 'BracketLeft' || e.code === 'BracketRight') && page.view === 'timeline' && !page.phone) {
      take();
      page.step(task, e.shiftKey || byItsEnd(task, page.reading) ? 'length' : 'start', (e.code === 'BracketRight') !== rtl ? 1 : -1);
      return;
    }
    // A ring, a link or a caret inside a row does its own work.
    const own = target?.closest('[data-ring], a[href], [role="checkbox"]');
    if (e.key === 'Enter' && !own && !e.shiftKey) {
      take();
      page.openTask(task.id);
    } else if (e.key === ' ' && canEdit && !own) {
      take();
      page.choose(task.id, e.shiftKey ? 'range' : 'toggle');
    } else if (e.key === 'F2' && page.view === 'table') {
      take();
      page.edit({ id: task.id, cell: canEdit ? 'name' : 'done' });
    } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && rows[index]!.holds) {
      const opens = (e.key === 'ArrowRight') !== rtl;
      if (rows[index]!.folded !== opens) return;
      take();
      page.fold(task.id);
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && canEdit) {
      take();
      if (!page.chosen.size) page.choose(task.id, 'toggle');
      page.setOpen('remove');
    }
  };

  const pasted = (e: ClipboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (!page.canEdit || typing(target) || !onRows(target) || !free()) return;
    const text = e.clipboardData?.getData('text/plain') ?? '';
    if (!text.trim()) return;
    e.preventDefault();
    page.setPaste({ text, afterTaskId: page.current });
  };

  const now = useRef({ down, pasted });
  useEffect(() => {
    now.current = { down, pasted };
  });
  useEffect(() => {
    if (!isWeb) return;
    const onDown = (e: KeyboardEvent) => now.current.down(e);
    const onPaste = (e: ClipboardEvent) => now.current.pasted(e);
    // Before the row itself: Enter opens the task rather than folding or pressing what the row holds.
    window.addEventListener('keydown', onDown, true);
    document.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onDown, true);
      document.removeEventListener('paste', onPaste);
    };
  }, []);
}
