/**
 * A confidence check-in (docs/commitments.md section 2): one tap of a level saves it. A percent
 * stepper starts at the current value, so nothing has to be typed; a progress draft Deputy made
 * from the owner's comments is shown above the levels and saved with the tap that confirms it.
 */
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { CONFIDENCE_LEVELS, type Confidence } from '@almodeer/domain';
import { formatPercent, interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, DeputyStone, IconButton, Press, Spinner, Tag, Text, TextField, useToast } from '../ui';
import { MinusIcon, PlusIcon } from '../ui/icons';
import { day } from '../plan/format';
import { HandWrittenNote } from '../plans/Bits';
import { lowersConfidence, type Draft } from './data';

/** Whose check-in on which commitment. */
export interface CheckInTarget {
  taskId: string;
  name: string;
  due: string | null;
  percentComplete: number;
  milestone: boolean;
  personId: string;
  personName: string;
  confidence: Confidence | null;
  /** The owner is the person checking in; otherwise a manager records it for them. */
  self: boolean;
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

/** The four levels as a row of choices; the chosen one is filled. */
export function ConfidenceChips({
  value,
  label,
  onPick,
  disabled,
}: {
  value: Confidence | null;
  label: string;
  onPick: (level: Confidence) => void;
  disabled?: boolean;
}) {
  const t = useTheme();
  const colour = useToneColour();
  const phone = t.layout === 'phone';
  return (
    <View role="radiogroup" aria-label={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>
      {CONFIDENCE_LEVELS.map((level) => {
        const selected = value === level;
        return (
          <Press
            key={level}
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onPress={() => onPick(level)}
            style={({ hovered }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              paddingHorizontal: space[3],
              minHeight: phone ? 44 : 34,
              borderRadius: radius.pill,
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
            <Text variant="footnote" weight={selected ? '600' : '500'} style={{ color: selected ? t.c.onButton : t.c.ink }}>
              {t.m.confidence[level]}
            </Text>
          </Press>
        );
      })}
    </View>
  );
}

/** Done so far, in steps of ten, starting from the current value. */
export function PercentStepper({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const t = useTheme();
  const lower = Math.max(0, Math.ceil(value / 10) * 10 - 10);
  const raise = Math.min(100, Math.floor(value / 10) * 10 + 10);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1] }}>
      <Text variant="caption" tone="muted">
        {t.m.commitments.doneSoFar}
      </Text>
      <IconButton
        icon={MinusIcon}
        label={interpolate(t.m.commitments.lower, { percent: formatPercent(t.locale, lower / 100) })}
        disabled={value <= 0}
        onPress={() => onChange(lower)}
      />
      <Text variant="footnote" weight="600" tabular style={{ minWidth: 44, textAlign: 'center' }} aria-live="polite">
        {formatPercent(t.locale, value / 100)}
      </Text>
      <IconButton
        icon={PlusIcon}
        label={interpolate(t.m.commitments.raise, { percent: formatPercent(t.locale, raise / 100) })}
        disabled={value >= 100}
        onPress={() => onChange(raise)}
      />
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
}: {
  target: CheckInTarget;
  draft?: Draft;
  /** Who will see a lowered confidence; null when the person checking in is the project manager. */
  managerName: string | null;
  showName?: boolean;
  onOpen?: () => void;
  /** Others wait on this, or it is on the critical path. */
  focus?: boolean;
}) {
  const t = useTheme();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshCommitments();
  const { project } = useSession();
  const ready = draft?.state === 'ready' ? draft : null;
  const [percent, setPercent] = useState(ready?.percent ?? target.percentComplete);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(ready?.note ?? '');
  const [busy, setBusy] = useState(false);
  const phone = t.layout === 'phone';

  // When the plan or the draft changes, start again from what they now say.
  useEffect(() => {
    if (!editing) {
      setPercent(ready?.percent ?? target.percentComplete);
      setNote(ready?.note ?? '');
    }
  }, [target.percentComplete, ready?.id, ready?.percent, ready?.note, editing]);

  const save = async (level: Confidence) => {
    if (!project) return;
    setBusy(true);
    try {
      const changed = percent !== target.percentComplete;
      await client.commitments.checkIn.mutate({
        projectId: project.id,
        taskId: target.taskId,
        personId: target.personId,
        confidence: level,
        percent: target.milestone ? null : ready ? (ready.percent === null && !editing ? null : percent) : changed ? percent : null,
        note: ready ? (editing ? note.trim() || ready.note : ready.note) : null,
        draftId: ready?.id ?? null,
      });
      setEditing(false);
      if (lowersConfidence(target.confidence, level)) {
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
    ? interpolate(target.self ? t.m.commitments.howSure : t.m.commitments.howSureFor, { name: target.personName, date: day(t.locale, target.due, 'short') })
    : interpolate(t.m.commitments.levelFor, { level: target.name, name: target.personName });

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
        <Text variant="footnote" tone="muted" tabular>
          {[interpolate(t.m.commitments.due, { date: day(t.locale, target.due, 'short') }), target.self ? null : interpolate(t.m.commitments.recordFor, { name: target.personName })]
            .filter(Boolean)
            .join(' · ')}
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

      <View style={{ flexDirection: phone ? 'column' : 'row', alignItems: phone ? 'flex-start' : 'center', gap: space[2], flexWrap: 'wrap' }}>
        <ConfidenceChips value={target.confidence} label={question} onPick={(level) => void save(level)} disabled={busy} />
        {target.milestone || (ready && !editing) ? null : <PercentStepper value={percent} onChange={setPercent} />}
      </View>
      <Text variant="caption" tone="muted">
        {ready ? t.m.commitments.tapToSaveDraft : t.m.commitments.tapToSave}
      </Text>
    </View>
  );
}
