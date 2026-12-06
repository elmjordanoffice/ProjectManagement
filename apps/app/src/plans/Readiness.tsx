import { useRef, useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { radius, space } from '@almodeer/tokens';
import { formatDate, formatNumber, interpolate, pluralise, type Locale, type Messages } from '@almodeer/i18n';
import { READINESS, STAGES, type ReadinessItem, type Stage } from '@almodeer/domain';
import { errorCode, useTRPC } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import {
  Button,
  ConfirmDialog,
  DeputyStone,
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
import { CheckCircleIcon, CircleIcon, DotsThreeIcon, MinusCircleIcon } from '../ui/icons';
import { LabelledText } from './Bits';
import { planErrorText, useReadiness } from './data';

type Shown = Stage | 'monitoring';
type ItemKey = keyof Messages['readiness'];

/** Why an item stands where it does, in words: a count, a plan's name, or the manager's mark. */
export function reasonText(m: Messages, locale: Locale, item: ReadinessItem): string {
  const message = m.readinessReasons[item.reason];
  const params = { plan: item.plan ? m.planKindsInSentence[item.plan] : '' };
  return typeof message === 'string' ? interpolate(message, params) : pluralise(locale, message, item.count ?? 0, params);
}

const STATUS_TONE = { ready: 'green', missing: 'grey', not_applicable: 'grey' } as const;

function Row({ item, mark, canMark, onMark, onClear }: {
  item: ReadinessItem;
  mark: { markedAt: Date; markedBy: string | null } | undefined;
  canMark: boolean;
  onMark: (status: 'ready' | 'not_applicable') => void;
  onClear: () => void;
}) {
  const t = useTheme();
  const p = t.m.stagesPage;
  const anchor = useRef<PressRef | null>(null);
  const [menu, setMenu] = useState(false);
  const label = t.m.readiness[item.key as ItemKey];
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
          <Status tone={STATUS_TONE[item.status]} label={p.statuses[item.status]} />
        </View>
        {item.reason !== 'needs_your_mark' ? (
          <Text variant="footnote" tone="muted">
            {reasonText(t.m, t.locale, item)}
          </Text>
        ) : null}
        {item.note ? <LabelledText label={p.noteLabel} text={item.note} tone="primary" /> : null}
        <Text variant="caption" tone="muted">
          {mark ? interpolate(p.markedBy, { name: mark.markedBy ?? '', date: formatDate(t.locale, mark.markedAt) }) : item.auto ? p.auto : p.manual}
        </Text>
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

/** The fixed checklist, for people who don't see the project's readiness. */
function StaticList({ stage }: { stage: Shown }) {
  const t = useTheme();
  const items = READINESS[stage] as readonly ItemKey[];
  return (
    <View role="list" style={{ gap: space[2] }}>
      {items.map((key) => (
        <View
          key={key}
          role="listitem"
          style={{ flexDirection: 'row', gap: space[3], alignItems: 'center', paddingVertical: space[3], paddingHorizontal: space[4], borderRadius: radius.m, backgroundColor: t.c.surface }}
        >
          <Icon icon={CircleIcon} size={20} color={t.c.controlLine} />
          <Text variant="body" weight="500" style={{ flex: 1 }}>
            {t.m.readiness[key]}
          </Text>
        </View>
      ))}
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
  // Without the server's answer there is nothing true to show. The guest list would show the project
  // manager nothing checked and no way to mark or move, when readiness only failed to load.
  if (!data) return <ErrorState onRetry={() => void readiness.refetch()} detail={readiness.error?.message} />;
  if (!data.visible) {
    return (
      <View style={{ gap: space[5] }}>
        <StaticList stage={stage} />
        <Footnote text={p.readyNoteGuest} />
      </View>
    );
  }

  const items = data.lists.find((l) => l.stage === stage)?.items ?? [];
  const counted = items.filter((i) => i.status !== 'not_applicable');
  const readyCount = counted.filter((i) => i.status === 'ready').length;
  const currentMissing = (data.lists.find((l) => l.stage === current)?.items ?? []).filter((i) => i.status === 'missing').length;
  const target = stage !== 'monitoring' && stage !== current ? stage : null;
  const forward = target ? STAGES.indexOf(target) > STAGES.indexOf(current) : false;

  return (
    <View style={{ gap: space[4] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], flexWrap: 'wrap' }}>
        <Text variant="footnote" weight="600" tabular style={{ flex: 1 }}>
          {interpolate(p.readyCount, { ready: formatNumber(t.locale, readyCount), total: formatNumber(t.locale, counted.length) })}
        </Text>
        {data.canMove && target ? <Button label={interpolate(p.moveTo, { stage: t.m.stages[target] })} size="small" variant={forward ? 'primary' : 'secondary'} onPress={() => setMoving(target)} /> : null}
      </View>
      <View role="list" style={{ gap: space[2] }}>
        {items.map((item) => (
          <Row
            key={item.key}
            item={item}
            mark={data.marks.find((m) => m.key === item.key)}
            canMark={data.canMark}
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
        description={marking ? t.m.readiness[marking.item.key as ItemKey] : undefined}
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

function Footnote({ text }: { text: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'center', paddingTop: space[4], borderTopWidth: 1, borderTopColor: t.c.cardEdge }}>
      <DeputyStone size={16} />
      <Text variant="footnote" tone="muted" style={{ flex: 1 }}>
        {text}
      </Text>
    </View>
  );
}
