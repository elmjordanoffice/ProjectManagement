/**
 * Project settings → How the work runs → Convert «تحويل» (docs/delivery-and-agile.md section 15): the
 * project manager converts the project from how its work runs to another way, from the rows of section
 * 15's table. Converting to Mixed, the rows that may run in sprints are chosen first; from Step by step
 * into sprints, the sprint length. The preview answers first, under its title: how many rows change,
 * that nothing is deleted, the sprints laid out with their dates, what stays in the backlog and how the
 * status is set from then on; then it lists every row that changes, grouped by the phase it sits in,
 * with the sprints ended and the milestones that stay. One press of Convert, its one confirmation,
 * converts as the preview said. On a phone it is a full page with Convert at its foot. Each conversion is recorded, and listed here for
 * the managers.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import type { ApproachChoice } from '@almodeer/domain';
import {
  approachLine,
  approachName,
  changeText,
  conversionLine,
  conversionSummary,
  interpolate,
  isolate,
  milestonesStayText,
  pluralise,
  sprintEndedText,
  sprintsAddedText,
  stayInBacklogText,
  type ChangeForWords,
} from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { saveErrorText } from '../lib/readErrorText';
import { errorCode, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, ErrorState, Group, GroupRow, RadioGroup, Segmented, Sheet, Skeleton, Switch, Text, useToast } from '../ui';
import { useConversion, useRefreshFlow, type ConversionPreview } from '../flow/data';
import type { ApproachView } from './data';

type Theme = ReturnType<typeof useTheme>;

/** Why a conversion was refused, in words. */
function refusal(t: Theme, e: unknown): string {
  const code = errorCode(e);
  const own = t.m.flow.convert.errors as Record<string, string>;
  if (code && code in own) return own[code]!;
  if (code === 'CONFLICT') return own.changedElsewhere!;
  if (code === 'notAllowed' || code === 'FORBIDDEN') return t.m.flow.convert.projectManagerOnly;
  return saveErrorText(t, e);
}

/** The preview: every row that changes, by the phase it sits in, and what the conversion does around them. */
function Preview({ preview }: { preview: ConversionPreview }) {
  const t = useTheme();
  const w = t.m.flow.convert;
  const own = (s: string) => (t.locale === 'ar' ? isolate(s) : s);
  const added = sprintsAddedText(t.locale, preview.sprintsAdded, preview.from === 'flow');
  const stays = milestonesStayText(t.locale, preview.milestonesStay);
  const backlog = stayInBacklogText(t.locale, preview.stayInBacklog);
  return (
    <View style={{ gap: space[4] }} testID="convert-preview">
      {/* The answer first: what changes, the sprints laid out, what stays, and how the status is set from then on. */}
      <View style={{ gap: space[2] }}>
        <Text variant="headline" level={3} testID="convert-summary">
          {conversionSummary(t.locale, preview.rowsChanged)}
        </Text>
        {[added, backlog].filter((l): l is string => !!l).map((l) => (
          <Text key={l} variant="body">
            {l}
          </Text>
        ))}
        <Text variant="footnote" tone="muted">
          {interpolate(w.status, { approach: approachName(t.locale, preview.to) })}
        </Text>
      </View>
      <Text variant="headline" level={3}>
        {w.preview}
      </Text>
      {preview.groups.map((g) => (
        <Group key={g.phaseId ?? 'top'} title={g.name ? interpolate(w.previewFor, { phase: g.name }) : w.atTheTop}>
          {g.changes.map((c) => (
            <GroupRow key={`${c.change}-${c.id}`} title={own(c.name)} subtitle={changeText(t.locale, c as ChangeForWords)} />
          ))}
        </Group>
      ))}
      {[...preview.sprintsEnded.map((s) => sprintEndedText(t.locale, s)), stays, preview.unscheduled ? w.unscheduled : null]
        .filter((l): l is string => !!l)
        .map((l) => (
          <Text key={l} variant="body">
            {l}
          </Text>
        ))}
      <View style={{ gap: space[2] }}>
        <Text variant="footnote" tone="muted">
          {w.keeps}
        </Text>
        <Text variant="footnote" tone="muted">
          {w.noUndo}
        </Text>
      </View>
    </View>
  );
}

/** Convert: the project manager chooses where to, sees the preview, and converts with one press. */
export function ConvertSheet({ data, onClose }: { data: ApproachView; onClose: () => void }) {
  const t = useTheme();
  const w = t.m.flow.convert;
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshFlow();
  const { project } = useSession();
  const phone = t.layout === 'phone';
  const [to, setTo] = useState<ApproachChoice>(data.conversions[0]!);
  const [phases, setPhases] = useState<string[]>([]);
  const [weeks, setWeeks] = useState<1 | 2 | 3 | 4>(data.setup?.sprintWeeks ?? 2);
  const preview = useConversion(to, phases, weeks);
  const p = preview.data;
  const asksWeeks = data.choice === 'step_by_step' && (to === 'sprints' || to === 'mixed');
  const ready = !!p && !(to === 'mixed' && phases.length === 0);
  const convert = useMutation({
    mutationFn: () =>
      client.approach.convert.mutate({
        projectId: project!.id,
        to,
        phases: to === 'mixed' ? phases : undefined,
        sprintWeeks: asksWeeks ? weeks : undefined,
        version: p!.projectVersion,
        mark: p!.mark,
        language: t.locale,
      }),
    onSuccess: async () => {
      await refresh();
      toast.success(interpolate(w.done, { approach: approachName(t.locale, to) }));
      onClose();
    },
    onError: async (e) => {
      await refresh();
      toast.error(refusal(t, e));
    },
  });
  return (
    <Sheet
      open
      onClose={onClose}
      title={interpolate(w.title, { approach: approachName(t.locale, to) })}
      description={w.intro}
      width={640}
      detent="full"
      footer={
        <>
          <Button label={t.m.common.cancel} onPress={onClose} block={phone} />
          <Button label={w.confirm} variant="primary" block={phone} disabled={!ready} loading={convert.isPending} onPress={() => convert.mutate()} testID="convert-confirm" />
        </>
      }
    >
      <View style={{ gap: space[5] }}>
        {data.conversions.length > 1 ? (
          <RadioGroup<ApproachChoice>
            label={w.to}
            value={to}
            onChange={(v) => {
              setTo(v);
              setPhases([]);
            }}
            options={data.conversions.map((c) => ({ value: c, label: approachName(t.locale, c), hint: approachLine(t.locale, c) }))}
          />
        ) : null}
        {asksWeeks ? (
          <Segmented
            label={w.sprintWeeks}
            value={String(weeks)}
            segments={([1, 2, 3, 4] as const).map((n) => ({ value: String(n), label: pluralise(t.locale, t.m.projects.settings.weeks, n) }))}
            onChange={(v) => setWeeks(Number(v) as 1 | 2 | 3 | 4)}
          />
        ) : null}
        {to === 'mixed' && p ? (
          <View role="group" aria-label={w.phases.label} style={{ gap: space[2] }}>
            <Text variant="headline" level={3}>
              {w.phases.label}
            </Text>
            <Text variant="footnote" tone="muted">
              {w.phases.help}
            </Text>
            {p.candidates.map((c) => (
              <Switch
                key={c.id}
                label={c.name}
                value={phases.includes(c.id)}
                onChange={(on) => setPhases((list) => (on ? [...list, c.id] : list.filter((x) => x !== c.id)))}
                row
              />
            ))}
            {phases.length === 0 ? (
              <Text variant="footnote" tone="muted">
                {w.phases.none}
              </Text>
            ) : null}
          </View>
        ) : null}
        {preview.isPending ? (
          <View aria-busy style={{ gap: space[3] }}>
            <Skeleton width="60%" height={20} />
            <Skeleton height={120} />
          </View>
        ) : !p ? (
          <ErrorState message={refusal(t, preview.error)} onRetry={() => void preview.refetch()} detail={preview.error?.message} />
        ) : to === 'mixed' && phases.length === 0 ? null : (
          <Preview preview={p} />
        )}
      </View>
    </Sheet>
  );
}

/** The conversions made, newest first, for the managers. */
export function Conversions({ history }: { history: ApproachView['history'] }) {
  const t = useTheme();
  const w = t.m.flow.convert.history;
  if (history.length === 0) return null;
  return (
    <Group title={w.heading}>
      {history.map((h) => {
        // What it changed, with no count of nought.
        const line = conversionLine(t.locale, { from: h.from, to: h.to, on: h.on, by: h.by, rows: h.rowsChanged, sprintsAdded: h.sprintsAdded, sprintsEnded: h.sprintsEnded });
        return <GroupRow key={h.id} title={line.line} subtitle={line.rows || undefined} />;
      })}
    </Group>
  );
}
