/**
 * A meeting brief (docs/commitments.md section 7): one page before a meeting, composed from the
 * project as it is now. The one difficult topic comes first: chosen by Deputy, with why it is hard
 * and a way to open it, or chosen by a simple rule when Deputy is not set up. Headings are worded
 * for who the meeting is with.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BRIEF_SECTIONS } from '@almodeer/domain';
import { formatPercent, interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, Card, ConfirmDialog, DeputyStone, EmptyState, ErrorState, PageHeader, PageSkeleton, Press, Spinner, Status, Tag, Text, useToast } from '../ui';
import { ArrowLeftIcon, ArrowsClockwiseIcon, FileTextIcon, TrashIcon } from '../ui/icons';
import { usePlanLive } from '../plan/data';
import { day, names } from '../plan/format';
import { useTaskSheet } from '../plan/TaskSheet';
import { HandWrittenNote } from '../plans/Bits';
import { CONFIDENCE_TONE, isManagerRole, WORKING_POLL_MS, type Brief, type BriefItem } from './data';
import { DetailLine, type DetailPart } from './DetailLine';
import { briefTitle, briefWho } from './briefWords';

const SEVERITY_TONE = { high: 'red', medium: 'amber', low: 'grey' } as const;

/** The words an item is known by: the commitment's name, the obligation, or the issue's title. */
function itemName(item: BriefItem): string {
  return item.source === 'commitment' ? item.name : item.source === 'obligation' ? item.description : item.title;
}

export default function BriefScreen() {
  const t = useTheme();
  const trpc = useTRPC();
  const { projectRole } = useSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  usePlanLive();
  const brief = useQuery(
    trpc.briefs.get.queryOptions(
      { briefId: id ?? '' },
      { enabled: !!id && isManagerRole(projectRole), refetchInterval: (q) => (q.state.data?.topic?.by === 'deputy' && q.state.data.topic.state === 'working' ? WORKING_POLL_MS : false) },
    ),
  );

  if (!isManagerRole(projectRole)) return <EmptyState icon={FileTextIcon} title={t.m.commitments.hiddenTitle} body={t.m.commitments.hiddenBody} />;
  if (brief.isPending) return <PageSkeleton rows={5} />;
  if (!brief.data) return <ErrorState onRetry={() => void brief.refetch()} detail={brief.error?.message} />;
  return <BriefPage brief={brief.data} />;
}

function BriefPage({ brief }: { brief: Brief }) {
  const t = useTheme();
  const router = useRouter();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const who = briefWho(t.locale, t.m, brief);
  const remove = useMutation({
    mutationFn: () => client.briefs.delete.mutate({ briefId: brief.id }),
    onSuccess: async () => {
      toast.success(t.m.brief.deleted);
      await qc.invalidateQueries(trpc.briefs.pathFilter());
      router.replace('/overview');
    },
    onError: () => toast.error(t.m.plan.errors.generic),
  });

  return (
    <View style={{ gap: space[5] }}>
      <View style={{ alignItems: 'flex-start', marginBottom: -space[4] }}>
        <Button label={t.m.nav.overview} variant="quiet" size="small" icon={ArrowLeftIcon} iconDirectional onPress={() => router.push('/overview')} />
      </View>
      <PageHeader
        eyebrow={interpolate(t.m.brief.eyebrow, { date: day(t.locale, brief.meetsOn) })}
        title={briefTitle(t.locale, t.m, brief)}
        subtitle={interpolate(t.m.brief.composed, { date: day(t.locale, brief.today) })}
        action={<Button label={t.m.brief.delete} variant="quiet" size="small" icon={TrashIcon} onPress={() => setConfirm(true)} />}
      />
      <Topic brief={brief} />
      {BRIEF_SECTIONS.map((section) => {
        const items = brief.sections[section];
        const more = brief.more[section];
        const heading = interpolate(t.m.brief.sections[section], { who });
        return (
          <View key={section} style={{ gap: space[2] }}>
            <Text variant="title2" level={2}>
              {heading}
            </Text>
            <Card padding={space[2]}>
              {items.length === 0 ? (
                <Text variant="body" tone="muted" style={{ padding: space[3] }}>
                  {t.m.brief.nothing}
                </Text>
              ) : (
                <View role="list" aria-label={heading}>
                  {items.map((item) => (
                    <View key={item.ref} role="listitem">
                      <ItemRow item={item} chosen={brief.topic && 'ref' in brief.topic ? brief.topic.ref === item.ref : false} />
                    </View>
                  ))}
                </View>
              )}
              {more > 0 ? (
                <Text variant="footnote" tone="muted" style={{ paddingHorizontal: space[3], paddingBottom: space[2] }}>
                  {pluralise(t.locale, t.m.brief.more, more)}
                </Text>
              ) : null}
            </Card>
          </View>
        );
      })}
      <ConfirmDialog
        open={confirm}
        title={t.m.brief.deleteTitle}
        body={t.m.brief.deleteBody}
        confirmLabel={t.m.brief.delete}
        destructive
        busy={remove.isPending}
        onCancel={() => setConfirm(false)}
        onConfirm={() => remove.mutate()}
      />
    </View>
  );
}

function ItemRow({ item, chosen }: { item: BriefItem; chosen: boolean }) {
  const t = useTheme();
  const router = useRouter();
  const sheet = useTaskSheet();
  const open = item.source === 'commitment' ? () => sheet.open(item.taskId) : item.source === 'finding' ? () => router.push('/documents/review?tab=issues') : undefined;
  const lines: DetailPart[][] = [];
  if (item.source === 'commitment') {
    lines.push([
      names(t.locale, item.owners),
      { text: interpolate(t.m.commitments.due, { date: day(t.locale, item.due, 'short') }), late: item.overdue },
      interpolate(t.m.commitments.percentDone, { percent: formatPercent(t.locale, item.percentComplete / 100) }),
    ]);
    if (item.reasons[0]) lines.push([t.m.riskReasons[item.reasons[0]]]);
  } else if (item.source === 'obligation') {
    lines.push([interpolate(t.m.brief.owedBy, { side: t.m.itemValues.owedBy[item.owedBy] })]);
    if (item.dueRule) lines.push([interpolate(t.m.brief.dueRule, { rule: item.dueRule })]);
  }
  const body = (
    <>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text variant="body" weight={chosen ? '600' : '500'} autoDirection>
          {itemName(item)}
        </Text>
        {lines.map((parts, i) => (
          <DetailLine key={i} parts={parts} />
        ))}
      </View>
      {item.source === 'commitment' && item.confidence ? <Status tone={CONFIDENCE_TONE[item.confidence]} label={t.m.confidence[item.confidence]} /> : null}
      {item.source === 'obligation' && item.clause ? <Tag label={interpolate(t.m.brief.clause, { clause: item.clause })} /> : null}
      {item.source === 'finding' ? <Status tone={SEVERITY_TONE[item.severity]} label={`${t.m.findings.kinds[item.kind]} · ${t.m.findings.severity[item.severity]}`} /> : null}
    </>
  );
  const style = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: space[3],
    paddingVertical: space[2],
    paddingHorizontal: space[3],
    borderRadius: radius.s,
    minHeight: 52,
  };
  if (!open) return <View style={style}>{body}</View>;
  return (
    <Press role="button" onPress={open} ring="inner" style={({ hovered }) => [style, { backgroundColor: hovered ? t.c.glassHover : 'transparent' }]}>
      {body}
    </Press>
  );
}

function Topic({ brief }: { brief: Brief }) {
  const t = useTheme();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const toast = useToast();
  const topic = brief.topic;
  const all = Object.values(brief.sections).flat();
  const item = topic && 'ref' in topic ? all.find((i) => i.ref === topic.ref) : undefined;
  const choose = useMutation({
    mutationFn: () => client.briefs.chooseTopic.mutate({ briefId: brief.id, version: brief.version, language: t.locale }),
    onSuccess: () => qc.invalidateQueries(trpc.briefs.pathFilter()),
    onError: () => toast.error(t.m.plan.errors.generic),
  });
  const chooseButton = (label: string) =>
    brief.canChoose ? <Button label={label} size="small" variant="secondary" icon={ArrowsClockwiseIcon} loading={choose.isPending} onPress={() => choose.mutate()} /> : null;

  return (
    <Card deputy padding={t.layout === 'phone' ? space[4] : space[5]}>
      <View role="region" aria-label={t.m.brief.topicTitle} style={{ gap: space[3] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <DeputyStone size={18} />
          <Text variant="headline" level={2} style={{ flex: 1 }}>
            {t.m.brief.topicTitle}
          </Text>
        </View>
        {topic === null ? (
          <Text variant="body" tone="muted">
            {t.m.brief.noTopic}
          </Text>
        ) : topic.by === 'deputy' && topic.state === 'working' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            <Spinner />
            <Text variant="body" tone="deputy">
              {t.m.brief.topicWorking}
            </Text>
          </View>
        ) : (
          <>
            {item ? (
              <Text variant="title2" autoDirection>
                {itemName(item)}
              </Text>
            ) : null}
            {topic.by === 'deputy' ? (
              <>
                <View style={{ gap: 2 }}>
                  <Text variant="caption" weight="600" tone="muted">
                    {t.m.brief.why}
                  </Text>
                  <Text variant="body" autoDirection>
                    {topic.why}
                  </Text>
                </View>
                <View style={{ gap: 2 }}>
                  <Text variant="caption" weight="600" tone="muted">
                    {t.m.brief.opening}
                  </Text>
                  <Text variant="body" autoDirection>
                    {topic.opening}
                  </Text>
                </View>
                <Text variant="footnote" tone="muted">
                  {t.m.brief.topicByDeputy}
                </Text>
                {topic.handWritten ? <HandWrittenNote /> : null}
                {topic.outOfDate ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], flexWrap: 'wrap' }}>
                    <Text variant="footnote" weight="600">
                      {t.m.brief.outOfDate}
                    </Text>
                    {chooseButton(t.m.brief.chooseAgain)}
                  </View>
                ) : null}
              </>
            ) : (
              <>
                <Text variant="body">{t.m.brief.rules[topic.rule]}</Text>
                <Text variant="footnote" tone="muted">
                  {topic.deputyFailed ? t.m.brief.byRuleFailed : t.m.brief.byRule}
                </Text>
                <View style={{ alignItems: 'flex-start' }}>{chooseButton(t.m.brief.askDeputy)}</View>
              </>
            )}
          </>
        )}
      </View>
    </Card>
  );
}
