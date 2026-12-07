/**
 * Commitments (docs/commitments.md sections 4 and 5): the blocked chains, every commitment, and
 * who waits on whom; for the manager and co-manager, the contract's dates too. Client and vendor representatives see only the commitments between their
 * side and ours, and check in on their own. Anyone else is told why the page is not for them.
 */
import { useMemo, useRef, type ComponentRef } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { byRisk, isAtRisk } from '@almodeer/domain';
import { formatPercent, interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Avatar, EmptyState, ErrorState, PageHeader, PageSkeleton, Press, Segmented, Status, Tag, Text } from '../ui';
import { FunnelIcon, HandshakeIcon, LinkBreakIcon, UsersThreeIcon } from '../ui/icons';
import { usePlanLive, useSeesPlan } from '../plan/data';
import { day, names } from '../plan/format';
import { Chip, useTaskSheet } from '../plan/TaskSheet';
import { DatesView } from '../living/DatesView';
import { useManages } from '../living/data';
import { CheckIn } from './CheckIn';
import { DetailLine } from './DetailLine';
import {
  CONFIDENCE_TONE,
  firstReason,
  raised,
  useCommitments,
  usePartyCommitments,
  type Chain,
  type Commitment,
  type CommitmentPerson,
  type CommitmentsData,
  type PartyCommitment,
} from './data';

type Tab = 'chains' | 'list' | 'people' | 'dates';
const TABS: Tab[] = ['chains', 'list', 'people'];
/** Contract dates are the managers' to keep (docs/living-plans.md 4). */
const MANAGER_TABS: Tab[] = [...TABS, 'dates'];
export type CommitmentFilter = 'open' | 'risk' | 'mine' | 'kept';
const FILTERS: CommitmentFilter[] = ['open', 'risk', 'mine', 'kept'];

function Panel({ children, label }: { children: React.ReactNode; label?: string }) {
  const t = useTheme();
  return (
    <View
      role={label ? 'region' : undefined}
      aria-label={label}
      style={{
        borderRadius: radius.l,
        borderCurve: 'continuous',
        borderWidth: 1,
        borderColor: t.c.cardEdge,
        backgroundColor: t.c.card,
        paddingHorizontal: t.layout === 'phone' ? space[3] : space[4],
        paddingVertical: space[3],
        gap: space[2],
      }}
    >
      {children}
    </View>
  );
}

export default function CommitmentsScreen() {
  const t = useTheme();
  const sees = useSeesPlan();
  const { projectRole } = useSession();
  if (sees) return <TeamCommitments />;
  if (projectRole === 'client_rep' || projectRole === 'vendor_rep') return <PartyCommitments />;
  return (
    <>
      <PageHeader title={t.m.commitments.title} />
      <EmptyState icon={HandshakeIcon} title={t.m.commitments.hiddenTitle} body={t.m.commitments.hiddenBody} />
    </>
  );
}

/** A commitment's confidence: the lowest of its owners', or that nobody has checked in. */
export function ConfidenceStatus({ c }: { c: Pick<Commitment, 'confidence' | 'kept'> }) {
  const t = useTheme();
  if (c.kept) return <Status tone="ink" label={t.m.commitments.kept} />;
  return c.confidence ? <Status tone={CONFIDENCE_TONE[c.confidence]} label={t.m.confidence[c.confidence]} /> : <Status tone="grey" label={t.m.commitments.noCheckin} />;
}

/** One commitment in a list: what, who, when, and why it is at risk. Opens the task. */
export function CommitmentRow({ c, people }: { c: Commitment; people: ReadonlyMap<string, CommitmentPerson> }) {
  const t = useTheme();
  const sheet = useTaskSheet();
  const phone = t.layout === 'phone';
  const reason = firstReason(c);
  const by = raised(c, people);
  const why = c.kept
    ? null
    : [reason ? t.m.riskReasons[reason] : null, by ? interpolate(t.m.commitments.raisedOn, { name: by.name, date: day(t.locale, by.on, 'short') }) : null]
        .filter(Boolean)
        .join(' · ');
  return (
    <Press
      role="button"
      onPress={() => sheet.open(c.taskId)}
      ring="inner"
      style={({ hovered }) => ({
        flexDirection: phone ? 'column' : 'row',
        alignItems: phone ? 'stretch' : 'center',
        gap: phone ? space[1] : space[3],
        paddingVertical: space[2],
        paddingHorizontal: space[2],
        borderRadius: radius.s,
        minHeight: 52,
        backgroundColor: hovered ? t.c.glassHover : 'transparent',
      })}
    >
      <View style={{ flex: phone ? undefined : 1, minWidth: 0, gap: 2 }}>
        <Text variant="body" weight="500" autoDirection numberOfLines={2}>
          {c.name}
        </Text>
        <DetailLine
          numberOfLines={1}
          parts={[names(t.locale, c.owners.map((o) => people.get(o.personId)?.name ?? '')), { text: interpolate(t.m.commitments.due, { date: day(t.locale, c.due, 'short') }), late: c.overdue }]}
        />
        {why ? (
          <Text variant="footnote" tone="muted" numberOfLines={2}>
            {why}
          </Text>
        ) : null}
      </View>
      <ConfidenceStatus c={c} />
    </Press>
  );
}

/**
 * A blocked chain, top to bottom: the commitment at risk first, then each one that waits on it.
 * Every step opens its commitment; the one being looked at is marked.
 */
export function ChainSteps({ chain, data, current }: { chain: Chain; data: CommitmentsData; current?: string }) {
  const t = useTheme();
  const sheet = useTaskSheet();
  const index = new Map(data.commitments.map((c) => [c.taskId, c]));
  const people = new Map(data.people.map((p) => [p.id, p]));
  const root = index.get(chain.steps[0]!);
  return (
    <View role="list" aria-label={interpolate(t.m.commitments.chainLabel, { name: root?.name ?? '' })}>
      {chain.steps.map((id, i) => {
        const c = index.get(id);
        if (!c) return null;
        const last = i === chain.steps.length - 1 && chain.more === 0;
        const reason = firstReason(c);
        const here = id === current;
        return (
          <View key={id} role="listitem" style={{ flexDirection: 'row', gap: space[3] }}>
            <View aria-hidden style={{ width: 14, alignItems: 'center' }}>
              <View
                style={{
                  width: 12,
                  height: 12,
                  marginTop: space[3] + 3,
                  borderRadius: 6,
                  backgroundColor: i === 0 ? t.c.red : here ? t.c.accentFill : t.c.card,
                  borderWidth: i === 0 || here ? 0 : 2,
                  borderColor: t.c.controlLine,
                }}
              />
              {last ? null : <View style={{ flex: 1, width: 2, backgroundColor: t.c.line, marginTop: 2 }} />}
            </View>
            <Press
              role="button"
              onPress={() => sheet.open(id)}
              aria-current={here ? true : undefined}
              ring="inner"
              style={({ hovered }) => ({
                flex: 1,
                minWidth: 0,
                gap: 2,
                paddingVertical: space[2],
                paddingHorizontal: space[2],
                marginBottom: space[1],
                borderRadius: radius.s,
                backgroundColor: here ? t.c.surface : hovered ? t.c.glassHover : 'transparent',
              })}
            >
              <Text variant="body" weight={here || i === 0 ? '600' : '500'} autoDirection numberOfLines={2}>
                {c.name}
              </Text>
              <DetailLine
                numberOfLines={2}
                parts={[
                  names(t.locale, c.owners.map((o) => people.get(o.personId)?.name ?? '')),
                  { text: interpolate(t.m.commitments.due, { date: day(t.locale, c.due, 'short') }), late: c.overdue },
                  i === 0 && reason ? t.m.riskReasons[reason] : null,
                ]}
              />
            </Press>
          </View>
        );
      })}
      {chain.more > 0 ? (
        <Text variant="footnote" tone="muted" style={{ paddingStart: 14 + space[3] + space[2], paddingTop: space[1] }}>
          {pluralise(t.locale, t.m.commitments.moreFurther, chain.more)}
        </Text>
      ) : null}
    </View>
  );
}

function TeamCommitments() {
  const t = useTheme();
  const router = useRouter();
  const list = useCommitments();
  usePlanLive();
  const manages = useManages();
  const params = useLocalSearchParams<{ view?: string; filter?: string }>();
  const tabs = manages ? MANAGER_TABS : TABS;
  const tab: Tab = tabs.includes(params.view as Tab) ? (params.view as Tab) : 'chains';
  const filter: CommitmentFilter = FILTERS.includes(params.filter as CommitmentFilter) ? (params.filter as CommitmentFilter) : 'open';
  const tabsRow = useRef<ComponentRef<typeof ScrollView>>(null);

  const header = (
    <>
      <PageHeader title={t.m.commitments.title} subtitle={t.m.commitments.subtitle} />
      {/* Four segments run past a phone's edge: on a phone the row scrolls sideways. */}
      <ScrollView
        ref={tabsRow}
        horizontal={t.layout === 'phone'}
        scrollEnabled={t.layout === 'phone'}
        showsHorizontalScrollIndicator={false}
        style={{ marginTop: -space[4], flexGrow: 0 }}
        onContentSizeChange={() => {
          // Opened on the last tab (Contract dates, from the Overview), the row shows it rather than cutting it off.
          // A browser counts a right-to-left scroll position below zero.
          if (t.layout === 'phone' && tab === tabs.at(-1)) tabsRow.current?.scrollTo({ x: Platform.OS === 'web' && t.isRTL ? -10_000 : 10_000, animated: false });
        }}
      >
        <Segmented
          label={t.m.commitments.title}
          value={tab}
          segments={tabs.map((v) => ({ value: v, label: t.m.commitments.tabs[v] }))}
          onChange={(v) => router.setParams({ view: v })}
        />
      </ScrollView>
    </>
  );
  // Contract dates do not wait for the commitments list: they come from the contract, not the plan.
  if (tab === 'dates') {
    return (
      <View style={{ gap: space[4] }}>
        {header}
        <DatesView />
      </View>
    );
  }
  if (list.isPending) return <PageSkeleton rows={5} />;
  if (!list.data) return <ErrorState onRetry={() => void list.refetch()} detail={list.error?.message} />;
  const data = list.data;

  return (
    <View style={{ gap: space[4] }}>
      {header}
      {data.commitments.length === 0 ? (
        <EmptyState icon={HandshakeIcon} title={t.m.commitments.noneTitle} body={t.m.commitments.noneBody} />
      ) : tab === 'chains' ? (
        <Chains data={data} />
      ) : tab === 'list' ? (
        <AllCommitments data={data} filter={filter} onFilter={(f) => router.setParams({ filter: f })} />
      ) : (
        <PeopleMap data={data} />
      )}
    </View>
  );
}

function Chains({ data }: { data: CommitmentsData }) {
  const t = useTheme();
  const index = new Map(data.commitments.map((c) => [c.taskId, c]));
  if (data.chains.length === 0) return <EmptyState icon={LinkBreakIcon} title={t.m.commitments.noChainsTitle} body={t.m.commitments.noChainsBody} />;
  return (
    <View style={{ gap: space[3] }}>
      {data.chains.map((chain) => (
        <Panel key={chain.steps[0]} label={interpolate(t.m.commitments.chainLabel, { name: index.get(chain.steps[0]!)?.name ?? '' })}>
          <Text variant="caption" weight="600" tone="danger">
            {pluralise(t.locale, t.m.commitments.holdsUp, chain.downstream)}
          </Text>
          <ChainSteps chain={chain} data={data} />
        </Panel>
      ))}
    </View>
  );
}

function matches(c: Commitment, filter: CommitmentFilter, me: string | null): boolean {
  switch (filter) {
    case 'open':
      return !c.kept;
    case 'risk':
      return isAtRisk(c);
    case 'mine':
      return !c.kept && !!me && c.owners.some((o) => o.personId === me);
    case 'kept':
      return c.kept;
  }
}

function AllCommitments({ data, filter, onFilter }: { data: CommitmentsData; filter: CommitmentFilter; onFilter: (f: CommitmentFilter) => void }) {
  const t = useTheme();
  const people = useMemo(() => new Map(data.people.map((p) => [p.id, p])), [data.people]);
  const shown = data.commitments
    .filter((c) => matches(c, filter, data.myPersonId))
    .sort(filter === 'risk' ? byRisk : filter === 'kept' ? (a, b) => b.due.localeCompare(a.due) : (a, b) => a.due.localeCompare(b.due) || a.row - b.row);
  const filters = FILTERS.filter((f) => f !== 'mine' || data.myPersonId);
  return (
    <View style={{ gap: space[3] }}>
      <View role="radiogroup" aria-label={t.m.plan.show} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1], alignItems: 'center' }}>
        <FunnelIcon size={16} color={t.c.inkMuted} />
        {filters.map((f) => (
          <Chip key={f} label={t.m.commitments.filters[f]} selected={filter === f} onPress={() => onFilter(f)} />
        ))}
      </View>
      {shown.length === 0 ? (
        <EmptyState icon={FunnelIcon} title={t.m.commitments.noMatchTitle} body={t.m.commitments.noMatchBody} />
      ) : (
        <Panel>
          <View role="list" aria-label={t.m.commitments.filters[filter]}>
            {shown.map((c) => (
              <View key={c.taskId} role="listitem">
                <CommitmentRow c={c} people={people} />
              </View>
            ))}
          </View>
        </Panel>
      )}
    </View>
  );
}

function PeopleMap({ data }: { data: CommitmentsData }) {
  const t = useTheme();
  const links = new Map(data.links.map((l) => [l.personId, l]));
  const nameOf = new Map(data.people.map((p) => [p.id, p.name]));
  // In the plan's own order of people: never ranked.
  const shown = data.people.filter((p) => links.has(p.id));
  if (shown.length === 0) return <EmptyState icon={UsersThreeIcon} title={t.m.commitments.noneTitle} body={t.m.commitments.noneBody} />;
  const list = (ids: string[]) => names(t.locale, ids.map((id) => nameOf.get(id) ?? ''));
  return (
    <View style={{ gap: space[3] }}>
      <Text variant="body" tone="muted">
        {t.m.commitments.peopleIntro}
      </Text>
      <View role="list" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[3] }}>
        {shown.map((p) => {
          const l = links.get(p.id)!;
          return (
            <View key={p.id} role="listitem" style={{ flexGrow: 1, flexBasis: 280, maxWidth: t.layout === 'phone' ? undefined : 420 }}>
              <Panel>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3] }}>
                  <Avatar name={p.name} size={36} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text variant="body" weight="600" numberOfLines={1} autoDirection>
                      {p.name}
                    </Text>
                    <Text variant="footnote" tone="muted" numberOfLines={1} autoDirection>
                      {[p.roleTitle, p.partyName].filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                </View>
                <Text variant="footnote">
                  {[pluralise(t.locale, t.m.commitments.owes, l.owes.length), l.atRisk > 0 ? pluralise(t.locale, t.m.commitments.atRiskCount, l.atRisk) : null].filter(Boolean).join(' · ')}
                </Text>
                <Text variant="footnote" tone="muted" autoDirection>
                  {l.waitsOn.length > 0 ? interpolate(t.m.commitments.waitsOnPeople, { names: list(l.waitsOn) }) : t.m.commitments.waitsOnNobody}
                </Text>
                <Text variant="footnote" tone="muted" autoDirection>
                  {l.waitedOnBy.length > 0 ? interpolate(t.m.commitments.waitedOnBy, { names: list(l.waitedOnBy) }) : t.m.commitments.nobodyWaits}
                </Text>
              </Panel>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const RELATIONS = ['owes', 'owed', 'waits_on'] as const;

function PartyCommitments() {
  const t = useTheme();
  const party = usePartyCommitments(true);
  if (party.isPending) return <PageSkeleton rows={4} />;
  if (!party.data) return <ErrorState onRetry={() => void party.refetch()} detail={party.error?.message} />;
  const { commitments, myPersonId } = party.data;
  return (
    <View style={{ gap: space[4] }}>
      <PageHeader title={t.m.commitments.title} subtitle={t.m.commitments.partySubtitle} />
      {commitments.length === 0 ? (
        <EmptyState icon={HandshakeIcon} title={t.m.commitments.partyEmptyTitle} body={t.m.commitments.partyEmptyBody} />
      ) : (
        RELATIONS.map((relation) => {
          const rows = commitments.filter((c) => c.relation === relation);
          if (rows.length === 0) return null;
          return (
            <View key={relation} style={{ gap: space[2] }}>
              <Text variant="headline" level={2} style={{ paddingHorizontal: space[1] }}>
                {t.m.commitments.partyGroups[relation]}
              </Text>
              <Panel>
                <View role="list" aria-label={t.m.commitments.partyGroups[relation]} style={{ gap: space[2] }}>
                  {rows.map((c) => (
                    <View key={c.taskId} role="listitem">
                      <PartyRow c={c} myPersonId={myPersonId} />
                    </View>
                  ))}
                </View>
              </Panel>
            </View>
          );
        })
      )}
    </View>
  );
}

function PartyRow({ c, myPersonId }: { c: PartyCommitment; myPersonId: string | null }) {
  const t = useTheme();
  const mine = myPersonId ? c.owners.find((o) => o.personId === myPersonId) : undefined;
  const owners = names(t.locale, c.owners.map((o) => o.name));
  return (
    <View style={{ gap: space[2], paddingVertical: space[2], paddingHorizontal: space[2] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
        <Text variant="body" weight="600" autoDirection style={{ flexShrink: 1 }}>
          {c.name}
        </Text>
        {c.kept ? <Tag label={t.m.commitments.kept} /> : c.overdue ? <Tag label={t.m.commitments.overdue} /> : null}
      </View>
      <DetailLine
        parts={[
          owners,
          c.due ? { text: interpolate(t.m.commitments.due, { date: day(t.locale, c.due, 'short') }), late: c.overdue } : null,
          interpolate(t.m.commitments.percentDone, { percent: formatPercent(t.locale, c.percentComplete / 100) }),
        ]}
      />
      {c.waiting.length > 0 ? (
        <Text variant="footnote" tone="muted" autoDirection>
          {interpolate(t.m.commitments.waitingOn, { names: names(t.locale, c.waiting.map((w) => w.name)) })}
        </Text>
      ) : null}
      {mine && !c.kept ? (
        <CheckIn
          target={{
            taskId: c.taskId,
            name: c.name,
            due: c.due,
            percentComplete: c.percentComplete,
            milestone: false,
            personId: mine.personId,
            personName: mine.name,
            confidence: mine.confidence,
            self: true,
          }}
          managerName={null}
          showName={false}
        />
      ) : null}
    </View>
  );
}
