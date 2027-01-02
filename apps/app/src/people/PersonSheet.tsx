/**
 * How any page opens somebody's facts: `usePersonSheet().open(id)`. What opens is src/people/PersonPanel.tsx.
 */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { PersonPanel } from '../shell/parts';
import { useShut } from '../state/goOn';
import { useGoesWithProject } from '../state/usePlace';

interface PersonSheetControls {
  open: (personId: string) => void;
}

const Ctx = createContext<PersonSheetControls | null>(null);
const Shown = createContext<{ openId: string | null; close: () => void } | null>(null);

/**
 * Whose facts are open. It sits outside the task panel's provider, so a name in the task panel opens them; they are drawn by
 * PersonSheetHost inside that provider, so a task among them opens the task panel.
 */
export function PersonSheetProvider({ children }: { children: ReactNode }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const controls = useMemo<PersonSheetControls>(() => ({ open: setOpenId }), []);
  // What is done in one person's sheet ends with theirs, also where somebody else's is open by then.
  const close = useShut(openId, setOpenId);
  useGoesWithProject(useCallback(() => setOpenId(null), []));
  const shown = useMemo(() => ({ openId, close }), [openId, close]);
  return (
    <Ctx.Provider value={controls}>
      <Shown.Provider value={shown}>{children}</Shown.Provider>
    </Ctx.Provider>
  );
}

/** Somebody's facts, wherever the shell places them inside both providers. */
export function PersonSheetHost() {
  const shown = useContext(Shown);
  return shown?.openId ? <PersonPanel key={shown.openId} personId={shown.openId} onClose={shown.close} /> : null;
}

export function usePersonSheet(): PersonSheetControls {
  const controls = useContext(Ctx);
  if (!controls) throw new Error('usePersonSheet needs PersonSheetProvider');
  return controls;
}
