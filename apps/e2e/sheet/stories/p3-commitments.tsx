import { useState, type ReactNode } from 'react';
import { commitmentPageWords } from '@almodeer/i18n';
import { CommitmentsView, type CommitmentsTab } from '@/commitments/page/CommitmentsView';
import { FilterPanel } from '@/commitments/page/FilterPanel';
import { PartyView } from '@/commitments/page/PartyView';
import { Say } from '@/commitments/page/Say';
import { SayHow } from '@/commitments/page/SayHow';
import { SayWhen } from '@/commitments/page/SayWhen';
import { TrendPanel, type TrendPanelProps } from '@/commitments/page/TrendPanel';
import { piecesOf, standing, type Shown } from '@/commitments/page/view';
import type { OwnCommitment, PartyData } from '@/commitments/data';
import { oweRows } from '@/commitments/party';
import { Loading, Nothing, NotLoaded, useLook, Workbench } from '@/kit';
import { activeCount, filterNames, NO_FILTERS, type Filters } from '@/tasks/filters';
import { useSay, type Stories } from '../story';
import { useAsksOf } from './p3Asks';
import { inFrame } from './p3Frame';
import { CHECKINS, commitmentsOf, CONTRACT, LINKS, planOf, TODAY, type PlanAs } from './p3Records';

/** Commitments, as each person who reads it finds it. The records are the demo project's. */

const LONG = 'Write the solution design document with the interface specification of the national appointments exchange and the data dictionary of the hospital information system';
const LONG_SAID = 'The booking flow needs another round with the clinicians, and the two hospitals read the calendar of the national appointments exchange in different ways, so neither the times nor the names of the clinics agree yet.';
const calendar = { isWorkday: (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay() < 5 };

interface At extends PlanAs {
  view?: CommitmentsTab;
  who?: string;
  show?: Shown;
  manages?: boolean;
  dated?: boolean;
  asked?: boolean;
  saying?: string;
  filtering?: boolean;
  /** Whose, chosen in the filter before the list is opened. */
  narrowed?: boolean;
  exportFailed?: string;
  exporting?: boolean;
  trend?: TrendPanelProps['read'];
}

function Commitments({ view: first = 'people', who: whom, show: kind = 'all', manages = true, dated = false, asked = false, saying = undefined, filtering = false, narrowed = filtering, exportFailed, exporting = false, trend, ...as }: At) {
  const { locale, m } = useLook();
  const w = commitmentPageWords(locale, TODAY);
  const data = commitmentsOf(as);
  const plan = planOf(as);
  const pieces = piecesOf(data, plan, { manages, dated });
  const [view, setView] = useState(first);
  const [who, setWho] = useState(whom ?? pieces.cast[0] ?? null);
  const [show, setShow] = useState(kind);
  const [open, setOpen] = useState(saying ?? null);
  const [filter, setFilter] = useState(filtering);
  const [filters, setFilters] = useState<Filters>(narrowed ? { ...NO_FILTERS, people: ['tariq'] } : NO_FILTERS);
  const asks = useAsksOf(manages, asked ? ['7'] : []);
  const piece = open ? pieces.byId.get(open)! : null;
  const choices = { people: data.people.map((p) => ({ id: p.id, name: p.name })), parties: data.parties.map((p) => ({ id: p.id, name: p.name })), phases: plan.filter((t) => t.summary).map((t) => ({ id: t.id, name: t.name })), myPersonId: data.myPersonId };
  return (
    <CommitmentsView
      w={w}
      pieces={pieces}
      view={view}
      onView={setView}
      who={who}
      onWho={(id) => {
        setWho(id);
        setView('people');
      }}
      show={show}
      onShow={setShow}
      filtered={{ rows: pieces.all.filter((c) => !filters.people.length || c.owners.some((p) => filters.people.includes(p.id))), on: activeCount(filters), names: filterNames(filters, choices, { m, locale }), open: filter, onOpen: () => setFilter(true), onClear: () => setFilters(NO_FILTERS) }}
      asks={asks}
      sayFor={(c) => (c.state === 'late' && c.group === 'own' ? (c.owners.find((p) => p.id === data.myPersonId || (manages && !p.account))?.id ?? null) : null)}
      onSay={setOpen}
      onPerson={() => undefined}
      onOpen={() => undefined}
      partyHref={(id) => `/plan/team/${id}`}
      fromToday="/plan/schedule"
      contract={CONTRACT}
      links={LINKS}
      onExport={() => undefined}
      exporting={exporting}
      exportFailed={exportFailed ?? null}
      onTrend={manages ? () => undefined : null}
    >
      <SayWhen
        w={w}
        about={piece ? { id: piece.id, name: piece.name, who: piece.owners[0] ?? null, state: <Say of={standing(w, piece)} />, first: piece.lands, expected: null } : null}
        today={TODAY}
        last="2028-03-10"
        calendar={calendar}
        saving={false}
        error={null}
        onSay={() => setOpen(null)}
        onClose={() => setOpen(null)}
      />
      <FilterPanel
        w={w}
        open={filter}
        onClose={() => setFilter(false)}
        choices={choices}
        filters={filters}
        onChange={setFilters}
        saved={[]}
        onSave={() => undefined}
        onRemove={() => undefined}
      />
      {trend ? <TrendPanel w={w} read={trend} onClose={() => undefined} /> : null}
    </CommitmentsView>
  );
}

const here = { space: 'run', page: 'commitments' } as const;
const at = (as: At = {}, reader: 'manager' | 'team' | 'sponsor' = 'manager') => inFrame({ here, reader }, <Commitments {...as} />);

/** The weeks from the first check-in to this one, with how many commitments their owners said were at risk or would miss at the end of each. */
const weeks = (...counts: number[]): TrendPanelProps['read'] => {
  const points = counts.map((count, i) => ({ weekOf: new Date(Date.UTC(2027, 2, 7 - 7 * (counts.length - 1 - i))).toISOString().slice(0, 10), count }));
  return { data: { today: TODAY, checkins: 5 + counts.length, weeks: counts.length, enough: true, points }, error: null, refetch: () => undefined };
};
const unread = (error: Error | null): TrendPanelProps['read'] => ({ data: undefined, error, refetch: () => undefined });
const tooFew = (checkins: number, of: number): TrendPanelProps['read'] => ({ data: { today: TODAY, checkins, weeks: of, enough: false, points: [] }, error: null, refetch: () => undefined });

/** What Salma reads of the same plan: her side's own in the order the server sends it, what she can act on first, and the project team by no name. */
export const PARTY: PartyData = {
  today: TODAY,
  myPersonId: 'salma',
  partyName: 'Qamar Health Cluster',
  teamName: 'Sarab Systems',
  managerName: 'Layla Haddad',
  calendar: { workingWeekdays: [0, 1, 2, 3, 4], holidays: [] },
  links: [{ predecessorId: '9', successorId: '10' }],
  commitments: [],
};
type PartyRow = PartyData['commitments'][number];
const promised = (taskId: string, name: string, due: string) => ({ taskId, name, due, agreed: false, otherDue: null, kept: false, doneOn: null, waiting: [] });
const owes = (taskId: string, name: string, due: string, more: Partial<OwnCommitment> = {}): OwnCommitment => ({
  ...promised(taskId, name, due),
  relation: 'owes',
  freed: null,
  percentComplete: 0,
  overdue: false,
  waitsToStart: false,
  needs: 0,
  heldUpBy: [],
  teamWaits: true,
  owners: [{ personId: 'salma', name: 'Salma Rahman', partyName: 'Qamar Health Cluster', confidence: null, checkedOn: null, expectedOn: null, stale: false, note: null }],
  ...more,
});
const owed = (taskId: string, name: string, due: string, more: Partial<Extract<PartyRow, { relation: 'owed' }>> = {}): PartyRow => ({ ...promised(taskId, name, due), relation: 'owed', needsYou: false, ...more });
export const SALMA: PartyRow[] = [
  owes('35', 'Name the test environment’s approver', '2027-03-01', { overdue: true }),
  owes('9', 'Client review of the design', '2027-02-28', { agreed: true, waitsToStart: true, needs: 2 }),
  owes('21', 'Anonymised test data from the client', '2027-05-23', { agreed: true }),
  owed('10', 'Solution design accepted', '2027-03-07', { needsYou: true }),
  owed('17', 'Integration complete', '2027-04-30'),
];

function Party({ rows = SALMA, saying }: { rows?: PartyRow[]; saying?: string }) {
  const { locale } = useLook();
  const w = commitmentPageWords(locale, TODAY);
  const [open, setOpen] = useState(oweRows(rows).find((r) => r.taskId === saying) ?? null);
  const close = () => setOpen(null);
  return (
    <PartyView w={w} side="client" data={{ ...PARTY, commitments: rows }} said={new Map()} onSay={setOpen} onExport={() => undefined} exporting={false} exportFailed={null}>
      <SayHow about={open && !open.overdue ? { id: open.taskId, name: open.name, due: open.due, otherDue: null, percent: 0, confidence: 'at_risk', note: null } : null} managerName="Layla Haddad" saving={false} error={null} onSay={close} onClose={close} />
      <SayWhen w={w} about={open?.overdue ? { id: open.taskId, name: open.name, who: { name: 'Salma Rahman', initials: 'SR', side: 'you' }, state: null, first: null, expected: null, percent: 0 } : null} today={TODAY} last="2028-03-10" calendar={calendar} saving={false} error={null} onSay={close} onClose={close} />
    </PartyView>
  );
}
const party = (page: ReactNode) => inFrame({ here, reader: 'client' }, page);

function Bare({ kind }: { kind: 'loading' | 'failed' | 'empty' | 'hidden' }) {
  const { locale } = useLook();
  const say = useSay();
  const w = commitmentPageWords(locale, TODAY);
  return (
    <Workbench name={w.title} flow>
      {kind === 'loading' ? (
        <Loading blocks={[{ kind: 'rows', count: 1 }, { kind: 'drawing', height: 420 }]} />
      ) : kind === 'failed' ? (
        <NotLoaded error={new Error(say('no answer', 'لا رد'))} onRetry={() => undefined} />
      ) : kind === 'empty' ? (
        <Nothing words={`${w.empty.title}. ${w.empty.body}`} start={{ words: w.empty.start, href: '/plan/schedule' }} />
      ) : (
        <Nothing words={`${w.hidden.title}. ${w.hidden.body}`} start={{ words: w.hidden.start, href: '/today' }} />
      )}
    </Workbench>
  );
}
const bare = (kind: 'loading' | 'failed' | 'empty' | 'hidden') => inFrame({ here }, <Bare kind={kind} />);

const stories: Stories = {
  who: at(),
  tariq: at({ who: 'tariq' }),
  yousef: at({ who: 'yousef' }),
  salma: at({ who: 'salma' }),
  dana: at({ who: 'dana' }),
  asked: at({ who: 'yousef', asked: true }),
  holding: at({ view: 'chains' }),
  say: at({ view: 'chains', saying: '8' }),
  clear: at({ view: 'chains', calm: true }),
  delivered: at({ view: 'list', delivered: true }),
  deliveredWho: at({ who: 'layla', delivered: true }),
  deliveredWaits: at({ who: 'tariq', delivered: true }),
  deliveredHolding: at({ view: 'chains', delivered: true }),
  deliveredParties: at({ view: 'parties', delivered: true }),
  list: at({ view: 'list' }),
  late: at({ view: 'list', show: 'late' }),
  filters: at({ view: 'list', filtering: true }),
  narrowed: at({ view: 'list', narrowed: true }),
  parties: at({ view: 'parties' }),
  finished: at({ view: 'list', finished: true }),
  long: at({ who: 'yousef', long: LONG }),
  longHolding: at({ view: 'chains', long: LONG, checkins: CHECKINS.map((said) => (said.note ? { ...said, note: LONG_SAID } : said)) }),
  member: at({ reader: 'yousef', manages: false }, 'team'),
  memberHolding: at({ reader: 'yousef', manages: false, view: 'chains' }, 'team'),
  sponsor: at({ reader: 'omar', manages: false, dated: true }, 'sponsor'),
  sponsorList: at({ reader: 'omar', manages: false, dated: true, view: 'list' }, 'sponsor'),
  exporting: at({ exporting: true }),
  exportFailed: at({ view: 'list', exportFailed: 'The spreadsheet could not be made. Try again.' }),
  trend: at({ trend: weeks(0, 0, 1, 3) }),
  /** A year of a large project's weeks: only the counts and the days that have room are written. */
  trendLong: at({ trend: weeks(...Array.from({ length: 52 }, (_, i) => [0, 2, 2, 5, 9, 9, 12, 7, 4, 4, 11, 3, 3][i % 13]!)) }),
  trendSteady: at({ trend: weeks(2, 2, 2) }),
  trendNone: at({ trend: weeks(1, 2, 0) }),
  trendFew: at({ trend: tooFew(5, 2) }),
  trendEmpty: at({ trend: tooFew(0, 0) }),
  trendLoading: at({ trend: unread(null) }),
  trendFailed: at({ trend: unread(new Error('no answer')) }),
  client: party(<Party />),
  clientDelivered: party(<Party rows={[owed('10', 'Solution design accepted', '2027-03-07', { delivered: { on: '2027-03-10', daysAfter: null, answerBy: '2027-03-24' } }), ...SALMA.filter((r) => r.taskId !== '10' && r.taskId !== '9')]} />),
  /** Their own side's milestone, which our side counts as delivered and which they weren't asked about: nothing is said, and nothing is asked. */
  clientOwn: party(<Party rows={SALMA.map((r) => (r.relation === 'owes' && r.taskId === '35' ? { ...r, overdue: false, delivered: { on: null, daysAfter: null, answerBy: null } } : r))} />),
  clientHow: party(<Party saying="21" />),
  clientWhen: party(<Party saying="35" />),
  clientEmpty: party(<Party rows={[]} />),
  loading: bare('loading'),
  failed: bare('failed'),
  empty: bare('empty'),
  hidden: bare('hidden'),
};

export default stories;
