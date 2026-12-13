/**
 * A release's page (docs/delivery-and-agile.md sections 8 and 12.3): titled by its forecast, "Release 1
 * is likely done by 22 April 2027, before its due date, 29 April 2027.", with how the forecast is
 * worked out, the milestone it delivers and its items by epic. The project manager marks it delivered,
 * which is step 3a's delivery of its milestone: the client then accepts it as any milestone.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { deliveryWords, formatDate, interpolate, isolate, releaseMethod, releaseTitle, releaseUnderLine } from '@almodeer/i18n';
import { space } from '@almodeer/tokens';
import { parseDay } from '../lib/dates';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { VisualCard } from '../overview/TodayVisuals';
import { Button, Card, DateField, ErrorState, PageBack, PageHeader, PageSkeleton, RadioGroup, Sheet, Text, useToast } from '../ui';
import { PackageIcon } from '../ui/icons';
import { GroupTitle } from './BacklogScreen';
import { sprintsErrorText, useBacklog, useRefreshSprints, useRelease, type ReleasePage } from './data';
import { ItemRow } from './ItemRow';
import { ItemSheet } from './ItemSheet';
import { ReleaseSheet } from './ReleaseSheet';
import { releaseLabel } from './words';

export default function ReleaseScreen() {
  const t = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ number?: string; item?: string }>();
  const number = Number(params.number ?? 0);
  const page = useRelease(number);
  const backlog = useBacklog();
  const [editing, setEditing] = useState(false);
  const [delivering, setDelivering] = useState(false);
  if (page.isPending) return <PageSkeleton rows={5} />;
  if (!page.data) return <ErrorState onRetry={() => void page.refetch()} detail={page.error?.message} />;
  const p = page.data;
  const name = releaseLabel(t.locale, p.release);
  const forecast = { ...p.forecast, name };
  const method = releaseMethod(t.locale, forecast);
  const m = p.release.milestone;
  const date = (d: string) => formatDate(t.locale, d, 'long');
  const delivery = deliveryWords(t.locale, p.release.number, p.notAccepted);
  return (
    <View style={{ gap: space[4] }}>
      <PageBack label={t.m.agile.backlogViews.releases} onPress={() => router.push('/plan/backlog?view=releases' as Href)} />
      <PageHeader
        compact
        title={name}
        fact={m ? `${t.locale === 'ar' ? isolate(m.name) : m.name}${m.due ? ` · ${interpolate(t.m.sprints.backlog.bars.due, { date: date(m.due) })}${m.source ? ` · ${t.locale === 'ar' ? isolate(m.source) : m.source}` : ''}` : ''}` : t.m.sprints.backlog.releases.noMilestone}
        main={p.can.deliver && !p.release.deliveredOn ? { label: delivery.action, icon: PackageIcon, onPress: () => setDelivering(true) } : undefined}
        action={p.can.edit ? <Button label={t.m.sprints.release.edit} variant="quiet" onPress={() => setEditing(true)} /> : undefined}
      />
      <VisualCard title={releaseTitle(t.locale, forecast, m?.due ?? null)} note={p.release.plannedOn ? releaseUnderLine(t.locale, forecast) : undefined} testID="release-title">
        {method ? (
          <View style={{ gap: space[2] }}>
            <Text variant="footnote" weight="600">
              {method.title}
            </Text>
            {method.lines.map((l, i) => (
              <Text key={i} variant="footnote">
                <Text variant="footnote" weight="600">
                  {l.lead}
                </Text>
                {` ${l.body}`}
              </Text>
            ))}
            <Text variant="footnote" tone="muted">
              {method.closing}
            </Text>
          </View>
        ) : null}
      </VisualCard>
      <GroupTitle title={t.m.sprints.release.itemsByEpic} />
      {p.groups.length === 0 ? (
        <Text variant="body" tone="muted">
          {t.m.sprints.release.noItems}
        </Text>
      ) : (
        p.groups.map((g) => (
          <View key={g.epic?.id ?? 'none'} style={{ gap: space[2] }}>
            <Text variant="headline" level={3} autoDirection>
              {g.epic?.name ?? t.m.sprints.release.notInEpic}
            </Text>
            <Card padding={space[2]}>
              <View role="list" aria-label={g.epic?.name ?? t.m.sprints.release.notInEpic}>
                {g.items.map((item) => (
                  <ItemRow key={item.id} item={item} moves={[]} onMove={() => undefined} onOpen={() => router.setParams({ item: item.id })} />
                ))}
              </View>
            </Card>
          </View>
        ))
      )}
      {backlog.data ? (
        <ReleaseSheet open={editing} onClose={() => setEditing(false)} milestones={backlog.data.milestones} release={p.release} nextNumber={p.release.number} />
      ) : null}
      <DeliverSheet open={delivering} onClose={() => setDelivering(false)} page={p} flag={delivery.flag} />
      <ItemSheet itemId={params.item ?? null} onClose={() => router.setParams({ item: undefined })} />
    </View>
  );
}

/** Marking the release delivered (section 8.3): the day it was handed over, the contract's review period, and the items not accepted yet, which can be delivered anyway. */
function DeliverSheet({ open, onClose, page, flag }: { open: boolean; onClose: () => void; page: ReleasePage; flag: string | null }) {
  const t = useTheme();
  const w = t.m.sprints.release;
  const trpc = useTRPC();
  const client = useTRPCClient();
  const toast = useToast();
  const refresh = useRefreshSprints();
  const { project } = useSession();
  const sheet = useQuery(trpc.releases.deliverSheet.queryOptions({ projectId: project?.id ?? '', releaseId: page.release.id }, { enabled: open && !!project }));
  const [on, setOn] = useState(page.today);
  const [rule, setRule] = useState<string>('none');
  const day = parseDay(on);
  const name = releaseLabel(t.locale, page.release);
  const deliver = useMutation({
    mutationFn: () => client.releases.deliver.mutate({ projectId: project!.id, releaseId: page.release.id, version: page.release.version, deliveredOn: day!, reviewRuleId: rule === 'none' ? null : rule }),
    onSuccess: async () => {
      await refresh();
      toast.success(interpolate(w.deliveredToast, { release: name }));
      onClose();
    },
    onError: (e) => toast.error(sprintsErrorText(t, e)),
  });
  const party = sheet.data?.owedToParty ?? null;
  const milestone = page.release.milestone?.name ?? '';
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={deliveryWords(t.locale, page.release.number, 0).action}
      width={560}
      footer={<Button label={deliveryWords(t.locale, page.release.number, 0).action} variant="primary" disabled={!day} loading={deliver.isPending} onPress={() => deliver.mutate()} />}
    >
      <View style={{ gap: space[4] }}>
        <Text variant="body">
          {party ? interpolate(w.deliveryLine, { milestone: t.locale === 'ar' ? isolate(milestone) : milestone, party: t.locale === 'ar' ? isolate(party) : party }) : w.noParty}
        </Text>
        {flag ? (
          <Text variant="footnote" weight="600" role="status">
            {flag}
          </Text>
        ) : null}
        <DateField label={w.deliveredOn} value={on} onChangeText={setOn} />
        {sheet.data && sheet.data.rules.length > 0 ? (
          <RadioGroup<string>
            label={w.reviewRule}
            value={rule}
            onChange={setRule}
            options={[{ value: 'none', label: w.noReviewRule }, ...sheet.data.rules.map((r) => ({ value: r.id, label: r.label }))]}
          />
        ) : null}
      </View>
    </Sheet>
  );
}
