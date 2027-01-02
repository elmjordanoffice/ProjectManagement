/** What opens over any page, each fetched by itself (`later.tsx`), and when it is fetched before it is asked for. */
import { useMemo, type ReactNode } from 'react';
import { decisionPageWords, riskPageWords, sprintPageWords, taskPanelWords, type Locale } from '@almodeer/i18n';
import { useLook } from '../kit/look';
import { Panel } from '../kit/parts/Panel';
import { useSeesPlan } from '../plan/data';
import { managesRegisters } from '../registers/views';
import { useSession } from '../state/session';
import { useKnownAs } from '../task/known';
import { isWeb } from '../ui/web';
import { later } from './later';
import { useAgileNav } from './nav';

interface Shape {
  onClose: () => void;
  failed: boolean;
  children: ReactNode;
}

type Messages = ReturnType<typeof useLook>['m'];

/** The frame of a panel, under the name it has once it is there. */
const panel = (title: (m: Messages, locale: Locale, failed: boolean) => string) =>
  function PanelShape({ onClose, failed, children }: Shape) {
    const { locale, m } = useLook();
    return (
      <Panel open onClose={onClose} title={title(m, locale, failed)}>
        {children}
      </Panel>
    );
  };

/** The frame of a task, under its own name where whatever led to it has named it. */
function TaskShape({ of, onClose, failed, children }: Shape & { of: { taskId: string } }) {
  const { locale } = useLook();
  const known = useKnownAs(of.taskId);
  const w = taskPanelWords(locale, '');
  return (
    <Panel open onClose={onClose} title={failed ? w.failed : (known ?? w.loading)} named={!failed && known !== null}>
      {children}
    </Panel>
  );
}

/** Opens the page that is open with a task over it. A phone has every part of the app from the start, and no address to load one at. */
const withTask = (taskId: string) => {
  if (!isWeb) return undefined;
  const here = new URL(window.location.href);
  here.searchParams.set('task', taskId);
  return here.pathname + here.search;
};

export const TaskPanel = later(
  'task',
  () => import('../task/TaskPanel').then((it) => it.TaskPanel),
  TaskShape,
  ({ taskId }) => withTask(taskId),
);

/** Work as the backlog has it: from the pages of sprints and of flow, and wherever a task is named that is in no sprint yet (`task/inBacklog.ts`). */
export const ItemPanel = later('item', () => import('../sprints/ItemPanel').then((it) => it.ItemPanel), panel((_, locale, failed) => sprintPageWords(locale, '').item[failed ? 'failed' : 'loading']));
export const PersonPanel = later('person', () => import('../people/PersonPanel').then((it) => it.PersonPanel), panel((m) => m.team.title));
export const AddRisk = later('risk', () => import('../registers/log/AddRisk').then((it) => it.AddRisk), panel((_, locale) => riskPageWords(locale, '').panel.title.risk));
export const AddDecision = later('decision', () => import('../decisions/AddDecision').then((it) => it.AddDecision), panel((_, locale) => decisionPageWords(locale, '').panel.title));
/** A rule of the contract to confirm, from wherever something waits for it. */
export const ConfirmRule = later('rule', () => import('../contract/ConfirmRule').then((it) => it.ConfirmRule), panel((_, locale) => taskPanelWords(locale, '').path.form.confirmRule));
export const AboutPanel = later('about', () => import('./About').then((it) => it.AboutPanel), panel((m) => m.about.title));
export const ShortcutsPanel = later('shortcuts', () => import('./Shortcuts').then((it) => it.ShortcutsPanel), panel((m) => m.find.shortcuts.title));

/** What this person may be about to open, the likeliest first: nobody is brought what they can't open. */
export function usePartsAhead(): { ahead: () => Promise<void> }[] {
  const { projectRole } = useSession();
  const sees = useSeesPlan();
  const offers = useAgileNav();
  const items = sees && !!offers && (offers.backlog || offers.sprint || offers.flow);
  const manages = managesRegisters(projectRole);
  return useMemo(() => [...(sees ? [TaskPanel] : []), ...(items ? [ItemPanel] : []), PersonPanel, ...(manages ? [AddRisk, AddDecision] : []), ShortcutsPanel, AboutPanel], [sees, items, manages]);
}
