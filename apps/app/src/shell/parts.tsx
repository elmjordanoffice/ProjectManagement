/** What opens over any page, each fetched by itself (`later.tsx`), and when it is fetched before it is asked for. */
import { useMemo, type ReactNode } from 'react';
import { decisionPageWords, riskPageWords, taskPanelWords, type Locale } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { Panel } from '../kit/parts/Panel';
import { useSeesPlan } from '../plan/data';
import { managesRegisters } from '../registers/views';
import { useSession } from '../state/session';
import { Sheet } from '../ui/Sheet';
import { later } from './later';

interface Shape {
  onClose: () => void;
  children: ReactNode;
}

type Messages = ReturnType<typeof useLook>['m'];

/** The frame of a panel, under the name it has once it is there. */
const panel = (title: (m: Messages, locale: Locale) => string) =>
  function PanelShape({ onClose, children }: Shape) {
    const { locale, m } = useLook();
    return (
      <Panel open onClose={onClose} title={title(m, locale)}>
        {children}
      </Panel>
    );
  };

/** The same for a sheet of the older pages. */
const sheet = (title: (m: Messages) => string, look: { width: number }) =>
  function SheetShape({ onClose, children }: Shape) {
    const { m } = useLook();
    return (
      <Sheet open onClose={onClose} title={title(m)} {...look}>
        {children}
      </Sheet>
    );
  };

/** Opens the page that is open with a task over it. */
const withTask = (taskId: string) => {
  const here = new URL(window.location.href);
  here.searchParams.set('task', taskId);
  return here.pathname + here.search;
};

export const TaskPanel = later(
  'task',
  () => import('../task/TaskPanel').then((it) => it.TaskPanel),
  panel((_, locale) => taskPanelWords(locale, '').loading),
  ({ taskId }) => withTask(taskId),
);

export const PersonPanel = later('person', () => import('../people/PersonPanel').then((it) => it.PersonPanel), panel((m) => m.common.loading));
export const AddRisk = later('risk', () => import('../registers/log/AddRisk').then((it) => it.AddRisk), panel((_, locale) => riskPageWords(locale, '').panel.title.risk));
export const AddDecision = later('decision', () => import('../decisions/AddDecision').then((it) => it.AddDecision), panel((_, locale) => decisionPageWords(locale, '').panel.title));
export const AboutSheet = later('about', () => import('./About').then((it) => it.AboutSheet), sheet((m) => m.about.title, { width: 480 }));
export const ShortcutsSheet = later('shortcuts', () => import('./Shortcuts').then((it) => it.ShortcutsSheet), sheet((m) => m.find.shortcuts.title, { width: 560 }));

/** What this person may be about to open, the likeliest first: nobody is brought what they can't open. */
export function usePartsAhead(): { ahead: () => Promise<void> }[] {
  const { projectRole } = useSession();
  const sees = useSeesPlan();
  const manages = managesRegisters(projectRole);
  return useMemo(() => [...(sees ? [TaskPanel] : []), PersonPanel, ...(manages ? [AddRisk, AddDecision] : []), ShortcutsSheet, AboutSheet], [sees, manages]);
}
