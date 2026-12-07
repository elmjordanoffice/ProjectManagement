/**
 * Which plan a screen shows. A phone has room only for the outline. A tablet held upright opens on
 * the outline, and on its side on the task list and timeline; either way a switch above the plan
 * changes it, and the choice is kept for that way of holding it (UX-53).
 */
import { useState } from 'react';
import { local } from '../lib/local';
import { useTheme } from '../theme/ThemeProvider';

export type PlanView = 'outline' | 'timeline';

export interface PlanViewChoice {
  view: PlanView;
  /** Only a tablet offers the switch: a phone always shows the outline, a desktop the timeline. */
  canSwitch: boolean;
  setView: (view: PlanView) => void;
}

export function usePlanView(): PlanViewChoice {
  const t = useTheme();
  const upright = t.height > t.width;
  const key = `planView.${upright ? 'upright' : 'wide'}`;
  const [chosen, setChosen] = useState<Record<string, PlanView | undefined>>({});
  if (t.layout !== 'tablet') return { view: t.layout === 'phone' ? 'outline' : 'timeline', canSwitch: false, setView: () => undefined };
  const stored = chosen[key] ?? local.get(key);
  const view: PlanView = stored === 'outline' || stored === 'timeline' ? stored : upright ? 'outline' : 'timeline';
  return {
    view,
    canSwitch: true,
    setView: (next) => {
      local.set(key, next);
      setChosen((c) => ({ ...c, [key]: next }));
    },
  };
}
