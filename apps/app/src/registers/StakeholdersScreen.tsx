/**
 * Plan → Stakeholders (docs/spaces-and-registers.md sections 3.3, 6.3, 6.8 and 12): the stakeholder
 * register, for the managers and, through the shared view, the sponsor; and the communication plan.
 * The register opens on who must be managed closely, by name, with the stakeholder map; the managers
 * also read how many of them are less engaged than needed, the assessments and the ratings of our own
 * side's people, who are "Not on the map" until a manager rates them. The communication plan opens on
 * the next message and the next eight weeks as lanes by audience, with how many regular messages and
 * notices there are, which have no timing yet and which party nothing reaches.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import type { QuarterKey } from '@almodeer/charts';
import { messageCounts, messageRhythm, regularMessages } from '@almodeer/domain';
import { communicationSentence, detailLine, formatDate, interpolate, nextMessageTitle, stakeholdersSentence } from '@almodeer/i18n';
import { usePeople } from '../screens/hooks';
import { useSession } from '../state/session';
import { useTheme } from '../theme/ThemeProvider';
import { Button, ErrorState, PageSkeleton } from '../ui';
import { PlusIcon } from '../ui/icons';
import { Lanes, StakeholderMap, type Lane, type MapPerson } from '../visuals';
import { audienceOf, datedMessages, lessEngaged, messageLanes, stakeholderGroups, stakeholderName, unreachedParties } from './compute';
import { useMessageDates, useMessages, useRegisterReach, useStakeholders, type Item, type StakeholderRow } from './data';
import { ExportSheet } from './ExportSheet';
import { FullTable, type FullColumn } from './FullTable';
import { MessageForm, MessageSheet } from './MessageSheet';
import { AnswerCard, DraftsGroup, RegisterShell, RowsGroup } from './Page';
import { RegisterGaps } from './GapCheckList';
import { UndatedList } from './Undated';
import { StakeholderForm, StakeholderSheet } from './StakeholderSheet';
import { viewFrom, viewHref, viewsOffered } from './views';
import { personWord } from './words';

function RegisterView({ manages }: { manages: boolean }) {
  const t = useTheme();
  const w = { m: t.m, locale: t.locale };
  const p = t.m.registerPages;
  const s = p.stakeholders;
  const router = useRouter();
  const params = useLocalSearchParams<{ entry?: string }>();
  const list = useStakeholders();
  const messages = useMessages();
  const [quarter, setQuarter] = useState<QuarterKey | null>(null);
  const [table, setTable] = useState(false);
  const [exporting, setExporting] = useState(false);
  if (list.isPending) return <PageSkeleton rows={3} />;
  if (!list.data) return <ErrorState message={p.loadError} onRetry={() => void list.refetch()} detail={list.error?.message} />;
  const rows = list.data.rows;
  const g = stakeholderGroups(rows, manages);
  const sentence = stakeholdersSentence(w, { placed: g.placed.length, closely: g.closely.map(stakeholderName), lessEngaged: g.lessEngaged });
  const people: MapPerson[] = g.placed.map((x) => ({ id: x.id, name: stakeholderName(x), influence: x.influence!, interest: x.interest!, quarter: x.quarter!, lessEngaged: manages && lessEngaged(x) }));
  const open = (id: string) => router.setParams({ entry: id });
  const quarterOf = (x: StakeholderRow) => (x.quarter ? s.quarters[x.quarter] : null);
  const rowOf = (x: StakeholderRow) => ({
    id: x.id,
    title: stakeholderName(x),
    subtitle: detailLine(t.locale, [x.partyName, x.role, quarterOf(x)]),
    flag: manages && lessEngaged(x) ? s.lessEngagedMark : null,
  });
  const listed = (quarter ? g.placed.filter((x) => x.quarter === quarter) : g.placed).map(rowOf);
  const reach = (x: StakeholderRow) => (messages.data?.items ?? []).filter((i) => i.audiencePartyId === x.partyId || (x.person && i.named.some((n) => n.id === x.person!.id))).map((i) => i.what);
  const level = (l: StakeholderRow['influence']) => (l ? t.m.plans.levels[l] : '');
  const c = p.columns;
  const columns: FullColumn<StakeholderRow>[] = [
    { key: 'person', label: c.person, text: stakeholderName },
    { key: 'organisation', label: c.organisation, text: (x) => x.partyName },
    { key: 'role', label: c.role, text: (x) => x.role ?? '' },
    { key: 'influence', label: c.influence, text: (x) => level(x.influence) },
    { key: 'interest', label: c.interest, text: (x) => level(x.interest) },
    { key: 'quarter', label: c.quarter, text: (x) => quarterOf(x) ?? '' },
    { key: 'owner', label: c.relationshipOwner, text: (x) => (x.relationshipOwner ? personWord(w, x.relationshipOwner) : '') },
    { key: 'messages', label: c.messages, text: (x) => reach(x).join(', ') },
    ...(manages
      ? ([
          { key: 'attitude', label: c.attitude, text: (x) => (x.assessment ? s.attitudes[x.assessment.attitude] : '') },
          { key: 'now', label: c.engagementNow, text: (x) => level(x.assessment?.engagementNow ?? null) },
          { key: 'wanted', label: c.engagementWanted, text: (x) => level(x.assessment?.engagementWanted ?? null) },
          { key: 'needs', label: c.needs, text: (x) => x.assessment?.needs ?? '' },
          { key: 'approach', label: c.approach, text: (x) => x.assessment?.approach ?? '' },
          { key: 'assessed', label: c.assessed, text: (x) => (x.assessment ? interpolate(s.assessedBy, { name: x.assessment.assessedBy, date: formatDate(t.locale, x.assessment.assessedOn) }) : '') },
        ] satisfies FullColumn<StakeholderRow>[])
      : []),
  ];
  return (
    <>
      <AnswerCard sentence={sentence} note={rows.length === 0 ? s.noRows : manages ? s.managersOnly : undefined} onTable={rows.length ? () => setTable(true) : undefined} onExport={rows.length ? () => setExporting(true) : undefined} testID="register-answer">
        {people.length > 0 ? (
          <StakeholderMap people={people} title={sentence} summary={people.map((x) => interpolate(s.person, { name: x.name, quarter: s.quarters[x.quarter] })).join('; ')} onPersonPress={open} onQuarterPress={(q) => setQuarter(q)} />
        ) : null}
      </AnswerCard>
      {quarter ? (
        <View style={{ alignItems: 'flex-start' }}>
          <Button label={p.showAll} variant="quiet" size="small" onPress={() => setQuarter(null)} />
        </View>
      ) : null}
      <RowsGroup label={p.names.stakeholders} rows={listed} onOpen={open} />
      {g.notOnMap.length > 0 ? <RowsGroup title={manages ? `${s.notOnMap} · ${s.notOnMapHow}` : s.notOnMap} label={s.notOnMap} rows={g.notOnMap.map(rowOf)} onOpen={open} /> : null}
      {manages ? (
        <DraftsGroup table="stakeholder" drafts={list.data.drafts.map((d) => ({ id: d.id, version: d.version, title: stakeholderName(d), subtitle: d.partyName, byDeputy: d.origin === 'deputy' }))} onOpen={open} />
      ) : null}
      <FullTable open={table} onClose={() => setTable(false)} title={interpolate(p.fullTableOf, { name: p.names.stakeholders })} columns={columns} rows={rows} rowKey={(x) => x.id} onRow={(x) => (setTable(false), open(x.id))} />
      <ExportSheet open={exporting} register="stakeholders" onClose={() => setExporting(false)} />
      <StakeholderSheet id={params.entry ?? null} rows={[...rows, ...list.data.drafts]} manages={manages} messages={messages.data?.items ?? []} onClose={() => router.setParams({ entry: undefined })} />
    </>
  );
}

function CommunicationView({ manages }: { manages: boolean }) {
  const t = useTheme();
  const { projectRole } = useSession();
  const w = { m: t.m, locale: t.locale };
  const p = t.m.registerPages;
  const cp = p.communication;
  const router = useRouter();
  const params = useLocalSearchParams<{ entry?: string }>();
  const messages = useMessages();
  const dates = useMessageDates();
  const people = usePeople();
  const [table, setTable] = useState(false);
  const [exporting, setExporting] = useState(false);
  /** The party nothing reaches yet that a message is being added for. */
  const [reaching, setReaching] = useState<string | null>(null);
  if (messages.isPending || (manages && dates.isPending)) return <PageSkeleton rows={3} />;
  if (!messages.data) return <ErrorState message={p.loadError} onRetry={() => void messages.refetch()} detail={messages.error?.message} />;
  const items = messages.data.items;
  const known = dates.data?.managed ? dates.data.dates : null;
  const parties = (people.data?.parties ?? []).map((x) => ({ id: x.id, name: x.name, ourSide: x.kind === 'internal' || x.kind === 'sponsor' }));
  // A team member reads only the messages they own or are named in, so who the plan misses is not theirs to say.
  const readsAll = projectRole !== 'team';
  const sentence = communicationSentence(w, { ...(known ? messageCounts(items, known) : { total: items.length, notices: null, unscheduled: 0 }), unreached: readsAll ? unreachedParties(items, parties) : [] });
  const dated = known ? datedMessages(items, known) : [];
  const first = dated[0];
  const title = known ? nextMessageTitle(w, first ? { what: first.item.what, audience: audienceOf(first.item), on: first.on, kind: first.item.kind } : null, regularMessages(items)) : sentence;
  // Messages with neither a date nor a rhythm (a notice on an event) are listed beside the lanes; one with a rhythm is scheduled.
  const undated = known ? items.filter((i) => !known[i.id]?.nextOn && messageRhythm(i.frequency) === null) : [];
  const lanes: Lane[] = messageLanes(dated).map((l) => ({
    key: l.key,
    label: l.key || cp.noAudience,
    marks: l.marks.map((m) => {
      const item = items.find((i) => i.id === m.id)!;
      return { id: m.id, on: m.on, what: item.what, name: interpolate(cp.mark, { what: item.what, audience: l.key || cp.noAudience, date: formatDate(t.locale, m.on, 'long') }) };
    }),
  }));
  const open = (id: string) => router.setParams({ entry: id });
  const nextOf = (i: Item) => known?.[i.id]?.nextOn ?? null;
  const rowOf = (i: Item) => ({
    id: i.id,
    title: i.what,
    subtitle: detailLine(t.locale, [audienceOf(i) || cp.noAudience, i.frequency, i.owner ? personWord(w, i.owner) : null, nextOf(i) ? formatDate(t.locale, nextOf(i)!) : null]),
    flag: known?.[i.id]?.notice ? cp.notice : null,
  });
  const ordered = [...items].sort((a, b) => (nextOf(a) ?? '9999').localeCompare(nextOf(b) ?? '9999'));
  const c = p.columns;
  const columns: FullColumn<Item>[] = [
    { key: 'what', label: c.what, text: (i) => i.what },
    { key: 'audience', label: c.audience, text: audienceOf },
    { key: 'purpose', label: c.purpose, text: (i) => i.purpose ?? '' },
    { key: 'frequency', label: c.frequency, text: (i) => i.frequency ?? '' },
    { key: 'channel', label: c.channel, text: (i) => i.channel ?? '' },
    { key: 'owner', label: c.owner, text: (i) => (i.owner ? personWord(w, i.owner) : '') },
    { key: 'kind', label: c.messageKind, text: (i) => [i.kind ? cp.kinds[i.kind] : '', known?.[i.id]?.notice ? cp.notice : ''].filter(Boolean).join(' · ') },
    { key: 'language', label: c.language, text: (i) => (i.language ? cp.languages[i.language] : '') },
    { key: 'obligation', label: c.obligation, text: (i) => i.obligation ?? '' },
    { key: 'next', label: c.nextDate, text: (i) => (nextOf(i) ? formatDate(t.locale, nextOf(i)!) : ''), compare: (a, b) => (nextOf(a) ?? '9999').localeCompare(nextOf(b) ?? '9999') },
  ];
  return (
    <>
      <AnswerCard sentence={title} note={known ? sentence : undefined} onTable={items.length ? () => setTable(true) : undefined} onExport={items.length ? () => setExporting(true) : undefined} testID="register-answer">
        {lanes.length > 0 && known ? <Lanes lanes={lanes} today={dates.data!.today ?? ''} title={title} summary={sentence} onMarkPress={open} /> : null}
        <UndatedList heading={cp.noDate} items={undated.map((i) => ({ id: i.id, label: detailLine(t.locale, [i.what, audienceOf(i) || cp.noAudience, i.frequency]) }))} onOpen={open} />
      </AnswerCard>
      <RowsGroup label={p.names.communication} rows={ordered.map(rowOf)} onOpen={open} />
      {manages ? <RegisterGaps register="communication" onFix={(f) => f.target.kind === 'party' && setReaching(f.target.id)} /> : null}
      {manages ? (
        <DraftsGroup table="communication_item" drafts={messages.data.drafts.map((d) => ({ id: d.id, version: d.version, title: d.what, subtitle: audienceOf(d) || null, byDeputy: d.origin === 'deputy' }))} onOpen={open} />
      ) : null}
      <FullTable open={table} onClose={() => setTable(false)} title={interpolate(p.fullTableOf, { name: p.names.communication })} columns={columns} rows={ordered} rowKey={(i) => i.id} onRow={(i) => (setTable(false), open(i.id))} />
      <ExportSheet open={exporting} register="communication" onClose={() => setExporting(false)} />
      {reaching ? <MessageForm partyId={reaching} onClose={() => setReaching(null)} /> : null}
      <MessageSheet id={params.entry ?? null} items={[...items, ...messages.data.drafts]} dates={dates.data ?? null} manages={manages} onClose={() => router.setParams({ entry: undefined })} />
    </>
  );
}

export default function StakeholdersScreen() {
  const t = useTheme();
  const p = t.m.registerPages;
  const router = useRouter();
  const params = useLocalSearchParams<{ view?: string }>();
  const { projectRole } = useSession();
  const reach = useRegisterReach();
  const [adding, setAdding] = useState(false);
  const offered = viewsOffered('stakeholders', projectRole, reach.data?.views ?? null);
  const view = viewFrom('stakeholders', params.view, offered);
  const manages = projectRole === 'manager' || projectRole === 'co_manager';
  if (reach.isLoading) return <PageSkeleton rows={4} />;
  if (!view) return <Redirect href={'/plan' as Href} />;
  const name = view === 'register' ? p.names.stakeholders : p.names.communication;
  return (
    <RegisterShell
      title={p.pages.stakeholders}
      register={name}
      views={offered.map((v) => ({ value: v, label: p.views[v] }))}
      view={view}
      onView={(v) => router.push(viewHref('stakeholders', v, offered) as Href)}
      main={manages ? { label: view === 'register' ? p.add.stakeholder : p.add.message, icon: PlusIcon, onPress: () => setAdding(true) } : undefined}
    >
      {view === 'register' ? <RegisterView manages={manages} /> : <CommunicationView manages={manages} />}
      {adding && view === 'register' ? <StakeholderForm onClose={() => setAdding(false)} /> : null}
      {adding && view === 'communication' ? <MessageForm onClose={() => setAdding(false)} /> : null}
    </RegisterShell>
  );
}
