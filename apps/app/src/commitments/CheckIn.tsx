/**
 * A confidence check-in (docs/commitments.md section 2): one tap of a level saves it. A percent
 * stepper starts at the current value, so nothing has to be typed; a progress draft Deputy made
 * from the owner's comments is shown above the levels and saved with the tap that confirms it.
 * Under their own choices, an owner sees what they said last and when, with one tap to say the
 * same again. Once a commitment is past its due date, "how sure are you it lands on time" means
 * nothing, so the levels give way to "When will it land?": a date and an optional note (UX-14).
 *
 * The percent is saved only with a level (UX-05). So it comes first, set then tapped; once it
 * changes, the line under the levels says "Tap how sure you are to save 40%" and the current level
 * is marked "Tap to save"; and leaving with it unsaved warns, offering to save it with the last answer.
 */
import { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { CONFIDENCE_LEVELS, type Confidence } from '@almodeer/domain';
import { dueDayText, formatPercent, interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DeputyStone, IconButton, NumberInput, Press, Spinner, Tag, Text, TextField, useToast } from '../ui';
import { MinusIcon, PlusIcon } from '../ui/icons';
import { day, parseDay } from '../plan/format';
import { HandWrittenNote } from '../plans/Bits';
import { lowersConfidence, type Draft } from './data';
import { DetailLine, type DetailPart } from './DetailLine';

/** Whose check-in on which commitment. */
export interface CheckInTarget {
  taskId: string;
  name: string;
  due: string | null;
  /** The contract's second date while neither is settled: the question names both. */
  otherDue: string | null;
  percentComplete: number;
  milestone: boolean;
  personId: string;
  personName: string;
  confidence: Confidence | null;
  /** The owner is the person checking in; otherwise a manager records it for them. */
  self: boolean;
  /** The date of this owner's latest check-in. */
  checkedOn?: string | null;
  /** Its dates as its row reads them (`commitmentDates`); its due date alone when they are not given. */
  dates?: DetailPart[];
  /** Past its due date and not done: the owner is asked when it will land instead. */
  overdue?: boolean;
  /**
   * Held up by earlier work with its date gone: what it waits for, said in place of the question. Neither
   * "how sure are you" nor "when will it land" can be answered by its owner, so nothing is asked.
   */
  waitsFor?: string | null;
  /** When the owner last said it will land. */
  expectedOn?: string | null;
  /** The project's today: the earliest date it can still land. */
  today?: string;
  /** What the owner said would help while their confidence is low, shown back to them. */
  note?: string | null;
}

/** Fetches again everything a check-in changes: commitments, the plan's progress, prompts and briefs. */
export function useRefreshCommitments() {
  const trpc = useTRPC();
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries(trpc.commitments.pathFilter()),
      qc.invalidateQueries(trpc.plan.pathFilter()),
      qc.invalidateQueries(trpc.tasks.pathFilter()),
      qc.invalidateQueries(trpc.people.pathFilter()),
      qc.invalidateQueries(trpc.briefs.pathFilter()),
    ]);
}

function useToneColour() {
  const t = useTheme();
  return (level: Confidence) => ({ sure: t.c.green, likely: t.c.ink, at_risk: t.c.amber, will_miss: t.c.red })[level];
}

const LOW: readonly Confidence[] = ['at_risk', 'will_miss'];

/**
 * The four levels as a row of choices; the chosen one is filled. On a phone they share one
 * full-width row of large buttons. While a changed percent waits for a tap, the chosen level is
 * marked "Tap to save" (`pendingPercent`); a level picked but not yet saved shows as chosen (`picked`).
 */
export function ConfidenceChips({
  value,
  label,
  onPick,
  disabled,
  picked,
  pendingPercent,
}: {
  value: Confidence | null;
  label: string;
  onPick: (level: Confidence) => void;
  disabled?: boolean;
  picked?: Confidence | null;
  pendingPercent?: number | null;
}) {
  const t = useTheme();
  const colour = useToneColour();
  const phone = t.layout === 'phone';
  const shown = picked ?? value;
  const percent = pendingPercent != null ? formatPercent(t.locale, pendingPercent / 100) : '';
  return (
    <View role="radiogroup" aria-label={label} style={{ flexDirection: 'row', flexWrap: phone ? 'nowrap' : 'wrap', gap: space[1], alignSelf: phone ? 'stretch' : 'auto' }}>
      {CONFIDENCE_LEVELS.map((level) => {
        const selected = shown === level;
        const pending = selected && pendingPercent != null;
        return (
          <Press
            key={level}
            role="radio"
            aria-checked={selected}
            aria-label={pending ? interpolate(t.m.commitments.pendingLevel, { level: t.m.confidence[level], percent }) : undefined}
            disabled={disabled}
            onPress={() => onPick(level)}
            style={({ hovered }) => ({
              flexDirection: phone ? 'column' : 'row',
              flex: phone ? 1 : undefined,
              alignItems: 'center',
              justifyContent: 'center',
              gap: phone ? 4 : 6,
              paddingHorizontal: phone ? 2 : space[3],
              paddingVertical: phone ? space[2] : 0,
              minHeight: phone ? 56 : 34,
              borderRadius: phone ? radius.m : radius.pill,
              borderWidth: 1,
              borderColor: selected ? t.c.button : t.c.line,
              backgroundColor: selected ? t.c.button : hovered ? t.c.fill : 'transparent',
              opacity: disabled ? 0.6 : 1,
            })}
          >
            <View
              aria-hidden
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: selected && level === 'likely' ? t.c.onButton : colour(level),
                borderWidth: level === 'at_risk' ? 1 : 0,
                borderColor: t.c.amberEdge,
              }}
            />
            {/* Two lines at most where four share a narrow card, so a level is never cut short. */}
            <Text variant="footnote" weight={selected ? '600' : '500'} numberOfLines={2} style={{ color: selected ? t.c.onButton : t.c.ink, textAlign: 'center' }}>
              {t.m.confidence[level]}
            </Text>
            {pending ? (
              <Text variant="caption" weight="600" numberOfLines={1} style={{ color: t.c.onButton, textAlign: 'center' }}>
                {phone ? t.m.commitments.tapToSaveMark : `· ${t.m.commitments.tapToSaveMark}`}
              </Text>
            ) : null}
          </Press>
        );
      })}
    </View>
  );
}

/** Quick values, so 50% is one tap rather than five. */
const QUICK = [25, 50, 75, 100] as const;

/** Done so far, in steps of ten from the current value, or one of the quick values. */
export function PercentStepper({ value, onChange, label }: { value: number; onChange: (value: number) => void; label?: string }) {
  const t = useTheme();
  const lower = Math.max(0, Math.ceil(value / 10) * 10 - 10);
  const raise = Math.min(100, Math.floor(value / 10) * 10 + 10);
  const name = label ?? t.m.commitments.doneSoFar;
  return (
    <View role="group" aria-label={name} style={{ flexDirection: 'row', alignItems: 'center', gap: space[1], flexWrap: 'wrap' }}>
      <Text variant="caption" tone="muted">
        {name}
      </Text>
      <IconButton
        icon={MinusIcon}
        label={interpolate(t.m.commitments.lower, { percent: formatPercent(t.locale, lower / 100) })}
        disabled={value <= 0}
        onPress={() => onChange(lower)}
      />
      {/* Typed on the number keyboard too, for a value the steps and quick values do not reach (UX-54). */}
      <NumberInput label={name} value={value} onCommit={onChange} min={0} max={100} width={56} />
      <Text variant="footnote" weight="600" aria-hidden>
        %
      </Text>
      <IconButton
        icon={PlusIcon}
        label={interpolate(t.m.commitments.raise, { percent: formatPercent(t.locale, raise / 100) })}
        disabled={value >= 100}
        onPress={() => onChange(raise)}
      />
      <View style={{ flexDirection: 'row', gap: space[1] }}>
        {QUICK.map((q) => {
          const on = value === q;
          const text = formatPercent(t.locale, q / 100);
          return (
            <Press
              key={q}
              role="button"
              aria-label={interpolate(t.m.commitments.setPercent, { percent: text })}
              aria-pressed={on}
              onPress={() => onChange(q)}
              style={({ hovered }) => ({
                minWidth: t.touch ? 48 : 40,
                minHeight: t.touch ? 44 : 32,
                paddingHorizontal: space[2],
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: on ? t.c.controlLine : t.c.line,
                backgroundColor: on ? t.c.fill : hovered ? t.c.surface : 'transparent',
              })}
            >
              <Text variant="caption" weight={on ? '600' : '500'} tabular>
                {text}
              </Text>
            </Press>
          );
        })}
      </View>
    </View>
  );
}

/**
 * One commitment's check-in. With a draft ready, the tap that says how sure the owner is also
 * confirms the draft (or the owner's change to it).
 */
export function CheckIn({
  target,
  draft,
  managerName,
  showName = true,
  onOpen,
  focus,
  percentControl = true,
  askWhatHelps = false,
  projectId,
}: {
  target: CheckInTarget;
  /**
   * The commitment's project, from a line of All my projects, whose check-in sheet opens over the page
   * without changing the project open (docs/one-today.md section 4.3); the project open otherwise.
   */
  projectId?: string;
  draft?: Draft;
  /** Who will see a lowered confidence; null when the person checking in is the project manager. */
  managerName: string | null;
  showName?: boolean;
  onOpen?: () => void;
  /** Others wait on this, or it is on the critical path. */
  focus?: boolean;
  /**
   * Off in the task panel, whose one percent control sits beside the task's status (UX-26): the
   * check-in there records how sure the owner is, and the percent is the task's.
   */
  percentControl?: boolean;
  /**
   * For a client or vendor representative, who cannot comment on the task: picking At risk or Will
   * miss offers one optional line, "What would help?", saved with the check-in for the manager (UX-57).
   */
  askWhatHelps?: boolean;
}) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshCommitments();
  const session = useSession();
  const project = projectId ? { id: projectId } : session.project;
  const ready = draft?.state === 'ready' ? draft : null;
  const [percent, setPercent] = useState(ready?.percent ?? target.percentComplete);
  // The percent just saved, until the plan's own value catches up, so it is not called unsaved meanwhile.
  const [savedPercent, setSavedPercent] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(ready?.note ?? '');
  const [busy, setBusy] = useState(false);
  // A low level a representative picked, waiting for their optional line and Save.
  const [picked, setPicked] = useState<Confidence | null>(null);
  const [help, setHelp] = useState('');
  const phone = t.layout === 'phone';

  // When the plan or the draft changes, start again from what they now say.
  useEffect(() => {
    if (!editing) {
      setPercent(ready?.percent ?? target.percentComplete);
      setNote(ready?.note ?? '');
    }
  }, [target.percentComplete, ready?.id, ready?.percent, ready?.note, editing]);
  useEffect(() => setSavedPercent(null), [target.percentComplete]);

  const showPercent = percentControl && !target.milestone && !(ready && !editing);
  // A percent changed here and not yet saved with a level.
  const dirty = showPercent && !ready && !target.overdue && !target.waitsFor && percent !== (savedPercent ?? target.percentComplete);

  /** The progress a check-in records: Deputy's draft as the owner left it, or the percent set here. */
  const progress = () => ({
    percent:
      target.milestone || !percentControl
        ? null
        : ready
          ? ready.percent === null && !editing
            ? null
            : percent
          : percent !== target.percentComplete
            ? percent
            : null,
    note: ready ? (editing ? note.trim() || ready.note : ready.note) : null,
    draftId: ready?.id ?? null,
  });

  const save = async (level: Confidence, whatHelps?: string) => {
    if (!project) return;
    setBusy(true);
    try {
      const p = progress();
      await client.commitments.checkIn.mutate({
        projectId: project.id,
        taskId: target.taskId,
        personId: target.personId,
        confidence: level,
        ...p,
        note: whatHelps?.trim() || p.note,
      });
      setEditing(false);
      setPicked(null);
      setHelp('');
      if (p.percent !== null) setSavedPercent(p.percent);
      if (!target.self) {
        toast.success(interpolate(t.m.commitments.savedFor, { name: target.personName, level: t.m.confidence[level] }));
      } else if (lowersConfidence(target.confidence, level)) {
        toast.success(managerName ? interpolate(t.m.commitments.thanks, { name: managerName }) : t.m.commitments.thanksManager);
      } else {
        toast.success(interpolate(t.m.commitments.saved, { level: t.m.confidence[level] }));
      }
      await refresh();
    } catch {
      toast.error(t.m.plan.errors.generic);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const pick = (level: Confidence) => {
    if (askWhatHelps && LOW.includes(level)) setPicked(level);
    else void save(level);
  };

  // Leaving with a percent changed and not saved: the browser asks before the page closes, and
  // moving to another screen says it was not saved, offering to save it with the last answer.
  const leaving = useRef<{ percent: number; level: Confidence | null } | null>(null);
  leaving.current = dirty ? { percent, level: target.confidence } : null;
  const context = useRef({ t, toast, client, refresh, project, target });
  context.current = { t, toast, client, refresh, project, target };
  useEffect(() => {
    if (!dirty || Platform.OS !== 'web' || typeof window === 'undefined') return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  useEffect(
    () => () => {
      const unsaved = leaving.current;
      if (!unsaved) return;
      const { t: theme, toast: say, client: api, refresh: again, project: where, target: what } = context.current;
      const words = { percent: formatPercent(theme.locale, unsaved.percent / 100), name: what.name };
      const level = unsaved.level;
      if (!level || !where) {
        say.error(interpolate(theme.m.commitments.notSavedHow, words));
        return;
      }
      say.error(interpolate(theme.m.commitments.notSaved, words), {
        label: interpolate(theme.m.commitments.saveAs, { level: theme.m.confidence[level] }),
        run: () =>
          void api.commitments.checkIn
            .mutate({ projectId: where.id, taskId: what.taskId, personId: what.personId, confidence: level, percent: unsaved.percent, note: null, draftId: null })
            .then(() => say.success(interpolate(theme.m.commitments.saved, { level: theme.m.confidence[level] })))
            .catch(() => say.error(theme.m.plan.errors.generic))
            .finally(() => void again()),
      });
    },
    [],
  );

  const setAside = async () => {
    if (!ready) return;
    try {
      await client.commitments.setAsideDraft.mutate({ draftId: ready.id, version: ready.version });
      toast.success(t.m.commitments.setAsideDone);
    } catch {
      toast.error(t.m.plan.errors.generic);
    }
    await refresh();
  };

  const question = target.due
    ? interpolate(target.self ? t.m.commitments.howSure : t.m.commitments.howSureFor, { name: target.personName, date: dueDayText(t.locale, target.due, target.otherDue, 'short') })
    : interpolate(t.m.commitments.levelFor, { level: target.name, name: target.personName });
  const caption = ready
    ? t.m.commitments.tapToSaveDraft
    : dirty
      ? interpolate(t.m.commitments.tapToSavePercent, { percent: formatPercent(t.locale, percent / 100) })
      : target.self
        ? t.m.commitments.tapToSave
        : interpolate(t.m.commitments.tapToRecord, { name: target.personName });
  const small = phone ? 'regular' : 'small';

  return (
    <View style={{ gap: space[2] }}>
      {showName ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
          <Press
            role="button"
            onPress={onOpen}
            disabled={!onOpen}
            ring="inner"
            style={({ hovered }) => ({ flexShrink: 1, borderRadius: radius.xs, backgroundColor: hovered && onOpen ? t.c.glassHover : 'transparent' })}
          >
            <Text variant="body" weight="600" autoDirection numberOfLines={2}>
              {target.name}
            </Text>
          </Press>
          {focus ? <Tag label={t.m.commitments.othersWait} /> : null}
        </View>
      ) : null}
      {showName && target.due ? (
        <DetailLine
          parts={[
            ...(target.dates ?? [{ text: interpolate(t.m.commitments.due, { date: dueDayText(t.locale, target.due, target.otherDue, 'short') }), late: !!target.overdue }]),
            target.self ? null : interpolate(t.m.commitments.recordFor, { name: target.personName }),
          ]}
        />
      ) : null}
      {/* Speaking for someone else is never in doubt, wherever the check-in sits (UX-26). */}
      {!showName && !target.self ? (
        <Text variant="footnote" weight="600" autoDirection>
          {interpolate(t.m.commitments.recordFor, { name: target.personName })}
        </Text>
      ) : null}
      {draft?.state === 'working' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <Spinner />
          <Text variant="footnote" tone="deputy">
            {t.m.commitments.draftWorking}
          </Text>
        </View>
      ) : null}
      {ready ? (
        <View
          style={{
            gap: space[2],
            padding: space[3],
            borderRadius: radius.m,
            backgroundColor: t.c.surface,
            borderStartWidth: 3,
            borderStartColor: t.c.deputy,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            <DeputyStone size={14} />
            <Text variant="footnote" weight="600" tone="deputy" style={{ flex: 1 }}>
              {t.m.commitments.draftTitle}
            </Text>
          </View>
          {editing ? (
            <TextField label={t.m.commitments.noteLabel} value={note} onChangeText={setNote} multiline maxLength={500} />
          ) : (
            <Text variant="body" autoDirection>
              {ready.note}
            </Text>
          )}
          <Text variant="caption" tone="muted">
            {[
              ready.percent !== null ? interpolate(t.m.commitments.percentDone, { percent: formatPercent(t.locale, ready.percent / 100) }) : t.m.commitments.draftNoPercent,
              pluralise(t.locale, t.m.commitments.draftCited, ready.cited),
            ].join(' · ')}
          </Text>
          {ready.handWritten ? <HandWrittenNote /> : null}
          <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap' }}>
            {editing ? (
              <Button
                label={t.m.common.cancel}
                variant="secondary"
                size="small"
                onPress={() => {
                  setEditing(false);
                  setNote(ready.note ?? '');
                  setPercent(ready.percent ?? target.percentComplete);
                }}
              />
            ) : (
              <Button label={t.m.commitments.change} variant="secondary" size="small" onPress={() => setEditing(true)} />
            )}
            <Button label={t.m.commitments.setAside} variant="quiet" size="small" onPress={() => void setAside()} />
          </View>
        </View>
      ) : null}
      {target.waitsFor ? (
        <Text variant="footnote" tone="muted" autoDirection>
          {target.waitsFor}
        </Text>
      ) : target.overdue && target.due ? (
        <WhenWillItLand
          target={target}
          managerName={managerName}
          percent={percent}
          onPercent={setPercent}
          drafted={!!ready}
          showPercent={showPercent}
          progress={progress}
          onSaved={() => setEditing(false)}
          projectId={project?.id ?? null}
        />
      ) : (
        <>
          {phone && showPercent ? (
            <Text variant="caption" tone="muted">
              {t.m.commitments.setThenTap}
            </Text>
          ) : null}
          <View style={{ flexDirection: phone ? 'column' : 'row', alignItems: phone ? 'stretch' : 'center', gap: phone ? space[2] : space[3], flexWrap: phone ? 'nowrap' : 'wrap' }}>
            {showPercent ? <PercentStepper value={percent} onChange={setPercent} /> : null}
            {/* On a wide row, a hairline keeps the percent's pills apart from the four levels. */}
            {showPercent && !phone ? <View aria-hidden style={{ width: 1, height: 24, backgroundColor: t.c.line }} /> : null}
            <ConfidenceChips value={target.confidence} label={question} onPick={pick} disabled={busy} picked={picked} pendingPercent={dirty ? percent : null} />
          </View>
          {picked ? (
            <View style={{ gap: space[2] }}>
              <TextField
                label={t.m.commitments.whatHelps}
                value={help}
                onChangeText={setHelp}
                maxLength={200}
                autoFocus
                help={managerName ? interpolate(t.m.commitments.whatHelpsFor, { name: managerName }) : t.m.commitments.whatHelpsForManager}
                onSubmitEditing={() => void save(picked, help)}
              />
              <View style={{ flexDirection: 'row', gap: space[2], flexWrap: 'wrap' }}>
                <Button
                  label={interpolate(t.m.commitments.saveAs, { level: t.m.confidence[picked] })}
                  variant="primary"
                  size={small}
                  disabled={busy}
                  onPress={() => void save(picked, help)}
                />
                <Button
                  label={t.m.common.cancel}
                  variant="quiet"
                  size={small}
                  onPress={() => {
                    setPicked(null);
                    setHelp('');
                  }}
                />
              </View>
            </View>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
              {/* A percent waiting for its tap is said in ink, not the usual muted caption, so it is not missed. */}
              <Text variant="caption" tone={dirty ? undefined : 'muted'} weight={dirty ? '600' : undefined} style={{ flexShrink: 1 }}>
                {[
                  target.self && target.confidence && target.checkedOn
                    ? interpolate(t.m.commitments.youSaid, { level: t.m.confidence[target.confidence], date: day(t.locale, target.checkedOn, 'short') })
                    : null,
                  caption,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
              {/* The same answer again in one tap, dated today, with any percent set above (UX-15). */}
              {target.self && target.confidence && target.checkedOn && !ready ? (
                <Button
                  label={t.m.commitments.still[target.confidence]}
                  variant="secondary"
                  size={small}
                  disabled={busy}
                  onPress={() => pick(target.confidence!)}
                />
              ) : null}
            </View>
          )}
          {target.self && target.note && !picked ? (
            <Text variant="caption" tone="muted" autoDirection>
              {interpolate(t.m.commitments.yourNote, { note: target.note })}
            </Text>
          ) : null}
        </>
      )}
    </View>
  );
}

/**
 * For a commitment past its due date: the day its owner now expects it to land, with a note if it
 * helps and how much is done. Saved as a check-in; the plan keeps its dates until the project
 * manager chooses to use this one.
 */
function WhenWillItLand({
  target,
  managerName,
  percent,
  onPercent,
  drafted,
  showPercent,
  progress,
  onSaved,
  projectId,
}: {
  target: CheckInTarget;
  /** The commitment's project, as the check-in above it has it. */
  projectId: string | null;
  managerName: string | null;
  percent: number;
  onPercent: (value: number) => void;
  /** Deputy drafted the progress: its note and percent go with the date, as with a confidence. */
  drafted: boolean;
  /** Off for a milestone, in the task panel, and while Deputy's draft supplies the percent unchanged. */
  showPercent: boolean;
  progress: () => { percent: number | null; note: string | null; draftId: string | null };
  onSaved: () => void;
}) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshCommitments();
  const [text, setText] = useState(target.expectedOn ? day(t.locale, target.expectedOn) : '');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const question = target.self ? t.m.commitments.whenLand : interpolate(t.m.commitments.whenLandFor, { name: target.personName });

  const save = async () => {
    if (!projectId) return;
    const iso = parseDay(text);
    if (!iso) return setError(t.m.plan.errors.badDate);
    if (target.today && iso < target.today) return setError(t.m.commitments.expectedPast);
    setError(null);
    setBusy(true);
    try {
      const p = progress();
      await client.commitments.expectLanding.mutate({
        projectId,
        taskId: target.taskId,
        personId: target.personId,
        expectedOn: iso,
        percent: p.percent,
        note: drafted ? p.note : note.trim() || null,
        draftId: p.draftId,
      });
      onSaved();
      const date = day(t.locale, iso, 'short');
      toast.success(managerName ? interpolate(t.m.commitments.expectedSaved, { date, name: managerName }) : interpolate(t.m.commitments.expectedSavedManager, { date }));
      setNote('');
      await refresh();
    } catch {
      toast.error(t.m.plan.errors.generic);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <View role="group" aria-label={question} style={{ gap: space[2] }}>
      <Text variant="footnote" weight="600">
        {question}
      </Text>
      <Text variant="caption" tone="muted">
        {[
          interpolate(t.m.commitments.whenLandHelp, { date: dueDayText(t.locale, target.due!, target.otherDue, 'short') }),
          // What was said last: the date given, or else the confidence from before the due date. It follows a
          // full sentence here, so it ends with a full stop too.
          target.expectedOn
            ? `${interpolate(t.m.commitments.expected, { date: day(t.locale, target.expectedOn, 'short') })}.`
            : target.self && target.confidence && target.checkedOn
              ? `${interpolate(t.m.commitments.youSaid, { level: t.m.confidence[target.confidence], date: day(t.locale, target.checkedOn, 'short') })}.`
              : null,
        ]
          .filter(Boolean)
          .join(' ')}
      </Text>
      <View style={{ flexDirection: t.layout === 'phone' ? 'column' : 'row', gap: space[2], alignItems: t.layout === 'phone' ? 'stretch' : 'flex-start' }}>
        <View style={{ flex: t.layout === 'phone' ? undefined : 1, minWidth: 160 }}>
          <TextField label={t.m.commitments.expectedDate} value={text} onChangeText={setText} error={error} placeholder={day(t.locale, target.today ?? target.due!)} />
        </View>
        {drafted ? null : (
          <View style={{ flex: t.layout === 'phone' ? undefined : 2 }}>
            <TextField label={t.m.commitments.expectedNote} value={note} onChangeText={setNote} maxLength={500} />
          </View>
        )}
      </View>
      {showPercent ? <PercentStepper value={percent} onChange={onPercent} /> : null}
      <View style={{ alignItems: 'flex-start' }}>
        <Button label={t.m.commitments.saveExpected} size="small" onPress={() => void save()} disabled={busy || !text.trim()} />
      </View>
    </View>
  );
}
