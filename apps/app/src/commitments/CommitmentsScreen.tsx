/**
 * Commitments (docs/commitments.md sections 4 and 5): what holds others up first, as chains of
 * avatars with the chain holding the most up on top and its sentence (docs/redesign.md section 3);
 * one tap deeper, every commitment with the filter bar of All tasks and the Board (UX-45), each
 * outside party's commitments both ways, and who waits on whom. The contract's dates are Plan →
 * Contract (docs/spaces-and-registers.md section 3.3). Client and vendor representatives see only the
 * commitments between their side and ours, and check in on their own. Anyone else is told why the
 * page is not for them.
 */
import { useMemo } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { byRisk, chainAround, datedReasons, isAtRisk, isLateOrAtRisk, mergeChains, type MergedChain } from '@almodeer/domain';
import { deliveredToYouText, doneText, dueDayText, formatPercent, interpolate, pluralise } from '@almodeer/i18n';
import { radius, space } from '@almodeer/tokens';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { ProjectTrend } from '../status/Trend';
import { Avatar, Button, byText, EmptyState, ErrorState, PageHeader, PageSkeleton, Press, Segmented, Table, Tag, Text, useTableRoom, type TableColumn } from '../ui';
import { ArrowRightIcon, BuildingsIcon, FunnelIcon, HandshakeIcon, LinkBreakIcon, UsersThreeIcon } from '../ui/icons';
import { usePlan, usePlanLive, useSeesPlan, type PlanSnapshot, type PlanTask } from '../plan/data';
import { taskDates } from '../plan/due';
import { day, joinList, names, taskNames } from '../plan/format';
import { useTaskSheet } from '../plan/TaskSheet';
import { AvatarChain } from '../visuals';
import { PersonButton } from '../people/PersonSheet';
import { FilterBar, filterChoices } from '../tasks/FilterBar';
import { filterFacts, keeps, NO_FILTERS } from '../tasks/filters';
import { useFilters } from '../tasks/useFilters';
import { chainDrawing, chainSentence } from './chainDrawing';
import { CheckIn } from './CheckIn';
import { DetailLine } from './DetailLine';
import { owedTo } from './owed';
import { heldUp, linkItem, linksBetween, partyDate, waitingSentence, waitsOnBesides, waitsOnItSentence, type LinkedRow, type RowLinks } from './party';
import { ExportCommitments } from './ExportCommitments';
import { canCheckIn, commitmentDates, EstimateStatus, reasonText, type Estimate } from './estimate';
import {
  raised,
  useCommitments,
  usePartyCommitments,
  type Commitment,
  type CommitmentPerson,
  type CommitmentsData,
  type PartyCommitment,
} from './data';

type Tab = 'chains' | 'list' | 'parties' | 'people';
const TABS: Tab[] = ['chains', 'list', 'parties', 'people'];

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

/**
 * A commitment's confidence: the lowest of its owners', said as the owner's and dated, out of date
 * once past due, the date they now expect, or that nobody has checked in, or can: nobody who owns it
 * has an account.
 */
export function ConfidenceStatus({ c, people }: { c: Estimate & Pick<Commitment, 'owners'>; people: ReadonlyMap<string, CommitmentPerson> }) {
  return <EstimateStatus c={{ ...c, canCheckIn: canCheckIn(c.owners, people) }} />;
}


/** Why a commitment is at risk, and who raised it, in a line; nothing once it is kept. */
function whyText(t: ReturnType<typeof useTheme>, c: Commitment, people: ReadonlyMap<string, CommitmentPerson>, me: string | null): string | null {
  if (c.kept) return null;
  const reason = reasonText(t.locale, c, (id) => people.get(id)?.name ?? '', me);
  const by = raised(c, people);
  return [reason, by ? interpolate(t.m.commitments.raisedOn, { name: by.name, date: day(t.locale, by.on, 'short') }) : null].filter(Boolean).join(' · ') || null;
}

/** What an owner said would help, beside the low confidence it came with (UX-57). */
function OwnerNotes({ c, people }: { c: Commitment; people: ReadonlyMap<string, CommitmentPerson> }) {
  const t = useTheme();
  if (c.kept) return null;
  return (
    <>
      {c.owners
        .filter((o) => o.note)
        .map((o) => (
          <Text key={o.personId} variant="footnote" numberOfLines={2} autoDirection>
            {interpolate(t.m.commitments.ownerNote, { name: people.get(o.personId)?.name ?? '', note: o.note! })}
          </Text>
        ))}
    </>
  );
}

/**
 * One commitment in a stacked list: what, who, when and how sure, and why it is at risk. How sure
 * sits right after the date, not at the far edge, so the two are read together (UX-48). Opens the task.
 * For the sponsor: why it is at risk by its dated reasons alone, and nothing an owner said in a
 * check-in, neither how sure they are nor what would help (docs/spaces-and-registers.md section 16).
 */
export function CommitmentRow({
  c,
  people,
  me,
  today,
}: {
  c: Commitment;
  people: ReadonlyMap<string, CommitmentPerson>;
  /** The reader, whose own earlier work is told as theirs. */
  me: string | null;
  today: string;
}) {
  const t = useTheme();
  const sheet = useTaskSheet();
  const dated = useSession().projectRole === 'sponsor';
  const first = dated && !c.kept ? datedReasons(c.reasons)[0] : undefined;
  const why = dated ? (first ? t.m.riskReasons[first] : null) : whyText(t, c, people, me);
  return (
    <Press
      role="button"
      onPress={() => sheet.open(c.taskId)}
      ring="inner"
      style={({ hovered }) => ({
        gap: 2,
        paddingVertical: space[2],
        paddingHorizontal: space[2],
        borderRadius: radius.s,
        minHeight: 52,
        backgroundColor: hovered ? t.c.glassHover : 'transparent',
      })}
    >
      <Text variant="body" weight="500" autoDirection numberOfLines={2}>
        {c.name}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space[2], rowGap: 2 }}>
        <DetailLine numberOfLines={1} parts={[names(t.locale, c.owners.map((o) => people.get(o.personId)?.name ?? '')), ...commitmentDates(t.locale, t.m, c, today)]} />
        {dated ? null : <ConfidenceStatus c={c} people={people} />}
      </View>
      {why ? (
        <Text variant="footnote" tone="muted" numberOfLines={2}>
          {why}
        </Text>
      ) : null}
      {dated ? null : <OwnerNotes c={c} people={people} />}
    </Press>
  );
}

const CONFIDENCE_RANK: Record<string, number> = { will_miss: 0, at_risk: 1, likely: 2, sure: 3 };

/**
 * The commitments as a table on a wide screen (UX-48): Commitment, Owner, Owed to, Due, Why at risk and
 * Confidence. The sponsor's has no Confidence and no owner's words, and gives why by the dated reasons alone.
 */
function CommitmentTable({ rows, data, people }: { rows: Commitment[]; data: CommitmentsData; people: ReadonlyMap<string, CommitmentPerson> }) {
  const t = useTheme();
  const sheet = useTaskSheet();
  const dated = useSession().projectRole === 'sponsor';
  const why = (c: Commitment) => {
    if (!dated) return whyText(t, c, people, data.myPersonId) ?? '';
    const first = c.kept ? undefined : datedReasons(c.reasons)[0];
    return first ? t.m.riskReasons[first] : '';
  };
  const w = t.m.commitments.columns;
  const text = byText(t.locale);
  const owners = (c: Commitment) => names(t.locale, c.owners.map((o) => people.get(o.personId)?.name ?? ''));
  const owedTo = (c: Commitment) => (c.owedToPartyId ? (data.parties.find((p) => p.id === c.owedToPartyId)?.name ?? '') : t.m.commitments.owedToTeam);
  // Kept work and work nobody has checked in on come after every level, whichever way the column sorts.
  const rank = (c: Commitment) => (c.kept ? 4 : (CONFIDENCE_RANK[c.confidence ?? ''] ?? 5));
  const columns: TableColumn<Commitment>[] = [
    {
      key: 'name',
      label: w.commitment,
      flex: 3,
      compare: (a, b) => text(a.name, b.name),
      cell: (c) => (
        <View style={{ gap: 2 }}>
          <Press role="button" onPress={() => sheet.open(c.taskId)} ring="inner" style={{ alignSelf: 'flex-start', borderRadius: radius.s }}>
            <Text variant="body" weight="500" autoDirection numberOfLines={2}>
              {c.name}
            </Text>
          </Press>
          {dated ? null : <OwnerNotes c={c} people={people} />}
        </View>
      ),
    },
    { key: 'owner', label: w.owner, width: 150, compare: (a, b) => text(owners(a), owners(b)), cell: (c) => <Cell text={owners(c)} /> },
    { key: 'owedTo', label: w.owedTo, width: 150, compare: (a, b) => text(owedTo(a), owedTo(b)), cell: (c) => <Cell text={owedTo(c)} /> },
    { key: 'due', label: w.due, width: 160, compare: (a, b) => a.due.localeCompare(b.due), cell: (c) => <DetailLine numberOfLines={2} parts={commitmentDates(t.locale, t.m, c, data.today)} /> },
    { key: 'why', label: w.why, flex: 2, compare: byRisk, cell: (c) => <Cell text={why(c)} muted /> },
    ...(dated ? [] : [{ key: 'confidence', label: w.confidence, width: 180, compare: (a: Commitment, b: Commitment) => rank(a) - rank(b), cell: (c: Commitment) => <ConfidenceStatus c={c} people={people} /> }]),
  ];
  return <Table label={t.m.commitments.tabs.list} columns={columns} groups={[{ key: 'all', rows }]} rowKey={(c) => c.taskId} onOpen={(c) => sheet.open(c.taskId)} />;
}

/** A table cell's words: two lines at most, in the direction of their own language. */
function Cell({ text, muted = false }: { text: string; muted?: boolean }) {
  return (
    <Text variant="footnote" tone={muted ? 'muted' : undefined} numberOfLines={2} autoDirection>
      {text}
    </Text>
  );
}

/** One step of a chain: the commitment, its owners and dates, and why it is at risk when it holds the path up. Opens it. */
function ChainStep({
  c,
  people,
  today,
  root,
  line,
}: {
  c: Commitment;
  people: ReadonlyMap<string, CommitmentPerson>;
  today: string;
  root: boolean;
  /** A line joins this step to the next one. */
  line: boolean;
}) {
  const t = useTheme();
  const sheet = useTaskSheet();
  const reason = root ? reasonText(t.locale, c, (pid) => people.get(pid)?.name ?? '') : null;
  const owners = names(t.locale, c.owners.map((o) => people.get(o.personId)?.name ?? ''));
  return (
    <View style={{ flexDirection: 'row', gap: space[3] }}>
      <View aria-hidden style={{ width: 14, alignItems: 'center' }}>
        <View
          style={{
            width: 12,
            height: 12,
            marginTop: space[3] + 3,
            borderRadius: 6,
            backgroundColor: root ? t.c.red : t.c.card,
            borderWidth: root ? 0 : 2,
            borderColor: t.c.controlLine,
          }}
        />
        {line ? <View style={{ flex: 1, width: 2, backgroundColor: t.c.line, marginTop: 2 }} /> : null}
      </View>
      <Press
        role="button"
        onPress={() => sheet.open(c.taskId)}
        ring="inner"
        style={({ hovered }) => ({
          flex: 1,
          minWidth: 0,
          gap: 2,
          paddingVertical: space[2],
          paddingHorizontal: space[2],
          marginBottom: space[1],
          borderRadius: radius.s,
          backgroundColor: hovered ? t.c.glassHover : 'transparent',
        })}
      >
        <Text variant="body" weight={root ? '600' : '500'} autoDirection numberOfLines={2}>
          {c.name}
        </Text>
        <DetailLine numberOfLines={2} parts={[owners, ...commitmentDates(t.locale, t.m, c, today), reason]} />
      </Press>
    </View>
  );
}

/** A list of a commitment's chain, under its own heading: which way it reads is always said. */
function ChainPart({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space[1] }}>
      <Text variant="footnote" weight="600" tone="muted">
        {title}
      </Text>
      <View role="list" aria-label={title}>
        {children}
      </View>
    </View>
  );
}

/**
 * The chain a commitment is in, down its task panel (UX-56), read from it in each direction: what it
 * waits on, each piece that holds it up with the steps from that piece to this one, and what waits on
 * it. Each has its heading and shows only when it holds something. Every step opens its commitment.
 */
export function ChainSides({ taskId, data }: { taskId: string; data: CommitmentsData }) {
  const t = useTheme();
  const around = chainAround(data.commitments, taskId);
  const index = new Map(data.commitments.map((c) => [c.taskId, c]));
  const people = new Map(data.people.map((p) => [p.id, p]));
  const found = (ids: readonly string[]) => ids.map((id) => index.get(id)).filter((c): c is Commitment => !!c);
  const after = found(around.after);
  return (
    <>
      {around.before.length > 0 ? (
        <ChainPart title={t.m.commitments.chainBefore}>
          {around.before.map((b) =>
            found([b.taskId, ...b.via]).map((c, i, all) => (
              <View key={c.taskId} role="listitem">
                <ChainStep c={c} people={people} today={data.today} root={i === 0} line={i < all.length - 1} />
              </View>
            )),
          )}
        </ChainPart>
      ) : null}
      {after.length > 0 ? (
        <ChainPart title={t.m.commitments.chainAfter}>
          {after.map((c, i) => (
            <View key={c.taskId} role="listitem">
              <ChainStep c={c} people={people} today={data.today} root={false} line={i < after.length - 1 || around.more > 0} />
            </View>
          ))}
          {around.more > 0 ? (
            <View role="listitem">
              <Text variant="footnote" tone="muted" style={{ paddingStart: 14 + space[3] + space[2], paddingTop: space[1] }}>
                {pluralise(t.locale, t.m.commitments.moreFurther, around.more)}
              </Text>
            </View>
          ) : null}
        </ChainPart>
      ) : null}
    </>
  );
}

function TeamCommitments() {
  const t = useTheme();
  const router = useRouter();
  const list = useCommitments();
  usePlanLive();
  const params = useLocalSearchParams<{ view?: string }>();
  const tab: Tab = TABS.includes(params.view as Tab) ? (params.view as Tab) : 'chains';

  // A working page: the compact title and what is open, so the list starts higher (UX-62).
  const header = (count?: string, action?: React.ReactNode) => (
    <>
      <PageHeader compact title={t.m.commitments.title} count={count} action={action} />
      {/* On a phone the views are more than a segmented control holds, so they are a menu in the navigation bar. */}
      <View style={{ marginTop: -space[4] }}>
        <Segmented
          label={t.m.commitments.title}
          value={tab}
          segments={TABS.map((v) => ({ value: v, label: v === 'parties' ? t.m.find.byParty.tab : t.m.commitments.tabs[v] }))}
          // Each view is its own entry in the history, so Back returns to the one before.
          onChange={(v) => router.push(`/run/commitments?view=${v}`)}
          views
        />
      </View>
    </>
  );
  if (list.isPending) return <PageSkeleton rows={5} />;
  if (!list.data) return <ErrorState onRetry={() => void list.refetch()} detail={list.error?.message} />;
  const data = list.data;
  const open = data.commitments.filter((c) => !c.kept).length;
  const late = data.commitments.filter((c) => c.overdue).length;
  const atRisk = data.commitments.filter(isAtRisk).length;

  return (
    <View style={{ gap: space[4] }}>
      {header(
        data.commitments.length > 0 ? [pluralise(t.locale, t.m.commitments.openCount, open), late > 0 ? pluralise(t.locale, t.m.commitments.lateCount, late) : null, atRisk > 0 ? pluralise(t.locale, t.m.commitments.riskCount, atRisk) : null].filter(Boolean).join(' · ') : undefined,
        data.commitments.length > 0 ? <ExportCommitments /> : undefined,
      )}
      {/* What a party is owed is in the plan before anyone owns it, so that view is never empty for want of a commitment. */}
      {data.commitments.length === 0 && tab !== 'parties' ? (
        <EmptyState icon={HandshakeIcon} title={t.m.commitments.noneTitle} body={t.m.commitments.noneBody} />
      ) : tab === 'chains' ? (
        <Chains data={data} />
      ) : tab === 'list' ? (
        <AllCommitments data={data} />
      ) : tab === 'parties' ? (
        <ByParty data={data} />
      ) : (
        <PeopleMap data={data} />
      )}
      {/* The project's confidence trend, for the managers only (docs/reports-and-sponsor.md section 5.5), after the view's own answer. */}
      <ProjectTrend />
    </View>
  );
}

function Chains({ data }: { data: CommitmentsData }) {
  const t = useTheme();
  const chains = useMemo(() => mergeChains(data.chains, data.commitments), [data.chains, data.commitments]);
  if (chains.length === 0) return <EmptyState icon={LinkBreakIcon} title={t.m.commitments.noChainsTitle} body={t.m.commitments.noChainsBody} />;
  // The chain holding the most up comes first, and its sentence is the page's answer.
  return (
    <View style={{ gap: space[4] }}>
      {chains.map((chain, i) => (
        <ChainCard key={chain.roots[0]!.taskId} chain={chain} data={data} first={i === 0} />
      ))}
    </View>
  );
}

/**
 * One chain: its sentence, then the commitments as avatars joined in the order they wait on one
 * another, each opening its commitment, and how many more wait further on.
 */
function ChainCard({ chain, data, first }: { chain: MergedChain; data: CommitmentsData; first: boolean }) {
  const t = useTheme();
  const sheet = useTaskSheet();
  const index = new Map(data.commitments.map((c) => [c.taskId, c]));
  const people = new Map(data.people.map((p) => [p.id, p]));
  const drawing = chainDrawing(chain, index, data.myPersonId);
  const nameOf = (id: string) => index.get(id)?.name ?? '';
  const sentence = chainSentence(t.locale, t.m, chain, nameOf);
  const items = drawing.ids.map((id) => {
    const c = index.get(id)!;
    return {
      id,
      name: c.name,
      owner: { name: names(t.locale, c.owners.map((o) => people.get(o.personId)?.name ?? '')) },
      date: dueDayText(t.locale, c.due, c.otherDue, 'short'),
      told: drawing.told.get(id),
    };
  });
  return (
    <Panel label={interpolate(t.m.commitments.chainLabel, { names: taskNames(t.locale, chain.roots.map((r) => nameOf(r.taskId))) })}>
      {/* The app's own sentence, in the interface's direction, whatever the language of the names in it. */}
      <Text variant={first ? 'title2' : 'headline'} level={2} style={{ marginBottom: space[2] }}>
        {sentence}
      </Text>
      <AvatarChain items={items} links={drawing.links} title={sentence} onItemPress={(id) => sheet.open(id)} />
      {chain.more > 0 ? (
        <Text variant="footnote" tone="muted" style={{ marginTop: space[2] }}>
          {pluralise(t.locale, t.m.commitments.moreFurther, chain.more)}
        </Text>
      ) : null}
    </Panel>
  );
}

function AllCommitments({ data }: { data: CommitmentsData }) {
  const t = useTheme();
  const plan = usePlan();
  const { projectRole } = useSession();
  const people = useMemo(() => new Map(data.people.map((p) => [p.id, p])), [data.people]);
  // The list opens on what is at risk while anything is, and on everything otherwise, until the person chooses.
  const state = useFilters('commitments', data.commitments.some(isLateOrAtRisk) ? { ...NO_FILTERS, switches: ['risk'] } : NO_FILTERS);
  const snapshot = plan.data;
  // Read as the work bar reads them, so a part of the bar opens exactly the commitments it counts.
  const dated = projectRole === 'sponsor';
  const facts = useMemo(() => (snapshot ? filterFacts(snapshot, new Set(), { today: data.today, dated }) : null), [snapshot, data.today, dated]);
  const room = useTableRoom();
  if (!snapshot || !facts) return plan.isPending ? <PageSkeleton rows={4} /> : <ErrorState onRetry={() => void plan.refetch()} detail={plan.error?.message} />;
  const { filters } = state;
  const weekStart = snapshot.calendar.workingWeekdays.includes(0) ? 0 : 1;
  const shown = data.commitments
    .filter((c) => keeps(facts.commitment(c), filters, data.today, weekStart))
    .sort(
      filters.switches.includes('risk') || filters.work.some((k) => k === 'late' || k === 'atRisk')
        ? byRisk
        : filters.status === 'done'
          ? (a, b) => b.due.localeCompare(a.due)
          : (a, b) => a.due.localeCompare(b.due) || a.row - b.row,
    );
  return (
    <View style={{ gap: space[3] }}>
      {/* What the view is for; a phone has no line of purpose under a page's title (docs/redesign.md section 4). */}
      {t.layout === 'phone' ? null : (
        <Text variant="footnote" tone="muted">
          {dated ? t.m.commitments.listIntroDated : t.m.commitments.listIntro}
        </Text>
      )}
      <FilterBar
        choices={filterChoices(snapshot, { nobody: false, status: true, group: false })}
        filters={filters}
        onChange={state.set}
        saved={state.saved}
        onSave={state.save}
        onRemove={state.remove}
        shown={shown.length}
        total={data.commitments.length}
      />
      {shown.length === 0 ? (
        <EmptyState icon={FunnelIcon} title={t.m.commitments.noMatchTitle} body={t.m.commitments.noMatchBody} />
      ) : (
        <View onLayout={room.onLayout}>
          <Panel>
            {room.wide ? (
              <CommitmentTable rows={shown} data={data} people={people} />
            ) : (
              <View role="list" aria-label={t.m.commitments.tabs.list}>
                {shown.map((c) => (
                  <View key={c.taskId} role="listitem">
                    <CommitmentRow c={c} people={people} me={data.myPersonId} today={data.today} />
                  </View>
                ))}
              </View>
            )}
          </Panel>
        </View>
      )}
    </View>
  );
}

/**
 * Each organisation's two sides, as a client sees them on their own page: what they owe us (work
 * their people own) and what we owe them, which is every task of the plan owed to them (`owedTo`): a
 * date nobody is assigned to is owed all the same, and its row says that no one owns it yet. Shared by
 * By party and the party page.
 */
export function PartySides({ data, partyId, level = 3 }: { data: CommitmentsData; partyId: string; level?: 2 | 3 }) {
  const t = useTheme();
  const people = useMemo(() => new Map(data.people.map((p) => [p.id, p])), [data.people]);
  const byDue = (a: Commitment, b: Commitment) => Number(a.kept) - Number(b.kept) || a.due.localeCompare(b.due) || a.row - b.row;
  const theyOwe = data.commitments.filter((c) => c.owners.some((o) => people.get(o.personId)?.partyId === partyId)).sort(byDue);
  const weOwe = data.commitments.filter((c) => c.owedToPartyId === partyId && !theyOwe.includes(c)).sort(byDue);
  const plan = usePlan();
  const unowned = owedTo(plan.data?.tasks ?? [], partyId).all.filter((x) => x.assignees.length === 0);
  const p = t.m.find.party;
  const party = data.parties.find((x) => x.id === partyId)?.name ?? '';
  return (
    <>
      {[
        { title: p.theyOwe, rows: theyOwe, unowned: [], none: interpolate(t.m.commitments.partyNothing.owes, { party }) },
        { title: p.weOwe, rows: weOwe, unowned, none: interpolate(t.m.commitments.partyNothing.owed, { party }) },
      ].map((side) => (
        <View key={side.title} style={{ gap: space[1] }}>
          <Text variant="headline" level={level}>
            {side.title}
          </Text>
          {side.rows.length + side.unowned.length === 0 ? (
            <Text variant="footnote" tone="muted" autoDirection style={{ paddingVertical: space[1] }}>
              {side.none}
            </Text>
          ) : (
            <View role="list" aria-label={side.title}>
              {side.rows.map((c) => (
                <View key={c.taskId} role="listitem">
                  <CommitmentRow c={c} people={people} me={data.myPersonId} today={data.today} />
                </View>
              ))}
              {side.unowned.map((task) => (
                <View key={task.id} role="listitem">
                  <UnownedRow task={task} snapshot={plan.data!} />
                </View>
              ))}
            </View>
          )}
        </View>
      ))}
    </>
  );
}

/** Something owed that nobody is assigned to: its name, its dates and that no one owns it yet; opens the task, where someone is assigned. */
function UnownedRow({ task, snapshot }: { task: PlanTask; snapshot: PlanSnapshot }) {
  const t = useTheme();
  const sheet = useTaskSheet();
  return (
    <Press
      role="button"
      onPress={() => sheet.open(task.id)}
      ring="inner"
      style={({ hovered }) => ({
        gap: 2,
        paddingVertical: space[2],
        paddingHorizontal: space[2],
        borderRadius: radius.s,
        minHeight: 52,
        backgroundColor: hovered ? t.c.glassHover : 'transparent',
      })}
    >
      <Text variant="body" weight="500" autoDirection numberOfLines={2}>
        {task.name}
      </Text>
      <DetailLine numberOfLines={1} parts={[task.status !== 'done' && t.m.commitments.noOneOwns, ...taskDates(t.locale, t.m, snapshot, task)]} />
    </Press>
  );
}

/** Commitments by party (UX-18): every organisation outside the team, with a way to its page. */
function ByParty({ data }: { data: CommitmentsData }) {
  const t = useTheme();
  const router = useRouter();
  const partyOf = new Map(data.people.map((p) => [p.id, p.partyId]));
  const plan = usePlan();
  const outside = data.parties.filter(
    (party) => party.kind !== 'internal' && (data.commitments.some((c) => c.owners.some((o) => partyOf.get(o.personId) === party.id)) || owedTo(plan.data?.tasks ?? [], party.id).all.length > 0),
  );
  if (outside.length === 0) return <EmptyState icon={BuildingsIcon} title={t.m.find.byParty.tab} body={t.m.find.byParty.none} />;
  return (
    <View style={{ gap: space[3] }}>
      <Text variant="footnote" tone="muted">
        {t.m.find.byParty.intro}
      </Text>
      {outside.map((party) => (
        <Panel key={party.id} label={party.name}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], flexWrap: 'wrap' }}>
            <View style={{ flex: 1, minWidth: 200, gap: 2 }}>
              <Text variant="headline" level={2} autoDirection>
                {party.name}
              </Text>
              <Text variant="footnote" tone="muted">
                {t.m.partyKinds[party.kind]}
              </Text>
            </View>
            <Button
              label={interpolate(t.m.find.party.open, { party: party.name })}
              variant="quiet"
              size="small"
              icon={ArrowRightIcon}
              iconEnd
              iconDirectional
              onPress={() => router.push(`/plan/team/${party.id}`)}
            />
          </View>
          <PartySides data={data} partyId={party.id} />
        </Panel>
      ))}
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
                <PersonButton
                  personId={p.id}
                  ring="inner"
                  style={({ hovered }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space[3],
                    minHeight: 44,
                    marginHorizontal: -space[2],
                    paddingHorizontal: space[2],
                    borderRadius: radius.s,
                    backgroundColor: hovered ? t.c.glassHover : 'transparent',
                  })}
                >
                  <Avatar name={p.name} size={36} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text variant="body" weight="600" numberOfLines={1} autoDirection>
                      {p.name}
                    </Text>
                    <Text variant="footnote" tone="muted" numberOfLines={1} autoDirection>
                      {[p.roleTitle, p.partyName].filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                </PersonButton>
                <Text variant="footnote">
                  {[pluralise(t.locale, t.m.commitments.owes, l.owes.length), l.late > 0 ? pluralise(t.locale, t.m.commitments.lateCount, l.late) : null, l.atRisk > 0 ? pluralise(t.locale, t.m.commitments.riskCount, l.atRisk) : null].filter(Boolean).join(' · ')}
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
  const { commitments, myPersonId, links } = party.data;
  const linked = linksBetween(commitments, links);
  const partyName = party.data.partyName ?? t.m.commitments.yourSide;
  return (
    <View style={{ gap: space[4] }}>
      <PageHeader title={t.m.commitments.title} subtitle={t.m.commitments.partySubtitle} action={commitments.length > 0 ? <ExportCommitments /> : undefined} />
      {commitments.length === 0 ? (
        <EmptyState icon={HandshakeIcon} title={t.m.commitments.partyEmptyTitle} body={t.m.commitments.partyEmptyBody} />
      ) : (
        // All three groups always show, as the subtitle promises; an empty one says so in words.
        RELATIONS.map((relation) => {
          const rows = commitments.filter((c) => c.relation === relation);
          return (
            <View key={relation} style={{ gap: space[2] }}>
              <Text variant="headline" level={2} style={{ paddingHorizontal: space[1] }}>
                {t.m.commitments.partyGroups[relation]}
              </Text>
              <Panel>
                {rows.length === 0 ? (
                  <Text variant="footnote" tone="muted" autoDirection style={{ paddingVertical: space[2], paddingHorizontal: space[2] }}>
                    {interpolate(t.m.commitments.partyNothing[relation], { party: partyName })}
                  </Text>
                ) : (
                  <View role="list" aria-label={t.m.commitments.partyGroups[relation]} style={{ gap: space[2] }}>
                    {rows.map((c) => (
                      <View key={c.taskId} role="listitem">
                        <PartyRow c={c} rows={commitments} myPersonId={myPersonId} links={linked.get(c.taskId)} today={party.data.today} managerName={party.data.managerName} />
                      </View>
                    ))}
                  </View>
                )}
              </Panel>
            </View>
          );
        })
      )}
    </View>
  );
}

/**
 * How a party commitment waits on others on the page, and what it holds up. What it waits on from
 * the reader's own side is named as theirs, so the client's late review and our late design work
 * read as one story, with both sides of the delay in view.
 */
function LinkLines({ waitsOn, holdsUp }: { /** Without what the sentence above already names. */ waitsOn: LinkedRow[]; holdsUp: LinkedRow[] }) {
  const t = useTheme();
  const items = (rows: LinkedRow[]) => joinList(t.locale, rows.map((r) => linkItem(t.m, t.locale, r)));
  const yours = waitsOn.filter((r) => r.yours);
  const others = waitsOn.filter((r) => !r.yours);
  const lines = [
    others.length > 0 ? interpolate(t.m.commitments.linkWaitsOn, { items: items(others) }) : null,
    yours.length > 0 ? interpolate(t.m.commitments.linkWaitsOnYours, { items: items(yours) }) : null,
    holdsUp.length > 0 ? interpolate(t.m.commitments.linkHoldsUp, { items: items(holdsUp) }) : null,
  ].filter((l): l is string => l !== null);
  return (
    <>
      {lines.map((line) => (
        <Text key={line} variant="footnote" tone="muted" autoDirection>
          {line}
        </Text>
      ))}
    </>
  );
}

function PartyRow({
  c,
  rows,
  myPersonId,
  links,
  today,
  managerName,
}: {
  c: PartyCommitment;
  /** Every row of the page, by which their own side's earlier work is told from the project team's. */
  rows: readonly PartyCommitment[];
  myPersonId: string | null;
  links?: RowLinks;
  today: string;
  /** The project manager, named in the thank-you and beside "What would help?" so the guest knows who reads it (UX-57). */
  managerName: string | null;
}) {
  const t = useTheme();
  const mine = myPersonId ? c.owners.find((o) => o.personId === myPersonId) : undefined;
  const owners = names(t.locale, c.owners.map((o) => o.name));
  // Their own side's work that earlier work holds up is told as waiting, with nothing asked of them.
  const waits = c.relation === 'owes' && heldUp(c, today);
  const whoWaits = waitsOnItSentence(t.locale, c);
  const delivered = c.delivered ? deliveredToYouText(t.locale, c.delivered, today) : null;
  return (
    <View style={{ gap: space[2], paddingVertical: space[2], paddingHorizontal: space[2] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' }}>
        <Text variant="body" weight="600" autoDirection style={{ flexShrink: 1 }}>
          {c.name}
        </Text>
        {c.kept ? <Tag label={doneText(t.locale, c.doneOn, 'medium')} /> : c.overdue ? <Tag label={t.m.commitments.overdue} /> : null}
      </View>
      <DetailLine
        parts={[
          owners,
          c.due ? { text: partyDate(t.m, t.locale, { due: c.due, agreed: c.agreed, otherDue: c.otherDue }), late: c.overdue } : null,
          interpolate(t.m.commitments.percentDone, { percent: formatPercent(t.locale, c.percentComplete / 100) }),
        ]}
      />
      {delivered ? (
        <Text variant="footnote" autoDirection testID="party-delivered">
          {delivered}
        </Text>
      ) : null}
      {waits ? (
        <Text variant="footnote" autoDirection>
          {waitingSentence(t.m, t.locale, c, rows)}
        </Text>
      ) : null}
      {links ? <LinkLines waitsOn={waitsOnBesides(c, links, today)} holdsUp={links.holdsUp} /> : null}
      {whoWaits ? (
        <Text variant="footnote" tone="muted" autoDirection>
          {whoWaits}
        </Text>
      ) : null}
      {mine && !c.kept && !c.delivered && !waits ? (
        <CheckIn
          target={{
            taskId: c.taskId,
            name: c.name,
            due: c.due,
            otherDue: c.otherDue,
            percentComplete: c.percentComplete,
            milestone: false,
            personId: mine.personId,
            personName: mine.name,
            confidence: mine.confidence,
            self: true,
            checkedOn: mine.checkedOn,
            overdue: c.overdue,
            expectedOn: mine.expectedOn,
            today,
            note: mine.note,
          }}
          managerName={managerName}
          showName={false}
          askWhatHelps
        />
      ) : null}
    </View>
  );
}
