import { useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { formatNumber, type StakeholderPageWords } from '@almodeer/i18n';
import { BackTo, FullTable, Loading, Menu, NotLoaded, Nothing, Tool, useInFrame, useLook, Views, Words, Workbench } from '../kit';
import type { Column } from '../kit/parts/contract';
import { own } from '../knowledge/words';
import { usePageViews, type Item, type StakeholderRow } from '../registers/data';
import { ExportOf } from '../registers/log/ExportOf';
import { NothingYours } from '../shell/NoPage';
import { useSession } from '../state/session';
import { DotsThreeIcon } from '../ui/icons';
import { partOf } from './People';
import { useStakeholderWords, useStakes, type StakesRead } from './useStakes';
import { reaching } from './view';
import { audienceName, nameOf, oftenOf } from './words';

type Table = 'people' | 'messages';
const PAGE = '/plan/stakeholders';

/** Everyone with a stake, or every message of the communication plan, in one table: for reading across and for taking it out as a file. */
export default function TablePage() {
  const { m } = useLook();
  const { view } = useLocalSearchParams<{ view?: string }>();
  const views = usePageViews('stakeholders');
  const { read, error, retry } = useStakes();
  const plan = { words: m.nav.spaces.plan, href: '/plan' };
  if (!views.offered.length && !views.waits && !views.failed) return <NothingYours name={m.nav.team} back={plan} />;
  if (!read) return <Framed>{error ? <NotLoaded error={error} onRetry={retry} /> : <Loading blocks={[{ kind: 'rows', count: 8 }]} />}</Framed>;
  // Whoever reads only the messages that name them has one table.
  const offered = (['people', 'messages'] as const).filter((id) => read.manages || read[id].length);
  const at = offered.find((id) => id === view) ?? offered[0];
  if (!at) return <NothingYours name={m.nav.team} back={plan} />;
  return <Shown read={read} at={at} offered={offered} />;
}

function Framed({ at = 'people', offered = [], count, onExport, children }: { at?: Table; offered?: readonly Table[]; count?: string; onExport?: () => void; children: ReactNode }) {
  const { m } = useLook();
  const router = useRouter();
  const w = useStakeholderWords('');
  // The page is named after what it lists.
  const stakeholders = m.registerPages.pages.stakeholders;
  const name = at === 'people' ? stakeholders : m.registerPages.names.communication;
  const back = { words: stakeholders, href: PAGE };
  useInFrame({ name, back });
  const choose = (id: Table) => router.setParams({ view: id === 'people' ? undefined : id });
  return (
    <Workbench
      name={name}
      {...(count ? { count } : null)}
      back={<BackTo {...back} />}
      views={offered.length > 1 ? <Views at="line" label={w.views.label} of={offered.map((id) => ({ id, words: w.views[id] }))} shown={at} onShow={choose} /> : undefined}
      end={onExport ? <Menu label={w.views.more} groups={[[{ words: w.export, onPress: onExport }]]} button={(way) => <Tool icon={DotsThreeIcon} label={w.views.more} {...way} />} /> : null}
      flow={!count}
    >
      {children}
    </Workbench>
  );
}

const Cell = ({ children, record = false }: { children: string; record?: boolean }) => (
  <Words as="note" balance={false} {...(record ? { record: 'longer' as const } : null)}>
    {children}
  </Words>
);
const typed = (said: string | null | undefined) => (said ? <Cell record>{said}</Cell> : '');

function Shown({ read, at, offered }: { read: StakesRead; at: Table; offered: readonly Table[] }) {
  const { locale, m } = useLook();
  const { project } = useSession();
  const router = useRouter();
  const w = useStakeholderWords(read.today);
  const [exporting, setExporting] = useState(false);
  const people = usePeopleColumns(read, w);
  const messages = useMessageColumns(read, w);
  const n = read[at].length;
  // When it goes out next and who sends it: the two a person looks for on a phone. Whoever doesn't run the project is told no day.
  const next = (i: Item) => {
    const on = read.manages ? read.nextOf(i) : null;
    return on && w.day(on);
  };
  const open = ({ id }: { id: string }) => router.push(`${PAGE}?entry=${id}` as Href);
  const note = (said: (string | null | undefined)[], tone: 'ink' | 'mute' = 'mute') => {
    const line = said.filter(Boolean).join(' · ');
    return line ? (
      <Words as="note" tone={tone}>
        {line}
      </Words>
    ) : null;
  };
  return (
    <>
      <Framed at={at} offered={offered} {...(n ? { count: formatNumber(locale, n), onExport: () => setExporting(true) } : null)}>
        {!n ? (
          <Nothing words={project?.archivedOn ? w.noneEver[at] : at === 'people' ? w.empty : w.noMessages} />
        ) : at === 'people' ? (
          <FullTable label={w.views.people} columns={people} rows={read.people} idOf={(r) => r.id} onOpen={open} beyond={w.beyondOf} entry={(r) => ({ note: note([own(locale, r.partyName), r.quarter ? w.ways[r.quarter] : null]) })} />
        ) : (
          <FullTable
            label={w.views.messages}
            columns={messages}
            rows={read.messages}
            idOf={(i) => i.id}
            onOpen={open}
            beyond={w.beyondOf}
            entry={(i) => ({
              note: (
                <View style={{ flexBasis: '100%' }}>
                  {note([next(i), own(locale, i.owner?.name ?? '')], 'ink')}
                  {note([own(locale, audienceName(i) ?? ''), oftenOf(locale, m, i.frequency)])}
                </View>
              ),
            })}
          />
        )}
      </Framed>
      <ExportOf open={exporting} register={at === 'people' ? 'stakeholders' : 'communication'} name={m.registerPages.names[at === 'people' ? 'stakeholders' : 'communication']} onClose={() => setExporting(false)} />
    </>
  );
}

function usePeopleColumns(read: StakesRead, w: StakeholderPageWords): Column<StakeholderRow>[] {
  const { locale, m } = useLook();
  return useMemo(() => {
    const c = m.registerPages.columns;
    const { attitudes } = m.registerPages.stakeholders;
    const level = (l: StakeholderRow['influence'] | undefined) => (l ? m.plans.levels[l] : '');
    const rank = (l: StakeholderRow['influence']) => (l ? { low: 1, medium: 2, high: 3 }[l] : null);
    const list = (of: readonly string[]) => of.join(locale === 'ar' ? '، ' : ', ');
    return [
      { id: 'person', title: c.person, width: 'rest', cell: nameOf, sort: nameOf },
      { id: 'party', title: c.organisation, width: 180, cell: (r) => typed(r.partyName), sort: (r) => r.partyName },
      { id: 'part', title: c.role, width: 180, cell: (r) => typed(partOf(read, r)), sort: (r) => partOf(read, r) },
      { id: 'influence', title: c.influence, width: 104, cell: (r) => level(r.influence), sort: (r) => rank(r.influence) },
      { id: 'interest', title: c.interest, width: 104, cell: (r) => level(r.interest), sort: (r) => rank(r.interest) },
      { id: 'way', title: w.columns.way, width: 180, cell: (r) => (r.quarter ? w.ways[r.quarter] : ''), sort: (r) => r.quarter },
      { id: 'owner', title: c.relationshipOwner, width: 160, cell: (r) => typed(r.relationshipOwner?.name), sort: (r) => r.relationshipOwner?.name ?? null },
      { id: 'messages', title: c.messages, width: 240, cell: (r) => typed(list(reaching(r, read.messages).map((i) => i.what))) },
      ...(read.manages
        ? ([
            { id: 'attitude', title: c.attitude, width: 120, cell: (r) => (r.assessment ? attitudes[r.assessment.attitude] : ''), sort: (r) => r.assessment?.attitude ?? null },
            { id: 'now', title: c.engagementNow, width: 130, cell: (r) => level(r.assessment?.engagementNow) },
            { id: 'wanted', title: c.engagementWanted, width: 130, cell: (r) => level(r.assessment?.engagementWanted) },
            { id: 'needs', title: c.needs, width: 220, cell: (r) => typed(r.assessment?.needs) },
            { id: 'approach', title: c.approach, width: 220, cell: (r) => typed(r.assessment?.approach) },
            { id: 'assessed', title: c.assessed, width: 190, cell: (r) => (r.assessment ? <Cell>{w.writtenOf(r.assessment.assessedBy, r.assessment.assessedOn)}</Cell> : ''), sort: (r) => r.assessment?.assessedOn ?? null },
          ] satisfies Column<StakeholderRow>[])
        : []),
    ];
  }, [read, w, locale, m]);
}

function useMessageColumns(read: StakesRead, w: StakeholderPageWords): Column<Item>[] {
  const { locale, m } = useLook();
  return useMemo(() => {
    const c = m.registerPages.columns;
    const { kinds, languages } = m.registerPages.communication;
    const next = (i: Item) => read.nextOf(i);
    return [
      { id: 'what', title: c.what, width: 'rest', cell: (i) => i.what, sort: (i) => i.what },
      { id: 'audience', title: c.audience, width: 180, cell: (i) => typed(audienceName(i)), sort: audienceName },
      { id: 'often', title: c.frequency, width: 170, cell: (i) => (i.frequency ? <Cell>{oftenOf(locale, m, i.frequency)!}</Cell> : ''), sort: (i) => i.frequency },
      ...(read.manages ? ([{ id: 'next', title: c.nextDate, width: 120, end: true, cell: (i) => (next(i) ? w.day(next(i)!) : ''), sort: next }] satisfies Column<Item>[]) : []),
      { id: 'owner', title: c.owner, width: 150, cell: (i) => typed(i.owner?.name), sort: (i) => i.owner?.name ?? null },
      { id: 'kind', title: c.messageKind, width: 110, cell: (i) => (i.kind ? kinds[i.kind] : ''), sort: (i) => i.kind },
      { id: 'purpose', title: c.purpose, width: 220, cell: (i) => typed(i.purpose) },
      { id: 'channel', title: c.channel, width: 140, cell: (i) => typed(i.channel) },
      { id: 'language', title: c.language, width: 110, cell: (i) => (i.language ? languages[i.language] : ''), sort: (i) => i.language },
      { id: 'duty', title: c.obligation, width: 220, cell: (i) => typed([i.obligation, read.clauseOf(i)].filter(Boolean).join(' · ')) },
      { id: 'sharing', title: c.sharing, width: 170, cell: (i) => <Cell>{m.registerPages.sharing[i.sharing]}</Cell>, sort: (i) => i.sharing },
    ];
  }, [read, w, locale, m]);
}
