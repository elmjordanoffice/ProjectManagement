import { createContext, useContext, useId, useLayoutEffect, useRef } from 'react';
import type { IconComponent } from './Icon';

/** One choice in a navigation bar button's menu, such as one of a page's views. */
export interface BarChoice {
  key: string;
  label: string;
  checked?: boolean;
  onPress: () => void;
}

/**
 * A button in the phone's navigation bar, at its trailing end. With an icon it shows the icon alone,
 * tinted, and is named by `label`; without one it shows `label` as tinted text. With `menu` it opens
 * a menu of choices instead.
 */
export interface BarAction {
  key: string;
  label: string;
  icon?: IconComponent;
  onPress?: () => void;
  menu?: BarChoice[];
  /** Still doing what its last press started, such as preparing an export: it shows a spinner and takes no press until done. */
  busy?: boolean;
}

/**
 * How a page puts buttons in the phone's navigation bar. The frame gives pages this on a phone only;
 * elsewhere it is null and pages keep their buttons where they are.
 */
export const BarActionsContext = createContext<((owner: string, actions: BarAction[] | null) => void) | null>(null);

/**
 * Hands these buttons to the phone's navigation bar while the page is shown, and says whether the
 * bar shows them, so the page leaves them out of its own layout. A press reaches the page's latest
 * handler, so the bar is only told again when what it shows changes.
 */
export function useBarActions(actions: BarAction[] | null): boolean {
  const set = useContext(BarActionsContext);
  const owner = useId();
  const latest = useRef(actions);
  latest.current = actions;
  // What the bar shows: each button's name and its menu. A button keeps its icon for as long as it keeps its key.
  const shown = actions?.map((a) => [a.key, a.label, a.busy ? 'busy' : '', a.menu?.map((c) => `${c.key}:${c.label}:${c.checked ? 1 : 0}`).join(',') ?? ''].join('|')).join(';') ?? null;
  useLayoutEffect(() => {
    if (!set || shown === null || !latest.current) return;
    const find = (key: string) => latest.current?.find((a) => a.key === key);
    set(
      owner,
      latest.current.map((a) => ({
        key: a.key,
        label: a.label,
        icon: a.icon,
        busy: a.busy,
        onPress: a.onPress ? () => find(a.key)?.onPress?.() : undefined,
        menu: a.menu?.map((c) => ({ ...c, onPress: () => find(a.key)?.menu?.find((x) => x.key === c.key)?.onPress() })),
      })),
    );
    return () => set(owner, null);
  }, [set, owner, shown]);
  return !!set && shown !== null;
}
