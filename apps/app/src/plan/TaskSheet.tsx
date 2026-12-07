/**
 * One task, everything about it, beside the plan: progress, dates and the rule that holds them,
 * who does it and how busy they are then, what it waits for and what follows, notes, comments and
 * what changed. The same panel opens from the plan and from Tasks.
 */
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { formatPercent, interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import {
  Avatar,
  Button,
  ConfirmDialog,
  Divider,
  IconButton,
  Press,
  Segmented,
  Sheet,
  Status,
  Tag,
  Text,
  TextField,
  useToast,
} from '../ui';
import { CheckIcon, MagnifyingGlassIcon, PencilSimpleIcon, PlusIcon, TrashIcon, XIcon } from '../ui/icons';
import { CommitmentSection } from '../commitments/CommitmentSection';
import { AcceptanceBlock } from '../living/AcceptanceBlock';
import { useManages } from '../living/data';
import { usePlanActions, type Saved } from './actions';
import { calendarOf, usePlan, type PlanLink, type PlanSnapshot, type PlanTask } from './data';
import { dateTime, day, durationToFinish, linkCode, linkLabel, names, parseDay, parseDuration, parseLag, parsePercent } from './format';

interface TaskSheetControls {
  open: (taskId: string) => void;
  close: () => void;
  openId: string | null;
}

const Ctx = createContext<TaskSheetControls | null>(null);

export function TaskSheetProvider({ children }: { children: ReactNode }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const controls = useMemo<TaskSheetControls>(() => ({ open: setOpenId, close: () => setOpenId(null), openId }), [openId]);
  return (
    <Ctx.Provider value={controls}>
      {children}
      {openId ? <TaskSheet taskId={openId} onClose={() => setOpenId(null)} /> : null}
    </Ctx.Provider>
  );
}

export function useTaskSheet(): TaskSheetControls {
  const controls = useContext(Ctx);
  if (!controls) throw new Error('useTaskSheet needs TaskSheetProvider');
  return controls;
}

export const PROGRESS_TONE = { not_started: 'grey', on_track: 'green', behind: 'amber', late: 'red', done: 'ink' } as const;

/** Whether this person may tick the task done or set its percent (the database checks the same). */
export function canUpdateProgress(snapshot: PlanSnapshot, task: PlanTask): boolean {
  if (task.summary) return false;
  return snapshot.canEdit || (snapshot.myPersonId !== null && task.assignees.some((a) => a.personId === snapshot.myPersonId));
}

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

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
function SaveField<T>({
  label,
  value,
  version,
  parse,
  onSave,
  help,
  editable = true,
  multiline,
  placeholder,
}: {
  label: string;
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
      numberOfLines={multiline ? 4 : undefined}
      textAlignVertical={multiline ? 'top' : undefined}
    />
  );
}

function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <View style={{ gap: space[3] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: 32 }}>
        <Text variant="headline" level={3} style={{ flex: 1 }}>
          {title}
        </Text>
        {action}
      </View>
      {children}
    </View>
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
      description={[interpolate(t.m.task.wbs, { wbs: task.wbs }), kind].filter(Boolean).join(' · ')}
    >
      <Overview snapshot={snapshot} task={task} />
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
      <WhenSection snapshot={snapshot} task={task} />
      <Divider />
      <PeopleSection snapshot={snapshot} task={task} />
      <Divider />
      <LinksSection snapshot={snapshot} task={task} />
      <Divider />
      <Section title={t.m.task.notes}>
        <SaveField
          label={t.m.task.notes}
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
      <CommentsSection task={task} myPersonId={snapshot.myPersonId} />
      <Divider />
      <HistorySection task={task} />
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
              void actions.deleteTask(task);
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
  return (
    <View style={{ gap: space[2] }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2], alignItems: 'center' }}>
        <Status tone={PROGRESS_TONE[task.progress]} label={t.m.plan.progress[task.progress]} />
        {task.critical && !task.summary ? <Tag label={t.m.task.critical} /> : null}
        {task.deadlineMissed && task.deadline ? <Tag label={interpolate(t.m.plan.deadlineMissed, { date: day(t.locale, task.deadline) })} /> : null}
      </View>
      {task.status !== 'done' && !task.summary ? (
        <Text variant="footnote" tone={task.ready ? 'muted' : undefined}>
          {task.ready ? t.m.task.ready : interpolate(t.m.task.waitingFor, { names: names(t.locale, waiting) })}
        </Text>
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

function ProgressSection({ snapshot, task }: { snapshot: PlanSnapshot; task: PlanTask }) {
  const t = useTheme();
  const actions = usePlanActions();
  const can = canUpdateProgress(snapshot, task);
  return (
    <Section title={t.m.task.status}>
      {can ? (
        <>
          <Segmented
            label={t.m.task.status}
            value={task.status}
            segments={(['not_started', 'in_progress', 'done'] as const).map((s) => ({ value: s, label: t.m.task.statuses[s] }))}
            onChange={(status) => void actions.setProgress(task, { status })}
          />
          {task.milestone ? null : (
            <SaveField
              label={t.m.task.percent}
              value={String(task.percentComplete)}
              version={task.version}
              parse={(text) => {
                const n = parsePercent(text);
                return n === null ? { ok: false, error: t.m.plan.errors.badPercent } : { ok: true, value: n };
              }}
              onSave={(percent, version) => actions.setProgress({ ...task, version }, { percent })}
            />
          )}
        </>
      ) : (
        <View style={{ gap: space[2] }}>
          <Fact label={t.m.task.status} value={task.summary ? formatPercent(t.locale, task.percentComplete / 100) : t.m.task.statuses[task.status]} />
          {task.summary ? null : (
            <Text variant="footnote" tone="muted">
              {t.m.task.progressReadOnly}
            </Text>
          )}
        </View>
      )}
      <ProgressBar percent={task.percentComplete} />
    </Section>
  );
}

function ProgressBar({ percent }: { percent: number }) {
  const t = useTheme();
  return (
    <View aria-hidden style={{ height: 6, borderRadius: radius.pill, backgroundColor: t.c.fill, overflow: 'hidden' }}>
      <View style={{ width: `${Math.max(0, Math.min(100, percent))}%`, height: '100%', backgroundColor: percent >= 100 ? t.c.green : t.c.accentFill }} />
    </View>
  );
}

const CONSTRAINTS = ['ASAP', 'ALAP', 'SNET', 'SNLT', 'FNET', 'FNLT', 'MSO', 'MFO'] as const;

function WhenSection({ snapshot, task }: { snapshot: PlanSnapshot; task: PlanTask }) {
  const t = useTheme();
  const actions = usePlanActions();
  const editable = snapshot.canEdit && !task.summary;
  const calendar = useMemo(() => calendarOf(snapshot), [snapshot]);
  const dateParse = (text: string): Parsed<string> => {
    const iso = parseDay(text);
    return iso ? { ok: true, value: iso } : { ok: false, error: t.m.plan.errors.badDate };
  };
  const needsDate = task.constraint.type !== 'ASAP' && task.constraint.type !== 'ALAP';
  const variance = task.variance;

  return (
    <Section title={t.m.task.when}>
      <View style={{ flexDirection: 'row', gap: space[3] }}>
        <View style={{ flex: 1 }}>
          <SaveField
            label={t.m.task.start}
            value={day(t.locale, task.start)}
            version={task.version}
            editable={editable}
            parse={dateParse}
            onSave={(start, version) => actions.updateTask({ ...task, version }, { start })}
          />
        </View>
        <View style={{ flex: 1 }}>
          <SaveField
            label={t.m.task.finish}
            value={day(t.locale, task.finish)}
            version={task.version}
            editable={editable && !task.milestone}
            parse={(text) => {
              const iso = parseDay(text);
              const length = iso ? durationToFinish(calendar, task.start, iso) : null;
              return length === null ? { ok: false, error: t.m.plan.errors.badDate } : { ok: true, value: length };
            }}
            onSave={(duration, version) => actions.updateTask({ ...task, version }, { duration })}
          />
        </View>
      </View>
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
      {editable ? (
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
                <SaveField
                  label={t.m.task.ruleDate}
                  value={task.constraint.date ? day(t.locale, task.constraint.date) : ''}
                  version={task.version}
                  parse={dateParse}
                  onSave={(date, version) => actions.updateTask({ ...task, version }, { constraint: { type: task.constraint.type, date } })}
                />
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}
      <View style={{ gap: space[2] }}>
        <SaveField
          label={t.m.task.deadline}
          value={task.deadline ? day(t.locale, task.deadline) : ''}
          version={task.version}
          editable={snapshot.canEdit}
          placeholder={t.m.task.noDeadline}
          help={snapshot.canEdit ? t.m.task.deadlineHint : undefined}
          parse={(text) => {
            if (!text.trim()) return { ok: true, value: null };
            const iso = parseDay(text);
            return iso ? { ok: true, value: iso } : { ok: false, error: t.m.plan.errors.badDate };
          }}
          onSave={(deadline, version) => actions.updateTask({ ...task, version }, { deadline })}
        />
        {snapshot.canEdit && task.deadline ? (
          <View style={{ alignItems: 'flex-start' }}>
            <Button label={t.m.task.removeDeadline} variant="quiet" size="small" onPress={() => void actions.updateTask(task, { deadline: null })} />
          </View>
        ) : null}
      </View>
      <View style={{ gap: space[1] }}>
        {task.summary ? null : (
          <Fact
            label={t.m.task.slackLine}
            value={task.totalSlack <= 0 ? t.m.plan.noSlack : pluralise(t.locale, t.m.plan.slack, task.totalSlack)}
            tone={task.totalSlack < 0 ? 'danger' : undefined}
          />
        )}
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
      </View>
    </Section>
  );
}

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
        minHeight: 32,
        justifyContent: 'center',
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: selected ? t.c.button : t.c.line,
        backgroundColor: selected ? t.c.button : hovered ? t.c.fill : 'transparent',
      })}
    >
      <Text variant="footnote" weight={selected ? '600' : '500'} style={{ color: selected ? t.c.onButton : t.c.ink }}>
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
  return (
    <Section
      title={t.m.task.people}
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
      <Section title={t.m.task.waitsFor}>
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
      <Section title={t.m.task.thenComes}>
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
              minHeight: 36,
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
      <View style={[bar, b, { backgroundColor: t.c.accentFill }]} />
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

function CommentsSection({ task, myPersonId }: { task: PlanTask; myPersonId: string | null }) {
  const t = useTheme();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const toast = useToast();
  const { me, project } = useSession();
  const comments = useQuery(trpc.tasks.comments.queryOptions({ taskId: task.id }));
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(null);
  const refetch = () => void comments.refetch();

  const send = async () => {
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    try {
      await client.tasks.addComment.mutate({ taskId: task.id, body });
      setDraft('');
      refetch();
      // A comment is evidence of progress: Deputy drafts an update from it for the owner to confirm.
      if (project && task.assignees.some((a) => a.personId === myPersonId)) {
        void client.commitments.prepareDrafts
          .mutate({ projectId: project.id })
          .then(() => qc.invalidateQueries(trpc.commitments.drafts.pathFilter()))
          .catch(() => undefined);
      }
    } catch {
      toast.error(t.m.plan.errors.generic);
    } finally {
      setSending(false);
    }
  };

  return (
    <Section title={t.m.task.comments}>
      {comments.data && comments.data.length === 0 ? (
        <Text variant="footnote" tone="muted">
          {t.m.task.noComments}
        </Text>
      ) : null}
      {(comments.data ?? []).map((c) => (
        <View key={c.id} style={{ flexDirection: 'row', gap: space[3] }}>
          <Avatar name={c.authorName ?? t.m.task.someone} size={28} />
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
              <Text variant="footnote" weight="600" autoDirection>
                {c.authorName ?? t.m.task.someone}
              </Text>
              <Text variant="caption" tone="muted">
                {dateTime(t.locale, c.createdAt)}
                {c.editedAt ? ` · ${t.m.task.edited}` : ''}
              </Text>
              <View style={{ flex: 1 }} />
              {c.mine && editing?.id !== c.id ? (
                <>
                  <IconButton icon={PencilSimpleIcon} label={t.m.task.editComment} onPress={() => setEditing({ id: c.id, body: c.body })} />
                  <IconButton
                    icon={TrashIcon}
                    label={t.m.task.deleteComment}
                    onPress={async () => {
                      try {
                        await client.tasks.deleteComment.mutate({ commentId: c.id });
                        toast.success(t.m.task.commentDeleted);
                        refetch();
                      } catch {
                        toast.error(t.m.plan.errors.generic);
                      }
                    }}
                  />
                </>
              ) : null}
            </View>
            {editing?.id === c.id ? (
              <View style={{ gap: space[2] }}>
                <TextField label={t.m.task.editComment} labelHidden value={editing.body} onChangeText={(body) => setEditing({ id: c.id, body })} multiline autoFocus />
                <View style={{ flexDirection: 'row', gap: space[2] }}>
                  <Button
                    label={t.m.task.save}
                    size="small"
                    onPress={async () => {
                      if (!editing.body.trim()) return;
                      try {
                        await client.tasks.editComment.mutate({ commentId: c.id, body: editing.body });
                        setEditing(null);
                        refetch();
                      } catch {
                        toast.error(t.m.plan.errors.generic);
                      }
                    }}
                  />
                  <Button label={t.m.common.cancel} size="small" variant="secondary" onPress={() => setEditing(null)} />
                </View>
              </View>
            ) : (
              <Text variant="body" autoDirection selectable>
                {c.body}
              </Text>
            )}
          </View>
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-end' }}>
        <Avatar name={me.user.name} size={28} />
        <View style={{ flex: 1 }}>
          <TextField
            label={t.m.task.commentPlaceholder}
            labelHidden
            placeholder={t.m.task.commentPlaceholder}
            value={draft}
            onChangeText={setDraft}
            multiline
          />
        </View>
        <Button label={t.m.task.send} size="small" loading={sending} disabled={!draft.trim()} onPress={() => void send()} />
      </View>
    </Section>
  );
}

function HistorySection({ task }: { task: PlanTask }) {
  const t = useTheme();
  const trpc = useTRPC();
  const history = useQuery(trpc.tasks.history.queryOptions({ taskId: task.id }));
  const entries = (history.data ?? []).filter((h) => h.changes.length > 0).slice(0, 30);
  return (
    <Section title={t.m.task.history}>
      {history.data && entries.length === 0 ? (
        <Text variant="footnote" tone="muted">
          {t.m.task.noHistory}
        </Text>
      ) : null}
      {entries.map((h, i) => (
        <View key={`${String(h.at)}-${i}`} style={{ flexDirection: 'row', gap: space[3], alignItems: 'baseline' }}>
          <Text variant="caption" tone="muted" tabular style={{ width: 96 }}>
            {dateTime(t.locale, h.at)}
          </Text>
          <Text variant="footnote" style={{ flex: 1 }}>
            <Text variant="footnote" weight="600">
              {h.actorName ?? t.m.task.someone}
            </Text>{' '}
            {names(t.locale, h.changes.map((c) => t.m.task.changes[c]))}
          </Text>
        </View>
      ))}
    </Section>
  );
}
