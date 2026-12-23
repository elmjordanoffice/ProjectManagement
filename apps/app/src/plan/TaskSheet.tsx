/**
 * One task, everything about it, beside the plan: progress, dates and the rule that holds them,
 * who does it and how busy they are then, what it waits for and what follows, notes, and one
 * activity list of comments, check-ins and changes. Its header says first where the task stands,
 * when it is due and how sure its owner is, and who owns it (docs/redesign.md section 3). The same
 * page opens from the plan, Tasks and Commitments: a panel at the window's end on a tablet or a
 * desktop, and a sheet that opens at full height on a phone, closed from its bar or by dragging
 * its handle down.
 */
import { MilestoneReviewLink } from '../foresight/MilestoneReviewLink';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { actualLines, dueDayText, formatPercent, interpolate, pluralise } from '@almodeer/i18n';
import { radius, shadow, space } from '@almodeer/tokens';
import { useTRPC } from '../lib/trpc';
import { InProject, useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import {
  Avatar,
  AvatarStack,
  Button,
  ConfirmDialog,
  Divider,
  IconButton,
  NumberInput,
  Press,
  Segmented,
  Sheet,
  Status,
  Tag,
  Text,
  TextField,
  ReadOnlyContext,
} from '../ui';
import { CheckIcon, MagnifyingGlassIcon, MinusIcon, PencilSimpleIcon, PlusIcon, TrashIcon, XIcon } from '../ui/icons';
import { PersonButton, PersonSheetHost, PersonSheetProvider } from '../people/PersonSheet';
import { PercentStepper } from '../commitments/CheckIn';
import { CommitmentSection, HeldUpLink } from '../commitments/CommitmentSection';
import { useCommitments } from '../commitments/data';
import { canCheckIn } from '../commitments/estimateWords';
import { AcceptanceBlock } from '../living/AcceptanceBlock';
import { useManages } from '../living/data';
import { readyWord } from '../tasks/ready';
import { taskLine } from './taskLine';
import { PlanActionsProvider, usePlanActions, type Saved } from './actions';
import { calendarOf, previewSchedule, recordedProgress, usePlan, type PlanLink, type PlanSnapshot, type PlanTask, type Preview } from './data';
import { day, durationToFinish, linkCode, linkLabel, names, parseDay, parseDuration, parseLag, taskNames } from './format';
import { DeadlineTerms } from './DeadlineTerms';
import { offersSprints, PhaseInSprints } from './PhaseInSprints';
import { ActivitySection, Composer } from './Activity';
import { CalendarButton, DateButton, DatePickerSheet, weekStartOf, type PickerDays } from './DatePicker';
import { dateEffect } from './effect';
import { Fold } from './Fold';

interface TaskSheetControls {
  /**
   * Opens a task's sheet. `projectId` names its project when it is not the one open: a line of All my
   * projects opens the task over the page, read in that project and the role held there, without
   * changing the project open (docs/one-today.md section 4.3).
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
  return (
    <Ctx.Provider value={controls}>
      {children}
      {opened?.projectId ? (
        <ElsewhereTask projectId={opened.projectId} controls={controls}>
          <TaskSheet taskId={opened.taskId} onClose={() => setOpened(null)} />
        </ElsewhereTask>
      ) : opened ? (
        <TaskSheet taskId={opened.taskId} onClose={() => setOpened(null)} />
      ) : null}
    </Ctx.Provider>
  );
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
        <PlanActionsProvider>
          <PersonSheetProvider>
            <Ctx.Provider value={inner}>
              {children}
              <PersonSheetHost />
            </Ctx.Provider>
          </PersonSheetProvider>
        </PlanActionsProvider>
      </ReadOnlyContext.Provider>
    </InProject>
  );
}

export function useTaskSheet(): TaskSheetControls {
  const controls = useContext(Ctx);
  if (!controls) throw new Error('useTaskSheet needs TaskSheetProvider');
  return controls;
}

export { PROGRESS_TONE } from './taskLine';

/** Whether this person may tick the task done or set its percent (the database checks the same). */
export function canUpdateProgress(snapshot: PlanSnapshot, task: PlanTask): boolean {
  if (task.summary) return false;
  return snapshot.canEdit || (snapshot.myPersonId !== null && task.assignees.some((a) => a.personId === snapshot.myPersonId));
}

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

/**
 * A field that saves when you leave it or press Enter, and says what is wrong if it cannot.
 *
 * It saves once per edit: pressing Enter also leaves the field, and that second commit is skipped.
 * While it has focus it keeps the text it started from, so leaving it unchanged saves nothing, even
 * if the task changed elsewhere meanwhile. A change goes on top of the task as it is now while this
 * field's own value is unchanged elsewhere (it touches nothing else). When the field's value changed
 * meanwhile, the change is saved against the version the edit began from, so the server refuses it
 * rather than overwrite a teammate's change; the person's own changes, such as the field they have
 * just left, do not count against it (versions.ts).
 */
export function SaveField<T>({
  label,
  value,
  version,
  parse,
  onSave,
  help,
  editable = true,
  multiline,
  placeholder,
  labelHidden,
  trailing,
}: {
  label: string;
  /** A control at the end of the field, such as the calendar beside a date. */
  trailing?: ReactNode;
  /** For a field under a heading that already names it: the label is still read aloud, but not shown twice. */
  labelHidden?: boolean;
  value: string;
  /** The task's version now. */
  version: number;
  parse: (text: string) => Parsed<T>;
  /** Saves against `version`; resolves with null when the change was refused. */
  onSave: (value: T, version: number) => Promise<Saved | null>;
  help?: string;
  editable?: boolean;
  multiline?: boolean;
  placeholder?: string;
}) {
  const [text, setText] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const focused = useRef(false);
  // The latest props and text. A save that looks again once an earlier one lands runs after the
  // render that started it, so it reads them here.
  const live = useRef({ value, version, parse, onSave, text });
  live.current = { ...live.current, value, version, parse, onSave };
  // What the field held, and the task's version, when this edit began.
  const start = useRef<{ value: string; version: number } | null>(null);
  // While a save is on its way, what it sends (an edit begun meanwhile starts from it), and the
  // keystroke count when it was sent.
  const sending = useRef<{ value: string; version: number; mark: number } | null>(null);
  // The field was left (or Enter pressed) again while a save was on its way.
  const again = useRef(false);
  // Counts keystrokes, to tell whether the person typed while a save was on its way.
  const typed = useRef(0);
  const show = (next: string) => {
    live.current.text = next;
    setText(next);
  };
  useEffect(() => {
    // Typed into while a save is on its way: the end of that save decides what the field shows, and
    // the plan coming back with that save's value must not wipe the newer text first.
    const typedSince = sending.current !== null && typed.current !== sending.current.mark;
    if (!focused.current && !typedSince) {
      live.current.text = value;
      setText(value);
      setError(null);
      // The field shows the task as it is now, so the next edit begins from it.
      start.current = null;
    }
  }, [value]);
  const commit = async (): Promise<void> => {
    if (sending.current) {
      again.current = true;
      return;
    }
    const now = live.current;
    const edit = start.current ?? { value: now.value, version: now.version };
    if (now.text.trim() === edit.value.trim()) {
      setError(null);
      if (!focused.current) {
        // Untouched: show what the task holds now, which may have changed elsewhere meanwhile.
        show(now.value);
        start.current = null;
      }
      return;
    }
    const parsed = now.parse(now.text);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setError(null);
    const sent = { value: now.text, version: edit.version };
    const mark = typed.current;
    sending.current = { ...sent, mark };
    let saved: Saved | null = null;
    try {
      saved = await now.onSave(parsed.value, now.value === edit.value ? now.version : edit.version);
    } finally {
      sending.current = null;
    }
    // Left again, having typed more, while this save was on its way: that text is saved too. After a
    // refusal it is not: the refusal has said why, and the field shows the task as it is now.
    const more = again.current && saved !== null && !focused.current && typed.current !== mark;
    again.current = false;
    // Still in the field (Enter on a platform that keeps focus), or about to save what was typed
    // meanwhile: the next edit begins from what was saved. After a refusal it begins afresh.
    start.current = saved && (focused.current || more) ? sent : null;
    if (!saved && !focused.current) show(live.current.value);
    if (more) await commit();
  };
  return (
    <TextField
      label={label}
      labelHidden={labelHidden}
      value={text}
      onChangeText={(next) => {
        typed.current += 1;
        show(next);
      }}
      onFocus={() => {
        focused.current = true;
        const from = sending.current;
        start.current = from ? { value: from.value, version: from.version } : (start.current ?? { value: live.current.value, version: live.current.version });
      }}
      onBlur={() => {
        focused.current = false;
        void commit();
      }}
      onSubmitEditing={multiline ? undefined : () => void commit()}
      error={error}
      help={help}
      editable={editable}
      multiline={multiline}
      placeholder={placeholder}
      trailing={trailing}
      numberOfLines={multiline ? 4 : undefined}
      textAlignVertical={multiline ? 'top' : undefined}
    />
  );
}

/** A part of the panel under its heading; given a summary, it folds to one row on a phone (UX-19). */
function Section({ title, children, action, summary }: { title: string; children: ReactNode; action?: ReactNode; summary?: string }) {
  return (
    <Fold title={title} summary={summary} action={action}>
      {children}
    </Fold>
  );
}

function Fact({ label, value, tone }: { label: string; value: string; tone?: 'muted' | 'danger' | 'success' }) {
  return (
    <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'baseline' }}>
      <Text variant="footnote" tone="muted" style={{ width: 132 }}>
        {label}
      </Text>
      <Text variant="footnote" weight="600" tone={tone} style={{ flex: 1 }} tabular>
        {value}
      </Text>
    </View>
  );
}

function TaskSheet({ taskId, onClose }: { taskId: string; onClose: () => void }) {
  const t = useTheme();
  const plan = usePlan();
  const actions = usePlanActions();
  const snapshot = plan.data;
  const task = snapshot?.tasks.find((x) => x.id === taskId);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Delivery and acceptance are the managers' to record (docs/living-plans.md 6.1).
  const manages = useManages();
  // On a phone the comment box is pinned to the panel's foot; sending opens the activity it went into.
  const [activityOpen, setActivityOpen] = useState(false);

  // Deleted by someone else while open: there is nothing left to show.
  useEffect(() => {
    if (snapshot && !task) onClose();
  }, [snapshot, task, onClose]);

  if (!snapshot || !task) return null;
  const kind = task.summary ? t.m.plan.summary : task.milestone ? t.m.plan.milestone : null;
  const children = snapshot.tasks.filter((x) => x.wbs.startsWith(`${task.wbs}.`)).length;

  return (
    <Sheet
      open
      onClose={onClose}
      placement="end"
      width={480}
      title={task.name}
      // Its row, as the Schedule's grid numbers it, so the sheet and the row it opened from read the same number.
      description={[interpolate(t.m.task.row, { row: String(task.row) }), kind].filter(Boolean).join(' · ')}
      detent="full"
      pinned={t.layout === 'phone' ? <Composer snapshot={snapshot} task={task} compact onSent={() => setActivityOpen(true)} /> : undefined}
    >
      <Overview snapshot={snapshot} task={task} />
      {snapshot.canEdit ? (
        // The one place a task is renamed on a touch screen, where there is no double-click into the grid.
        <SaveField
          label={t.m.task.name}
          value={task.name}
          version={task.version}
          parse={(text) => (text.trim() ? { ok: true, value: text.trim() } : { ok: false, error: t.m.handheld.quickAdd.nameNeeded })}
          onSave={(name, version) => actions.updateTask({ ...task, version }, { name })}
        />
      ) : null}
      <Divider />
      <ProgressSection snapshot={snapshot} task={task} />
      <Divider />
      {task.summary || task.assignees.length === 0 ? null : (
        <>
          <CommitmentSection snapshot={snapshot} task={task} />
          <Divider />
        </>
      )}
      {task.milestone && task.owedToPartyId && manages ? (
        <>
          <Section title={t.m.acceptance.title}>
            <AcceptanceBlock taskId={task.id} />
          </Section>
          <Divider />
        </>
      ) : null}
      {/* The milestone's private review, for its holder alone (docs/foresight.md section 3.1). */}
      {task.milestone ? <MilestoneReviewLink taskId={task.id} onOpen={onClose} /> : null}
      {offersSprints(snapshot, task) ? (
        <>
          <Section title={t.m.agilePlan.phase.title}>
            <PhaseInSprints snapshot={snapshot} task={task} />
          </Section>
          <Divider />
        </>
      ) : null}
      <WhenSection snapshot={snapshot} task={task} />
      <Divider />
      <PeopleSection snapshot={snapshot} task={task} />
      <Divider />
      <LinksSection snapshot={snapshot} task={task} />
      <Divider />
      <Section title={t.m.task.notes}>
        <SaveField
          label={t.m.task.notes}
          labelHidden
          value={task.notes ?? ''}
          version={task.version}
          multiline
          editable={snapshot.canEdit}
          placeholder={t.m.task.notesPlaceholder}
          parse={(text) => ({ ok: true, value: text.trim() || null })}
          onSave={(notes, version) => actions.updateTask({ ...task, version }, { notes })}
        />
      </Section>
      <Divider />
      <ActivitySection snapshot={snapshot} task={task} composer={t.layout !== 'phone'} open={t.layout === 'phone' ? activityOpen : undefined} onToggle={setActivityOpen} />
      {snapshot.canEdit ? (
        <>
          <Divider />
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={t.m.task.deleteTask} variant="destructive" size="small" icon={TrashIcon} onPress={() => setConfirmDelete(true)} />
          </View>
          <ConfirmDialog
            open={confirmDelete}
            title={interpolate(t.m.plan.deleteTitle, { name: task.name })}
            body={children > 0 ? pluralise(t.locale, t.m.plan.deleteBodyChildren, children) : t.m.plan.deleteBody}
            confirmLabel={t.m.plan.delete}
            destructive
            onCancel={() => setConfirmDelete(false)}
            onConfirm={() => {
              setConfirmDelete(false);
              onClose();
              void actions.deleteTasks([task]);
            }}
          />
        </>
      ) : null}
    </Sheet>
  );
}

function Overview({ snapshot, task }: { snapshot: PlanSnapshot; task: PlanTask }) {
  const t = useTheme();
  const byId = new Map(snapshot.tasks.map((x) => [x.id, x]));
  const waiting = task.waitingOn.map((id) => byId.get(id)?.name).filter((n): n is string => !!n);
  const [deadline, other] = task.deadlines;
  const passed = !!deadline && task.status !== 'done' && snapshot.today > deadline.date;
  // A late task whose deadline has passed says so in the sentence; any other missed deadline gets its tag.
  const deadlineTag = task.deadlineMissed && deadline && !(passed && task.progress === 'late') ? dueDayText(t.locale, deadline.date, other?.date, 'medium') : null;
  const commitments = useCommitments().data;
  const c = commitments?.commitments.find((x) => x.taskId === task.id) ?? null;
  const people = new Map(commitments?.people.map((p) => [p.id, p]));
  // One plain sentence first: "Late: due 10 Feb, 50% done, owner says at risk" (UX-46).
  const line = taskLine(t.locale, t.m, snapshot, task, c ? { ...c, owners: c.owners.length, canCheckIn: canCheckIn(c.owners, people) } : null);
  const word = task.summary ? null : readyWord(task);
  return (
    <View style={{ gap: space[2] }}>
      {/* The root of a delay comes first, before what the task waits for directly. */}
      <TaskHead snapshot={snapshot} task={task} line={line} />
      <HeldUpLink task={task} />
      {(task.critical && !task.summary) || deadlineTag ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'center' }}>
          {task.critical && !task.summary ? <Tag label={t.m.task.critical} /> : null}
          {deadlineTag ? <Tag label={interpolate(passed ? t.m.plan.deadlinePassed : t.m.plan.deadlineMissed, { date: deadlineTag })} /> : null}
        </View>
      ) : null}
      {/* "Ready to start" only while it is news: not on a late task, where it would read as good news. */}
      {word === 'ready' && task.status === 'not_started' ? (
        <Text variant="footnote" tone="muted">
          {t.m.task.ready}
        </Text>
      ) : word === 'waiting' ? (
        <Text variant="footnote">{interpolate(t.m.task.waitingFor, { names: taskNames(t.locale, waiting) })}</Text>
      ) : null}
      {task.summary ? (
        <Text variant="footnote" tone="muted">
          {t.m.task.summaryNote}
        </Text>
      ) : task.milestone ? (
        <Text variant="footnote" tone="muted">
          {t.m.task.milestoneNote}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * The page's header: where the task stands, when it is due and how sure its owner is, in one plain
 * sentence that starts with its state (UX-46), and who owns it, as avatars with their names.
 */
function TaskHead({ snapshot, task, line }: { snapshot: PlanSnapshot; task: PlanTask; line: ReturnType<typeof taskLine> }) {
  const t = useTheme();
  const people = new Map(snapshot.people.map((p) => [p.id, p.name]));
  const owners = task.assignees.map((a) => people.get(a.personId)).filter((n): n is string => !!n);
  return (
    <View style={{ gap: space[2] }}>
      <Status tone={line.tone} label={line.text} />
      {task.summary ? null : owners.length > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <AvatarStack people={owners.map((n) => ({ name: n }))} size={28} max={4} />
          <Text variant="footnote" weight="500" numberOfLines={2} autoDirection style={{ flexShrink: 1 }}>
            {names(t.locale, owners)}
          </Text>
        </View>
      ) : (
        <Text variant="footnote" tone="muted">
          {t.m.find.filters.nobody}
        </Text>
      )}
    </View>
  );
}

/**
 * The task's percent done, set with − and + or a quick value and saved a moment after the last
 * press, so a run of presses is one change and one undo. Closing the panel saves a change still
 * waiting. A save waits until the plan shows the previous one, so it is never sent against an old version.
 */
function usePercent(task: PlanTask): [number, (value: number) => void] {
  const actions = usePlanActions();
  const [value, setValue] = useState(task.percentComplete);
  const latest = useRef({ task, value, actions });
  latest.current = { task, value, actions };
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The version the last save was sent against, and when.
  const sent = useRef<{ version: number; at: number } | null>(null);

  useEffect(() => {
    if (!timer.current) setValue(task.percentComplete);
  }, [task.percentComplete]);

  const commit = (now: boolean) => {
    timer.current = null;
    const { task: current, value: wanted, actions: act } = latest.current;
    const waiting = sent.current && current.version <= sent.current.version && Date.now() - sent.current.at < 3000;
    if (waiting && !now) {
      timer.current = setTimeout(() => commit(false), 250);
      return;
    }
    if (wanted === current.percentComplete) return;
    sent.current = { version: current.version, at: Date.now() };
    void act.setProgress(current, { percent: wanted }).then((saved) => {
      if (saved) return;
      // Refused: the refusal has said why; show what the task holds now.
      sent.current = null;
      setValue(latest.current.task.percentComplete);
    });
  };

  useEffect(
    () => () => {
      if (!timer.current) return;
      clearTimeout(timer.current);
      commit(true);
    },
    [],
  );

  const change = (next: number) => {
    setValue(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => commit(false), 700);
  };
  return [value, change];
}

/**
 * Status and percent done: the task's one percent control (UX-26). The check-in further down asks
 * only how sure the owner is.
 */
function ProgressSection({ snapshot, task }: { snapshot: PlanSnapshot; task: PlanTask }) {
  const t = useTheme();
  const actions = usePlanActions();
  const can = canUpdateProgress(snapshot, task);
  const [percent, setPercent] = usePercent(task);
  const percentText = interpolate(t.m.commitments.percentDone, { percent: formatPercent(t.locale, task.percentComplete / 100) });
  return (
    <Section title={t.m.task.status}>
      {can ? (
        <>
          <Segmented
            label={t.m.task.status}
            value={recordedProgress(task).status}
            segments={(['not_started', 'in_progress', 'done'] as const).map((s) => ({ value: s, label: t.m.task.statuses[s] }))}
            onChange={(status) => void actions.setProgress(task, { status })}
          />
          {task.milestone ? null : <PercentStepper label={t.m.task.percent} value={percent} onChange={setPercent} />}
        </>
      ) : (
        <View style={{ gap: space[2] }}>
          <Fact
            label={t.m.task.status}
            value={
              task.summary
                ? formatPercent(t.locale, task.percentComplete / 100)
                : task.milestone
                  ? t.m.task.statuses[task.status]
                  : `${t.m.task.statuses[task.status]} · ${percentText}`
            }
          />
          {task.summary ? null : (
            <Text variant="footnote" tone="muted">
              {t.m.task.progressReadOnly}
            </Text>
          )}
        </View>
      )}
      {task.recorded ? (
        <Text variant="footnote" tone="muted">
          {t.m.task.acceptedNotMarked}
        </Text>
      ) : null}
      <ProgressBar percent={can && !task.milestone ? percent : task.percentComplete} />
    </Section>
  );
}

function ProgressBar({ percent }: { percent: number }) {
  const t = useTheme();
  return (
    <View aria-hidden style={{ height: 6, borderRadius: radius.pill, backgroundColor: t.c.fill, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(100, percent))}%`, height: '100%', backgroundColor: percent >= 100 ? t.c.green : t.c.selectionFill }} />
    </View>
  );
}

const CONSTRAINTS = ['ASAP', 'ALAP', 'SNET', 'SNLT', 'FNET', 'FNLT', 'MSO', 'MFO'] as const;

function WhenSection({ snapshot, task }: { snapshot: PlanSnapshot; task: PlanTask }) {
  const t = useTheme();
  const actions = usePlanActions();
  // A row in a sprint takes its sprint's dates, and a phase that runs in sprints its planned sprints', so neither's dates are typed (section 17.1).
  const editable = snapshot.canEdit && !task.summary && !task.sprintDated && !task.inSprints;
  const rules = snapshot.canEdit && !task.summary && !task.sprintDated;
  const calendar = useMemo(() => calendarOf(snapshot), [snapshot]);
  const needsDate = task.constraint.type !== 'ASAP' && task.constraint.type !== 'ALAP';
  const variance = task.variance;
  const days: PickerDays = { today: snapshot.today, weekStart: weekStartOf(snapshot.calendar.workingWeekdays), workday: (iso) => calendar.isWorkday(iso) };
  const finishLength = (iso: string) => durationToFinish(calendar, task.start, iso);
  // What a change would move, said before it is saved (UX-54).
  const effectOf = (preview: Preview) => {
    const after = previewSchedule(snapshot, calendar, preview);
    return after ? effectText(t, dateEffect(snapshot.tasks, after.tasks, task.id, snapshot.keyDate)) : null;
  };
  const slack = task.totalSlack <= 0 ? t.m.plan.noSlack : pluralise(t.locale, t.m.plan.slack, task.totalSlack);
  // The key date is read with what each of its dates rests on, so its planned day stays inside, under the plan's own fields.
  const summary = task.milestone
    ? task.id === snapshot.keyDate?.taskId
      ? undefined
      : day(t.locale, task.start)
    : [`${day(t.locale, task.start, 'short')} – ${day(t.locale, task.finish)}`, task.summary ? null : slack].filter(Boolean).join(' · ');

  return (
    <Section title={t.m.task.when} summary={summary}>
      <View style={{ flexDirection: 'row', gap: space[3] }}>
        <View style={{ flex: 1 }}>
          <TaskDate
            label={t.m.task.start}
            value={task.start}
            task={task}
            editable={editable}
            days={days}
            effect={(iso) => effectOf({ taskId: task.id, start: iso })}
            onSave={(start, version) => actions.updateTask({ ...task, version }, { start })}
          />
        </View>
        <View style={{ flex: 1 }}>
          <TaskDate
            label={t.m.task.finish}
            value={task.finish}
            task={task}
            editable={editable && !task.milestone}
            days={days}
            problem={(iso) => (finishLength(iso) === null ? t.m.plan.errors.badDate : null)}
            effect={(iso) => {
              const duration = finishLength(iso);
              return duration === null ? null : effectOf({ taskId: task.id, duration });
            }}
            onSave={(iso, version) => {
              const duration = finishLength(iso);
              return duration === null ? Promise.resolve(null) : actions.updateTask({ ...task, version }, { duration });
            }}
          />
        </View>
      </View>
      {t.touch && editable && !task.milestone ? (
        <DurationStepper task={task} effect={(duration) => effectOf({ taskId: task.id, duration })} />
      ) : (
        <SaveField
          label={t.m.task.duration}
          value={String(task.duration)}
          version={task.version}
          editable={editable}
          help={editable ? t.m.task.durationHint : undefined}
          parse={(text) => {
            const n = parseDuration(text);
            return n === null ? { ok: false, error: t.m.plan.errors.badNumber } : { ok: true, value: n };
          }}
          onSave={(duration, version) => actions.updateTask({ ...task, version }, { duration })}
        />
      )}
      {task.sprintDated ? (
        <Text variant="footnote" tone="muted">
          {t.m.agilePlan.schedule.fixed}
        </Text>
      ) : null}
      {rules ? (
        <View style={{ gap: space[3] }}>
          <View style={{ gap: space[2] }}>
            <Text variant="footnote" weight="600">
              {t.m.task.scheduling}
            </Text>
            <Segmented
              label={t.m.task.scheduling}
              value={task.mode}
              segments={[
                { value: 'auto', label: t.m.task.autoMode },
                { value: 'manual', label: t.m.task.manualMode },
              ]}
              onChange={(mode) => void actions.updateTask(task, { mode })}
            />
            {task.mode === 'manual' ? (
              <Text variant="footnote" tone="muted">
                {t.m.task.modeHint}
              </Text>
            ) : null}
          </View>
          {task.mode === 'auto' ? (
            <View style={{ gap: space[2] }}>
              <Text variant="footnote" weight="600">
                {t.m.task.dateRule}
              </Text>
              <View role="radiogroup" aria-label={t.m.task.dateRule} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>
                {CONSTRAINTS.map((type) => (
                  <Chip
                    key={type}
                    label={t.m.plan.constraints[type]}
                    selected={task.constraint.type === type}
                    onPress={() =>
                      void actions.updateTask(task, {
                        constraint: { type, date: type === 'ASAP' || type === 'ALAP' ? null : (task.constraint.date ?? (type.startsWith('F') || type === 'MFO' ? task.finish : task.start)) },
                      })
                    }
                  />
                ))}
              </View>
              {needsDate ? (
                <TaskDate
                  label={t.m.task.ruleDate}
                  value={task.constraint.date}
                  task={task}
                  editable
                  days={days}
                  // A "start no earlier than" date moves the task as a dragged bar would; the other rules are shown once saved.
                  effect={task.constraint.type === 'SNET' ? (iso) => effectOf({ taskId: task.id, start: iso }) : undefined}
                  onSave={(date, version) => actions.updateTask({ ...task, version }, { constraint: { type: task.constraint.type, date } })}
                />
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}
      <View style={{ gap: space[2] }}>
        <TaskDate
          label={t.m.task.deadline}
          value={task.deadline}
          task={task}
          editable={snapshot.canEdit}
          days={days}
          placeholder={t.m.task.noDeadline}
          help={snapshot.canEdit ? t.m.task.deadlineHint : undefined}
          onSave={(deadline, version) => actions.updateTask({ ...task, version }, { deadline })}
          onClear={snapshot.canEdit && task.deadline ? () => void actions.updateTask(task, { deadline: null }) : undefined}
          clearLabel={t.m.task.removeDeadline}
        />
        <DeadlineTerms snapshot={snapshot} task={task} />
      </View>
      <View style={{ gap: space[1] }}>
        {task.summary ? null : <Fact label={t.m.task.slackLine} value={slack} tone={task.totalSlack < 0 ? 'danger' : undefined} />}
        {variance ? (
          <Fact
            label={t.m.task.baselineLine}
            value={
              variance.finishDays > 0
                ? pluralise(t.locale, t.m.plan.laterThanBaseline, variance.finishDays)
                : variance.finishDays < 0
                  ? pluralise(t.locale, t.m.plan.earlierThanBaseline, -variance.finishDays)
                  : t.m.plan.onBaseline
            }
            tone={variance.finishDays > 0 ? 'danger' : variance.finishDays < 0 ? 'success' : undefined}
          />
        ) : null}
        {!task.summary && snapshot.progressKeptFrom ? (
          <View testID="task-actual">
            <Fact
              label={t.m.foresight.actual.title}
              // In the sheet's own date style ("18 Jan 2027"), each date kept on one line.
              value={actualLines(t.locale, { actualStartOn: task.actualStartOn, actualFinishOn: task.actualFinishOn, percentComplete: task.percentComplete, keptFrom: snapshot.progressKeptFrom }, 'medium').join(' · ')}
            />
          </View>
        ) : null}
      </View>
    </Section>
  );
}

/** "Moves 3 later tasks · Go-live stays planned for 22 Aug 2027": where the plan puts it, never when it will happen. */
function effectText(t: ReturnType<typeof useTheme>, effect: ReturnType<typeof dateEffect>): string {
  const e = t.m.handheld.effect;
  const parts = [effect.moved > 0 ? pluralise(t.locale, e.moves, effect.moved) : e.movesNone];
  if (effect.key) parts.push(interpolate(effect.key.moves ? e.keyMoves : e.keyStays, { name: effect.key.name, date: day(t.locale, effect.key.date) }));
  return parts.join(' · ');
}

/**
 * One of the task's dates. Where there is a keyboard it is typed, with the calendar beside it; on a
 * touch screen it is a button that opens the calendar, so no keyboard comes up (UX-54). The calendar
 * says what the change would move before it is saved.
 */
function TaskDate({
  label,
  value,
  task,
  editable,
  days,
  effect,
  problem,
  onSave,
  onClear,
  clearLabel,
  placeholder,
  help,
}: {
  label: string;
  value: string | null;
  task: PlanTask;
  editable: boolean;
  days: PickerDays;
  effect?: (iso: string) => string | null;
  /** Why a day cannot be chosen, such as a finish before the start. */
  problem?: (iso: string) => string | null;
  onSave: (iso: string, version: number) => Promise<Saved | null>;
  /** For a date that may be taken away, such as the deadline. */
  onClear?: () => void;
  clearLabel?: string;
  placeholder?: string;
  help?: string;
}) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  // The version the task had when the calendar opened: a change made meanwhile is refused, not overwritten.
  const version = useRef(task.version);
  const show = () => {
    version.current = task.version;
    setOpen(true);
  };
  const picker = editable ? (
    <DatePickerSheet
      open={open}
      onClose={() => setOpen(false)}
      title={label}
      value={value}
      days={days}
      effect={effect}
      problem={problem}
      confirmLabel={t.m.task.save}
      onPick={(iso) => {
        setOpen(false);
        if (iso !== value) void onSave(iso, version.current);
      }}
      onClear={
        onClear
          ? () => {
              setOpen(false);
              onClear();
            }
          : undefined
      }
      clearLabel={clearLabel}
    />
  ) : null;
  if (t.touch) {
    return (
      <>
        <DateButton label={label} value={value} placeholder={placeholder} help={help} disabled={!editable} onPress={show} />
        {picker}
      </>
    );
  }
  return (
    <View style={{ gap: space[2] }}>
      <SaveField
        label={label}
        value={value ? day(t.locale, value) : ''}
        version={task.version}
        editable={editable}
        placeholder={placeholder}
        help={help}
        parse={(text): Parsed<string> => {
          const iso = parseDay(text);
          if (!iso) return { ok: false, error: t.m.plan.errors.badDate };
          const wrong = problem?.(iso);
          return wrong ? { ok: false, error: wrong } : { ok: true, value: iso };
        }}
        onSave={onSave}
        trailing={editable ? <CalendarButton label={label} onPress={show} /> : undefined}
      />
      {onClear ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Button label={clearLabel ?? t.m.datePicker.clear} variant="quiet" size="small" onPress={onClear} />
        </View>
      ) : null}
      {picker}
    </View>
  );
}

/**
 * The duration on a touch screen: − and + a working day at a time, or typed on the number keyboard
 * (UX-54). The change waits, with what it would move, until Save, so a run of presses is one change.
 */
function DurationStepper({ task, effect }: { task: PlanTask; effect: (duration: number) => string | null }) {
  const t = useTheme();
  const actions = usePlanActions();
  const [draft, setDraft] = useState<number | null>(null);
  const version = useRef(task.version);
  const value = draft ?? task.duration;
  const change = (next: number) => {
    if (draft === null) version.current = task.version;
    setDraft(Math.max(1, Math.min(3650, next)));
  };
  const pending = draft !== null && draft !== task.duration;
  return (
    <View style={{ gap: space[2] }}>
      <Text variant="footnote" weight="600">
        {t.m.task.duration}
      </Text>
      <View role="group" aria-label={t.m.task.duration} style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        <IconButton icon={MinusIcon} label={t.m.handheld.dayShorter} disabled={value <= 1} onPress={() => change(value - 1)} />
        <NumberInput label={t.m.task.duration} value={value} onCommit={change} min={1} max={3650} />
        <IconButton icon={PlusIcon} label={t.m.handheld.dayLonger} onPress={() => change(value + 1)} />
        <Text variant="footnote" tone="muted">
          {t.m.handheld.workingDays}
        </Text>
      </View>
      {pending ? (
        <View style={{ gap: space[2] }}>
          <Text variant="footnote" tone="muted" role="status" testID="date-effect">
            {effect(value)}
          </Text>
          <View style={{ flexDirection: 'row', gap: space[2] }}>
            <Button label={t.m.common.cancel} size="small" onPress={() => setDraft(null)} />
            <Button
              label={t.m.task.save}
              size="small"
              variant="primary"
              onPress={() => {
                const duration = value;
                setDraft(null);
                void actions.updateTask({ ...task, version: version.current }, { duration });
              }}
            />
          </View>
        </View>
      ) : null}
    </View>
  );
}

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

function busyLine(m: ReturnType<typeof useTheme>['m'], locale: ReturnType<typeof useTheme>['locale'], peak: number): string {
  if (peak <= 0) return m.task.busyFree;
  if (peak < 100) return interpolate(m.task.busyPartly, { percent: formatPercent(locale, peak / 100) });
  if (peak === 100) return m.task.busyFull;
  return interpolate(m.task.busyOver, { percent: formatPercent(locale, peak / 100) });
}

const ALLOCATIONS = ['25', '50', '75', '100'] as const;

function PeopleSection({ snapshot, task }: { snapshot: PlanSnapshot; task: PlanTask }) {
  const t = useTheme();
  const trpc = useTRPC();
  const actions = usePlanActions();
  const [choosing, setChoosing] = useState(false);
  const canAssign = snapshot.canEdit && !task.summary;
  const busy = useQuery(trpc.plan.busy.queryOptions({ taskId: task.id }, { enabled: canAssign }));
  const peakOf = new Map((busy.data ?? []).map((b) => [b.personId, b.peakPercent]));
  const assigned = new Map(task.assignees.map((a) => [a.personId, a.allocation]));
  const people = snapshot.people;
  const shown = choosing ? people : people.filter((p) => assigned.has(p.id));

  const setAllocation = (personId: string, allocation: number | null) => void actions.assign(task, personId, allocation);

  if (task.summary) return null;
  const onTask = people.filter((p) => assigned.has(p.id)).map((p) => p.name);
  return (
    <Section
      title={t.m.task.people}
      summary={onTask.length > 0 ? names(t.locale, onTask) : t.m.task.nobody}
      action={
        canAssign && people.length > 0 ? (
          <Button
            label={choosing ? t.m.task.save : t.m.task.assign}
            variant={choosing ? 'primary' : 'secondary'}
            size="small"
            icon={choosing ? CheckIcon : PlusIcon}
            onPress={() => setChoosing((v) => !v)}
          />
        ) : null
      }
    >
      {people.length === 0 ? (
        <View style={{ gap: space[1] }}>
          <Text variant="body" weight="600">
            {t.m.task.noPeopleTitle}
          </Text>
          <Text variant="footnote" tone="muted">
            {t.m.task.noPeopleBody}
          </Text>
        </View>
      ) : shown.length === 0 ? (
        <Text variant="footnote" tone="muted">
          {t.m.task.nobody}
        </Text>
      ) : (
        <View style={{ gap: space[1] }}>
          {shown.map((person) => {
            const allocation = assigned.get(person.id);
            const peak = peakOf.get(person.id) ?? 0;
            const withThis = peak + (allocation ?? 100);
            const detail = [person.roleTitle, person.partyName].filter(Boolean).join(' · ');
            const who = (
              <>
                <Avatar name={person.name} size={32} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text variant="body" weight="600" numberOfLines={1} autoDirection>
                    {person.name}
                  </Text>
                  {detail ? (
                    <Text variant="footnote" tone="muted" numberOfLines={1} autoDirection>
                      {detail}
                    </Text>
                  ) : null}
                </View>
              </>
            );
            return (
              <View
                key={person.id}
                style={{
                  gap: space[2],
                  padding: space[3],
                  borderRadius: radius.m,
                  backgroundColor: allocation ? t.c.surface : 'transparent',
                  borderWidth: 1,
                  borderColor: allocation ? 'transparent' : t.c.line,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
                  {/* Outside choosing, the name opens the person's sheet (UX-18); while choosing, the button beside it adds or removes them. */}
                  {choosing ? (
                    <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space[3] }}>{who}</View>
                  ) : (
                    <PersonButton
                      personId={person.id}
                      ring="inner"
                      style={({ hovered }) => ({
                        flex: 1,
                        minWidth: 0,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: space[3],
                        minHeight: 44,
                        borderRadius: radius.s,
                        backgroundColor: hovered ? t.c.glassHover : 'transparent',
                      })}
                    >
                      {who}
                    </PersonButton>
                  )}
                  {choosing ? (
                    <IconButton
                      icon={allocation ? XIcon : PlusIcon}
                      label={interpolate(allocation ? t.m.task.remove : t.m.task.add, { name: person.name })}
                      onPress={() => setAllocation(person.id, allocation ? null : 100)}
                    />
                  ) : allocation && allocation < 100 ? (
                    <Text variant="footnote" tone="muted" tabular>
                      {interpolate(t.m.task.allocationOf, { percent: formatPercent(t.locale, allocation / 100) })}
                    </Text>
                  ) : null}
                </View>
                {canAssign && busy.data ? (
                  <Text variant="footnote" tone={withThis > 100 ? 'danger' : 'muted'}>
                    {busyLine(t.m, t.locale, peak)}
                    {allocation || choosing ? ` · ${interpolate(t.m.task.wouldBe, { percent: formatPercent(t.locale, withThis / 100) })}` : ''}
                  </Text>
                ) : null}
                {choosing && allocation ? (
                  <View style={{ gap: space[1] }}>
                    <Text variant="caption" tone="muted">
                      {t.m.task.allocation}
                    </Text>
                    <Segmented
                      label={interpolate(t.m.task.allocationFor, { name: person.name })}
                      value={(ALLOCATIONS.find((a) => Number(a) === allocation) ?? '100') as (typeof ALLOCATIONS)[number]}
                      segments={ALLOCATIONS.map((a) => ({ value: a, label: formatPercent(t.locale, Number(a) / 100) }))}
                      onChange={(a) => setAllocation(person.id, Number(a))}
                    />
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    </Section>
  );
}

function LinksSection({ snapshot, task }: { snapshot: PlanSnapshot; task: PlanTask }) {
  const t = useTheme();
  const actions = usePlanActions();
  const [adding, setAdding] = useState<'before' | 'after' | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const byId = new Map(snapshot.tasks.map((x) => [x.id, x]));
  const before = snapshot.links.filter((l) => l.successorId === task.id);
  const after = snapshot.links.filter((l) => l.predecessorId === task.id);
  if (task.summary) return null;

  // The one-line summary of a folded list on a phone: the tasks' names, or that there are none.
  const linkedNames = (links: PlanLink[], other: (l: PlanLink) => string, empty: string) => {
    const linked = links.map((l) => byId.get(other(l))?.name).filter((n): n is string => !!n);
    return linked.length > 0 ? taskNames(t.locale, linked) : empty;
  };

  const list = (links: PlanLink[], other: (l: PlanLink) => string, empty: string) =>
    links.length === 0 ? (
      <Text variant="footnote" tone="muted">
        {empty}
      </Text>
    ) : (
      <View style={{ gap: space[1] }}>
        {links.map((link) => {
          const o = byId.get(other(link));
          if (!o) return null;
          return editing === link.id ? (
            <LinkEditor key={link.id} link={link} otherName={o.name} onDone={() => setEditing(null)} />
          ) : (
            <View key={link.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], paddingVertical: space[1] }}>
              <Text variant="footnote" tone="muted" tabular style={{ minWidth: 28 }}>
                {linkCode(o.row, { type: 'FS', lag: 0, lagUnit: 'd' })}
              </Text>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="body" numberOfLines={1} autoDirection>
                  {o.name}
                </Text>
                <Text variant="footnote" tone="muted">
                  {linkLabel(t.locale, t.m, link)}
                </Text>
              </View>
              {snapshot.canEdit ? (
                <IconButton icon={PencilSimpleIcon} label={interpolate(t.m.task.editLink, { name: o.name })} onPress={() => setEditing(link.id)} />
              ) : null}
            </View>
          );
        })}
      </View>
    );

  return (
    <View style={{ gap: space[5] }}>
      <Section title={t.m.task.waitsFor} summary={linkedNames(before, (l) => l.predecessorId, t.m.task.nothingBefore)}>
        {list(before, (l) => l.predecessorId, t.m.task.nothingBefore)}
        {snapshot.canEdit ? (
          adding === 'before' ? (
            <TaskPicker
              snapshot={snapshot}
              exclude={new Set([task.id, ...before.map((l) => l.predecessorId)])}
              onPick={(id) => {
                setAdding(null);
                void actions.addLink({ predecessorId: id, successorId: task.id });
              }}
              onCancel={() => setAdding(null)}
            />
          ) : (
            <View style={{ alignItems: 'flex-start' }}>
              <Button label={t.m.task.addBefore} variant="quiet" size="small" icon={PlusIcon} onPress={() => setAdding('before')} />
            </View>
          )
        ) : null}
      </Section>
      <Section title={t.m.task.thenComes} summary={linkedNames(after, (l) => l.successorId, t.m.task.nothingAfter)}>
        {list(after, (l) => l.successorId, t.m.task.nothingAfter)}
        {snapshot.canEdit ? (
          adding === 'after' ? (
            <TaskPicker
              snapshot={snapshot}
              exclude={new Set([task.id, ...after.map((l) => l.successorId)])}
              onPick={(id) => {
                setAdding(null);
                void actions.addLink({ predecessorId: task.id, successorId: id });
              }}
              onCancel={() => setAdding(null)}
            />
          ) : (
            <View style={{ alignItems: 'flex-start' }}>
              <Button label={t.m.task.addAfter} variant="quiet" size="small" icon={PlusIcon} onPress={() => setAdding('after')} />
            </View>
          )
        ) : null}
      </Section>
    </View>
  );
}

/** Finds a task by row number or name; summary tasks are left out, as links join the work itself. */
function TaskPicker({
  snapshot,
  exclude,
  onPick,
  onCancel,
}: {
  snapshot: PlanSnapshot;
  exclude: Set<string>;
  onPick: (taskId: string) => void;
  onCancel: () => void;
}) {
  const t = useTheme();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const matches = snapshot.tasks
    .filter((x) => !x.summary && !exclude.has(x.id))
    .filter((x) => !q || String(x.row) === q || x.name.toLowerCase().includes(q))
    .slice(0, 8);
  return (
    <View style={{ gap: space[2], padding: space[3], borderRadius: radius.m, borderWidth: 1, borderColor: t.c.line }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space[2] }}>
        <View style={{ flex: 1 }}>
          <TextField
            label={t.m.task.findTask}
            labelHidden
            placeholder={t.m.task.findTask}
            value={query}
            onChangeText={setQuery}
            autoFocus
            leading={<MagnifyingGlassIcon size={16} color={t.c.inkMuted} />}
            onSubmitEditing={() => matches[0] && onPick(matches[0].id)}
          />
        </View>
        <IconButton icon={XIcon} label={t.m.common.cancel} onPress={onCancel} />
      </View>
      {matches.length === 0 ? (
        <Text variant="footnote" tone="muted">
          {t.m.task.noTaskMatches}
        </Text>
      ) : (
        matches.map((x) => (
          <Press
            key={x.id}
            role="button"
            aria-label={interpolate(t.m.task.rowAndName, { row: x.row, name: x.name })}
            onPress={() => onPick(x.id)}
            style={({ hovered }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: space[2],
              minHeight: t.touch ? 44 : 36,
              paddingHorizontal: space[2],
              borderRadius: radius.s,
              backgroundColor: hovered ? t.c.fill : 'transparent',
            })}
          >
            <Text variant="footnote" tone="muted" tabular style={{ minWidth: 28 }}>
              {x.row}
            </Text>
            <Text variant="body" numberOfLines={1} style={{ flex: 1 }} autoDirection>
              {x.name}
            </Text>
          </Press>
        ))
      )}
    </View>
  );
}

const LINK_TYPES = ['FS', 'SS', 'FF', 'SF'] as const;

/** Changes how two linked tasks relate: the type, and how long the second waits (or overlaps). */
export function LinkEditor({ link, otherName, onDone }: { link: PlanLink; otherName: string; onDone: () => void }) {
  const t = useTheme();
  const actions = usePlanActions();
  const [type, setType] = useState(link.type);
  const [lagText, setLagText] = useState(String(link.lag));
  const [unit, setUnit] = useState(link.lagUnit);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    const lag = parseLag(lagText);
    if (lag === null) {
      setError(unit === '%' ? t.m.plan.errors.badPercent : t.m.plan.errors.badNumber);
      return;
    }
    if (await actions.updateLink(link, { type, lag, lagUnit: unit })) onDone();
  };
  return (
    <View style={{ gap: space[3], padding: space[3], borderRadius: radius.m, backgroundColor: t.c.surface }}>
      <Text variant="body" weight="600" autoDirection>
        {otherName}
      </Text>
      <View role="radiogroup" aria-label={t.m.plan.link} style={{ gap: space[1] }}>
        {LINK_TYPES.map((value) => (
          <Press
            key={value}
            role="radio"
            aria-checked={type === value}
            onPress={() => setType(value)}
            style={({ hovered }) => ({
              flexDirection: 'row',
              gap: space[3],
              alignItems: 'center',
              padding: space[2],
              borderRadius: radius.s,
              backgroundColor: type === value ? t.c.raised : hovered ? t.c.fill : 'transparent',
              borderWidth: 1,
              borderColor: type === value ? t.c.button : 'transparent',
            })}
          >
            <LinkGlyph type={value} />
            <View style={{ flex: 1 }}>
              <Text variant="footnote" weight="600">
                {t.m.plan.linkTypes[value]}
              </Text>
              <Text variant="caption" tone="muted">
                {t.m.plan.linkTypeHints[value]}
              </Text>
            </View>
          </Press>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start' }}>
        <View style={{ width: 110 }}>
          <TextField label={t.m.plan.lag} value={lagText} onChangeText={setLagText} error={error} keyboardType="numbers-and-punctuation" />
        </View>
        <View style={{ gap: 6, paddingTop: 0 }}>
          <Text variant="footnote" weight="600">
            {' '}
          </Text>
          <Segmented
            label={t.m.plan.lag}
            value={unit}
            segments={[
              { value: 'd', label: t.m.plan.lagDays },
              { value: '%', label: t.m.plan.lagPercent },
            ]}
            onChange={setUnit}
          />
        </View>
      </View>
      <Text variant="caption" tone="muted">
        {t.m.plan.lagHint}
      </Text>
      <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap' }}>
        <Button label={t.m.plan.saveLink} size="small" onPress={() => void save()} />
        <Button label={t.m.common.cancel} size="small" variant="secondary" onPress={onDone} />
        <View style={{ flex: 1 }} />
        <Button
          label={t.m.plan.removeLink}
          size="small"
          variant="quiet"
          icon={TrashIcon}
          onPress={async () => {
            if (await actions.removeLink(link)) onDone();
          }}
        />
      </View>
    </View>
  );
}

/** A small drawing of the link type: which end of the first bar the second bar hangs from. */
export function LinkGlyph({ type }: { type: PlanLink['type'] }) {
  const t = useTheme();
  const fromEnd = type === 'FS' || type === 'FF';
  const toEnd = type === 'FF' || type === 'SF';
  const bar = { position: 'absolute' as const, height: 5, borderRadius: 2, backgroundColor: t.c.ink };
  const a = { start: 2, width: 18, top: 5 };
  const b = { start: 14, width: 18, top: 16 };
  return (
    <View aria-hidden style={{ width: 34, height: 26 }}>
      <View style={[bar, a]} />
      <View style={[bar, b, { backgroundColor: t.c.selectionFill }]} />
      <View
        style={{
          position: 'absolute',
          start: fromEnd ? a.start + a.width - 1 : a.start,
          top: 9,
          width: 2,
          height: 8,
          backgroundColor: t.c.inkMuted,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: 15,
          start: toEnd ? b.start + b.width - 2 : b.start - 1,
          width: 4,
          height: 4,
          borderRadius: 2,
          backgroundColor: t.c.inkMuted,
        }}
      />
    </View>
  );
}

