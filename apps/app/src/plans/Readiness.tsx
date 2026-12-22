import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { radius, space } from '@almodeer/tokens';
import { agileReadinessReasonText, releaseName, formatDate, formatNumber, handoverMetLine, interpolate, openIssuesText, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import { STAGES, type ReadinessItem, type Stage } from '@almodeer/domain';
import { errorCode, useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import {
  Button,
  ConfirmDialog,
  ErrorState,
  Icon,
  IconButton,
  MenuItem,
  MenuSection,
  Popover,
  Sheet,
  Skeleton,
  Status,
  Text,
  TextField,
  useToast,
  type PressRef,
} from '../ui';
import { ArrowRightIcon, CheckCircleIcon, CircleIcon, DotsThreeIcon, InfoIcon, MinusCircleIcon } from '../ui/icons';
import { LabelledText } from './Bits';
import { planErrorText, useReadiness } from './data';
import { clearLink, readyToMove } from './readinessNext';
import { READINESS_TONE } from '../ui/statusColours';

type Shown = Stage | 'monitoring';
type ItemKey = keyof Messages['readiness'];

type AgileKey = keyof Messages['agile']['readiness']['keys'];
type AgileReason = keyof Messages['agile']['readiness']['reasons'];

/** A readiness key's name: step 3c's, or one of work in sprints (docs/delivery-and-agile.md section 17.7). */
export function readinessLabel(m: Messages, key: string): string {
  return key in m.agile.readiness.keys ? m.agile.readiness.keys[key as AgileKey] : m.readiness[key as ItemKey];
}

/** Why an item stands where it does, in words: a count, a plan's name, the first release's name, or the manager's mark. */
export function reasonText(m: Messages, locale: Locale, item: ReadinessItem): string {
  if (item.reason in m.agile.readiness.reasons && !(item.reason in m.readinessReasons)) {
    // The first release by its own name, or by its number as "Release {n}" in the reader's language.
    const release = item.release && /^\d+$/.test(item.release) ? releaseName(locale, Number(item.release)) : (item.release ?? null);
    return agileReadinessReasonText(locale, { reason: item.reason as AgileReason, count: item.count, release });
  }
  if (item.reason === 'issues_open') return openIssuesText(locale, { issues: item.count ?? 0, questions: item.questions ?? 0 });
  // Handover met from a closure pack names the party and the day (docs/closure-and-portfolio.md section 4.8).
  if (item.reason === 'handover_met' && item.handover) return handoverMetLine(locale, item.handover);
  const message = m.readinessReasons[item.reason as keyof Messages['readinessReasons']];
  const params = { plan: item.plan ? m.planKindsInSentence[item.plan] : '' };
  return typeof message === 'string' ? interpolate(message, params) : pluralise(locale, message, item.count ?? 0, params);
}


function Row({ item, mark, canMark, clear, onMark, onClear }: {
  item: ReadinessItem;
  mark: { markedOn: string; markedBy: string | null } | undefined;
  canMark: boolean;
  /** The page that clears an item not ready yet (UX-25). */
  clear: { href: Href; label: string } | null;
  onMark: (status: 'ready' | 'not_applicable') => void;
  onClear: () => void;
}) {
  const t = useTheme();
  const router = useRouter();
  const p = t.m.stagesPage;
  const anchor = useRef<PressRef | null>(null);
  const [menu, setMenu] = useState(false);
  const label = readinessLabel(t.m, item.key);
  const canReady = !item.auto && item.status !== 'ready';
  const canNotApply = item.status !== 'not_applicable';
  const hasMark = Boolean(mark);
  const icon = item.status === 'ready' ? CheckCircleIcon : item.status === 'not_applicable' ? MinusCircleIcon : CircleIcon;
  const iconColor = item.status === 'ready' ? t.c.green : t.c.inkMuted;
  return (
    <View
      role="listitem"
      style={{ flexDirection: 'row', gap: space[3], alignItems: 'flex-start', paddingVertical: space[3], paddingHorizontal: space[4], borderRadius: radius.m, backgroundColor: t.c.surface }}
    >
      <View style={{ paddingTop: 2 }}>
        <Icon icon={icon} size={20} color={iconColor} weight={item.status === 'ready' ? 'fill' : 'regular'} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
          <Text variant="body" weight="500" style={{ flex: 1, minWidth: 160 }}>
            {label}
          </Text>
          <Status tone={READINESS_TONE[item.status]} label={p.statuses[item.status]} />
        </View>
        {item.reason !== 'needs_your_mark' ? (
          <Text variant="footnote" tone="muted">
            {reasonText(t.m, t.locale, item)}
          </Text>
        ) : null}
        {item.note ? <LabelledText label={p.noteLabel} text={item.note} tone="primary" /> : null}
        {/* On a phone no word is smaller than 13 points. */}
        <Text variant={t.layout === 'phone' ? 'footnote' : 'caption'} tone="muted">
          {mark ? interpolate(p.markedBy, { name: mark.markedBy ?? '', date: formatDate(t.locale, mark.markedOn) }) : item.auto ? p.auto : p.manual}
        </Text>
        {clear ? (
          <View style={{ alignSelf: 'flex-start' }}>
            <Button label={clear.label} variant="quiet" icon={ArrowRightIcon} iconEnd iconDirectional onPress={() => router.push(clear.href)} />
          </View>
        ) : null}
      </View>
      {canMark && (canReady || canNotApply || hasMark) ? (
        <>
          <IconButton ref={anchor} icon={DotsThreeIcon} label={interpolate(p.itemActions, { item: label })} aria-haspopup="menu" onPress={() => setMenu(true)} />
          <Popover open={menu} onClose={() => setMenu(false)} anchor={anchor} label={interpolate(p.itemActions, { item: label })} width={260}>
            <View role="menu" aria-label={interpolate(p.itemActions, { item: label })}>
              <MenuSection>
                {canReady ? (
                  <MenuItem
                    icon={CheckCircleIcon}
                    label={p.markReady}
                    onPress={() => {
                      setMenu(false);
                      onMark('ready');
                    }}
                  />
                ) : null}
                {canNotApply ? (
                  <MenuItem
                    icon={MinusCircleIcon}
                    label={p.markNotApplicable}
                    onPress={() => {
                      setMenu(false);
                      onMark('not_applicable');
                    }}
                  />
                ) : null}
                {hasMark ? (
                  <MenuItem
                    icon={CircleIcon}
                    label={p.clearMark}
                    onPress={() => {
                      setMenu(false);
                      onClear();
                    }}
                  />
                ) : null}
              </MenuSection>
            </View>
          </Popover>
        </>
      ) : null}
    </View>
  );
}

/**
 * What should be ready at a stage, checked against the project: Almodeer checks what it can see, and
 * the manager marks the rest ready or not applying, with a note. The project manager moves the
 * project between stages here.
 */
export function ReadinessPanel({ stage, current }: { stage: Shown; current: Stage }) {
  const t = useTheme();
  const p = t.m.stagesPage;
  const trpc = useTRPC();
  const qc = useQueryClient();
  const toast = useToast();
  const { project } = useSession();
  const readiness = useReadiness();
  const phone = t.layout === 'phone';
  const [marking, setMarking] = useState<{ item: ReadinessItem; status: 'ready' | 'not_applicable' } | null>(null);
  const [note, setNote] = useState('');
  const [moving, setMoving] = useState<Stage | null>(null);
  const refresh = () => void qc.invalidateQueries(trpc.readiness.pathFilter());

  const mark = useMutation(
    trpc.readiness.mark.mutationOptions({
      onSuccess: () => {
        setMarking(null);
        refresh();
      },
      onError: (e) => toast.error(planErrorText(t.m, e)),
    }),
  );
  const clear = useMutation(trpc.readiness.clear.mutationOptions({ onSuccess: refresh, onError: (e) => toast.error(planErrorText(t.m, e)) }));
  const move = useMutation(
    trpc.readiness.moveStage.mutationOptions({
      onSuccess: (_, input) => {
        setMoving(null);
        toast.success(interpolate(p.moved, { stage: t.m.stages[input.stage] }));
        void qc.invalidateQueries();
      },
      onError: (e) => {
        setMoving(null);
        toast.error(errorCode(e) === 'changedElsewhere' ? t.m.plans.conflict : planErrorText(t.m, e));
        refresh();
      },
    }),
  );

  if (readiness.isPending) {
    return (
      <View style={{ gap: space[2] }}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} height={52} round={radius.m} />
        ))}
      </View>
    );
  }
  const data = readiness.data;
  // Without the server's answer there is nothing true to show. Showing nothing, as for a guest, would
  // hide the list from the project manager when readiness only failed to load.
  if (!data) return <ErrorState onRetry={() => void readiness.refetch()} detail={readiness.error?.message} />;
  // Readiness is the project team's own working list. Someone who does not see it (a client or
  // vendor representative, or any guest) is shown no checklist at all: a list of unticked items
  // would read to a client as work the supplier has not done (Stages shows them the strip alone).
  if (!data.visible) return null;

  const items = data.lists.find((l) => l.stage === stage)?.items ?? [];
  const stageName = t.m.stages[stage];
  // The stage under way is fully ready: say so, and offer the next stage as the main action.
  const next = stage === current ? readyToMove(data.lists, current) : null;
  const counted = items.filter((i) => i.status !== 'not_applicable');
  const readyCount = counted.filter((i) => i.status === 'ready').length;
  const currentMissing = (data.lists.find((l) => l.stage === current)?.items ?? []).filter((i) => i.status === 'missing').length;
  const target = stage !== 'monitoring' && stage !== current ? stage : null;
  const forward = target ? STAGES.indexOf(target) > STAGES.indexOf(current) : false;

  return (
    <View style={{ gap: space[4] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], flexWrap: 'wrap' }}>
        <View style={{ flex: 1, minWidth: 180, gap: 2 }}>
          {next ? (
            <Text variant="body" weight="600" testID="stage-ready-line">
              {interpolate(data.canMove ? p.stageReady : p.stageReadyOther, { stage: stageName })}
            </Text>
          ) : null}
          <Text variant="footnote" weight={next ? '400' : '600'} tone={next ? 'muted' : undefined} tabular>
            {interpolate(p.readyCountFor, { stage: stageName, ready: formatNumber(t.locale, readyCount), total: formatNumber(t.locale, counted.length) })}
          </Text>
        </View>
        {data.canMove && next ? (
          <Button label={interpolate(p.moveTo, { stage: t.m.stages[next] })} variant="primary" onPress={() => setMoving(next)} />
        ) : data.canMove && target ? (
          <Button label={interpolate(p.moveTo, { stage: t.m.stages[target] })} size="small" variant={forward ? 'primary' : 'secondary'} onPress={() => setMoving(target)} />
        ) : null}
      </View>
      <View role="list" aria-label={interpolate(p.listLabel, { stage: stageName })} style={{ gap: space[2] }}>
        {items.map((item) => (
          <Row
            key={item.key}
            item={item}
            mark={data.marks.find((m) => m.key === item.key)}
            canMark={data.canMark}
            clear={data.canMark ? clearLink(t.m, item) : null}
            onMark={(status) => {
              setNote(item.note ?? '');
              setMarking({ item, status });
            }}
            onClear={() => project && clear.mutate({ projectId: project.id, key: item.key })}
          />
        ))}
      </View>
      <Footnote text={p.readyNote} />
      <Sheet
        open={marking !== null}
        onClose={() => setMarking(null)}
        title={marking?.status === 'ready' ? p.markReadyTitle : p.notApplicableTitle}
        description={marking ? readinessLabel(t.m, marking.item.key) : undefined}
        width={520}
        footer={
          <>
            <Button label={t.m.common.cancel} onPress={() => setMarking(null)} block={phone} />
            <Button
              label={marking?.status === 'ready' ? p.markReady : p.markNotApplicable}
              variant="primary"
              loading={mark.isPending}
              disabled={note.trim() === ''}
              block={phone}
              onPress={() => marking && project && mark.mutate({ projectId: project.id, key: marking.item.key, status: marking.status, note: note.trim() })}
            />
          </>
        }
      >
        <TextField
          label={p.noteLabel}
          help={marking?.status === 'ready' ? p.noteHelpReady : p.noteHelpNotApplicable}
          value={note}
          onChangeText={setNote}
          multiline
          maxLength={600}
          autoFocus
        />
      </Sheet>
      <ConfirmDialog
        open={moving !== null}
        title={moving ? interpolate(p.moveTitle, { stage: t.m.stages[moving] }) : ''}
        body={[p.moveBody, forward && currentMissing > 0 ? pluralise(t.locale, p.moveMissing, currentMissing, { stage: t.m.stages[current] }) : null].filter(Boolean).join(' ')}
        confirmLabel={moving ? interpolate(p.moveTo, { stage: t.m.stages[moving] }) : ''}
        busy={move.isPending}
        onCancel={() => setMoving(null)}
        onConfirm={() => moving && project && move.mutate({ projectId: project.id, stage: moving, rowVersion: data.rowVersion })}
      />
    </View>
  );
}

/**
 * Almodeer's own note on how the list is checked. It carries a plain information icon, not the
 * orange Deputy mark: orange marks Deputy's words and nothing else (UX-66).
 */
function Footnote({ text }: { text: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'center', paddingTop: space[4], borderTopWidth: 1, borderTopColor: t.c.cardEdge }}>
      <Icon icon={InfoIcon} size={16} color={t.c.inkMuted} />
      <Text variant="footnote" tone="muted" style={{ flex: 1 }}>
        {text}
      </Text>
    </View>
  );
}
