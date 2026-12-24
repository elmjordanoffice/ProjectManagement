/** What opens over any page, each fetched by itself (`later.tsx`), and when it is fetched before it is asked for. */
import { useMemo, type ReactNode } from 'react';
import { taskPanelWords } from '@almodeer/i18n';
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

/** The frame of a sheet of the older pages, under the name it has once it is there. */
const sheet = (title: (m: ReturnType<typeof useLook>['m']) => string, look: { width: number; placement?: 'end'; detent?: 'full' }) =>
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
  function TaskShape({ onClose, children }: Shape) {
    const { locale } = useLook();
    return (
      <Panel open onClose={onClose} title={taskPanelWords(locale, '').loading}>
        {children}
      </Panel>
    );
  },
  ({ taskId }) => withTask(taskId),
);

export const PersonPanel = later('person', () => import('../people/PersonPanel').then((it) => it.PersonPanel), sheet((m) => m.common.loading, { width: 480, placement: 'end' }));
export const NewProjectSheet = later('project', () => import('../newProject/NewProjectSheet').then((it) => it.NewProjectSheet), sheet((m) => m.projects.newProject.title, { width: 640, detent: 'full' }));
export const EntryForm = later('entry', () => import('../registers/EntryForm').then((it) => it.EntryForm), sheet((m) => m.registerPages.add.risk, { width: 560, placement: 'end', detent: 'full' }));
export const RecordDecisionSheet = later('decision', () => import('../money/RecordDecisionSheet').then((it) => it.RecordDecisionSheet), sheet((m) => m.money.decisions.record, { width: 620 }));
export const AboutSheet = later('about', () => import('./About').then((it) => it.AboutSheet), sheet((m) => m.about.title, { width: 480 }));
export const ShortcutsSheet = later('shortcuts', () => import('./Shortcuts').then((it) => it.ShortcutsSheet), sheet((m) => m.find.shortcuts.title, { width: 560 }));

/** What this person may be about to open, the likeliest first: nobody is brought what they can't open. */
export function usePartsAhead(): { ahead: () => Promise<void> }[] {
  const { projectRole } = useSession();
  const sees = useSeesPlan();
  const manages = managesRegisters(projectRole);
  return useMemo(() => [...(sees ? [TaskPanel] : []), PersonPanel, ...(manages ? [EntryForm, RecordDecisionSheet] : []), ShortcutsSheet, AboutSheet], [sees, manages]);
}
