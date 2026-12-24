/**
 * How any page opens a task: `useTaskSheet().open(id)`. What opens is src/task/TaskPanel.tsx. A link opens one too, with
 * `?task=` and its id on any page of a project.
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import { radius, shadow, space } from '@almodeer/tokens';
import { PersonSheetHost, PersonSheetProvider } from '../people/PersonSheet';
import { TaskPanel } from '../shell/parts';
import { UndoProvider } from '../state/history';
import { projectIn } from '../state/address';
import { InProject, useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Press, ReadOnlyContext, Text } from '../ui';
import { PlanActionsProvider } from './actions';
import { useSeesPlan } from './data';
import { setOverPage } from './overPage';

interface TaskSheetControls {
  /**
   * Opens a task. `projectId` names its project when it is not the one open: a line of All my projects opens the task
   * over the page, read in that project and the role held there, without changing the project open
   * (docs/one-today.md section 4.3).
   */
  open: (taskId: string, projectId?: string) => void;
  close: () => void;
  openId: string | null;
}

const Ctx = createContext<TaskSheetControls | null>(null);

export function TaskSheetProvider({ children }: { children: ReactNode }) {
  const [opened, setOpened] = useState<{ taskId: string; projectId: string | null } | null>(null);
  const controls = useMemo<TaskSheetControls>(
    () => ({ open: (taskId, projectId) => setOpened({ taskId, projectId: projectId ?? null }), close: () => setOpened(null), openId: opened?.taskId ?? null }),
    [opened],
  );
  useAddressed(controls.open);
  // A task of another project is left out: an address opens one in the project that is open.
  useEffect(() => setOverPage(opened && !opened.projectId ? opened.taskId : null), [opened]);
  const panel = opened ? <TaskPanel taskId={opened.taskId} onSee={(taskId) => setOpened({ ...opened, taskId })} onClose={controls.close} /> : null;
  return (
    <Ctx.Provider value={controls}>
      {children}
      {opened?.projectId ? (
        <ElsewhereTask projectId={opened.projectId} controls={controls}>
          {panel}
        </ElsewhereTask>
      ) : (
        panel
      )}
    </Ctx.Provider>
  );
}

/** Opens the task an address names, for whoever reads the plan, once the project it names is the one open. The name then leaves the address, so that closing it closes it. */
function useAddressed(open: TaskSheetControls['open']) {
  const asked = useGlobalSearchParams<{ task?: string; in?: string }>();
  const { task } = asked;
  const settling = projectIn(asked) !== null;
  const path = usePathname();
  const router = useRouter();
  const sees = useSeesPlan();
  // A new What if keeps the task it is about in its own address.
  const id = typeof task === 'string' && !path.startsWith('/plan/what-if') ? task : null;
  useEffect(() => {
    if (!id || !sees || settling) return;
    router.setParams({ task: undefined });
    open(id);
  }, [id, sees, settling, router, open]);
}

/**
 * A task of a project other than the one open, from a line of All my projects (docs/one-today.md
 * section 4.3): read and changed in its own project, in the role held there, with that project's own
 * undo, its own person sheet, and any task opened from within it in the same project. Writable unless
 * that project is archived, whatever the project open is.
 */
function ElsewhereTask({ projectId, controls, children }: { projectId: string; controls: TaskSheetControls; children: ReactNode }) {
  const { projects } = useSession();
  const inner = useMemo<TaskSheetControls>(() => ({ ...controls, open: (taskId, other) => controls.open(taskId, other ?? projectId) }), [controls, projectId]);
  return (
    <InProject projectId={projectId}>
      <ReadOnlyContext.Provider value={!!projects.find((p) => p.id === projectId)?.archivedOn}>
        <UndoProvider>
          <PlanActionsProvider>
            <PersonSheetProvider>
              <Ctx.Provider value={inner}>
                {children}
                <PersonSheetHost />
              </Ctx.Provider>
            </PersonSheetProvider>
          </PlanActionsProvider>
        </UndoProvider>
      </ReadOnlyContext.Provider>
    </InProject>
  );
}

export function useTaskSheet(): TaskSheetControls {
  const controls = useContext(Ctx);
  if (!controls) throw new Error('useTaskSheet needs TaskSheetProvider');
  return controls;
}

export { canUpdateProgress } from '../task/view';

/**
 * One of a few choices as a pill: quick add's phase and person, who a commitment is owed to, a
 * brief's people, a rule's terms. Neutral, as the segmented control is: the chosen chip is raised
 * in the selected fill with an edge and its label in ink, the others sit on the grey fill. Orange
 * stays for the screen's one main action and the current place.
 */
export function Chip({
  label,
  selected,
  onPress,
  role = 'radio',
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  role?: 'radio' | 'checkbox';
}) {
  const t = useTheme();
  return (
    <Press
      role={role}
      aria-checked={selected}
      onPress={onPress}
      style={({ hovered }) => ({
        paddingHorizontal: space[3],
        minHeight: t.touch ? 44 : 32,
        justifyContent: 'center',
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: selected || hovered || t.prefs.moreContrast ? t.c.controlLine : 'transparent',
        backgroundColor: selected ? t.c.selectedFill : t.c.fill,
        boxShadow: selected ? shadow(1, t.appearance) : undefined,
      })}
    >
      <Text variant="footnote" weight={selected ? '600' : '500'} tone="primary">
        {label}
      </Text>
    </Press>
  );
}
