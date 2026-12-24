/**
 * The person sheet (UX-18): every name and picture opens the same facts about that person. Their
 * role and party, how to reach them, whether they have an account, their open tasks, what they owe
 * and what their work waits on, and, for those who plan the work, their next eight weeks of
 * planned days against the days they can work. Facts only: no score, no ranking and no count of
 * what they have done, and nothing from the project manager's private people prompts.
 *
 * Each part is read under the reader's own access, so a client's representative sees a person's
 * role, party and address, and nothing from the plan they cannot open.
 */
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { PersonPanel } from '../shell/parts';
import { Press, type PressProps } from '../ui';

interface PersonSheetControls {
  open: (personId: string) => void;
}

const Ctx = createContext<PersonSheetControls | null>(null);
const Shown = createContext<{ openId: string | null; close: () => void } | null>(null);

/**
 * Which person's sheet is open. It sits outside the task panel's provider, so a name in the task
 * panel opens the sheet; the sheet itself is drawn by PersonSheetHost inside that provider, so a
 * task in the sheet opens the task panel.
 */
export function PersonSheetProvider({ children }: { children: ReactNode }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const controls = useMemo<PersonSheetControls>(() => ({ open: setOpenId }), []);
  const shown = useMemo(() => ({ openId, close: () => setOpenId(null) }), [openId]);
  return (
    <Ctx.Provider value={controls}>
      <Shown.Provider value={shown}>{children}</Shown.Provider>
    </Ctx.Provider>
  );
}

/** The open person sheet, wherever the shell places it inside both providers. */
export function PersonSheetHost() {
  const shown = useContext(Shown);
  return shown?.openId ? <PersonPanel personId={shown.openId} onClose={shown.close} /> : null;
}

export function usePersonSheet(): PersonSheetControls {
  const controls = useContext(Ctx);
  if (!controls) throw new Error('usePersonSheet needs PersonSheetProvider');
  return controls;
}

/**
 * A name or picture that opens the person sheet. It must show the person's name. Screen readers
 * name the button by what it shows, the name and then the role, so what is heard matches what is
 * seen and someone using voice control can say the name they see (WCAG 2.5.3). The avatar's
 * initials are left out of that name.
 */
export function PersonButton({ personId, style, children, ...rest }: { personId: string } & Omit<PressProps, 'onPress' | 'role'>) {
  const sheet = usePersonSheet();
  return (
    <Press role="button" onPress={() => sheet.open(personId)} style={style} {...rest}>
      {children}
    </Press>
  );
}
