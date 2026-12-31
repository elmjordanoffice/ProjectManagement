import type { AppRouterOutputs } from '@almodeer/server/router';
import { ReportHome } from '@/reportHome/ReportHome';
import { budgetOf, empty, PACE, seenOf } from '@/health/test/portal';
import { checksOf } from '@/stages/test/portal';
import type { StatusView, Warning } from '@/status/data';
import observers from '../answers/p1-observer.json';
import parties from '../answers/p1-party.json';
import member from '../answers/p1-mine.json';
import sponsors from '../answers/p1-sponsor.json';
import manager from '../answers/p1-today.json';
import { listed, lists, project, questions, rules as ruled, rulesNone, type ListedReport, type Rule } from '../answers/reports';
import { Refused, served, type Answers } from '../served';

/** Report's home for each role, and for the project managers at each point of a project's life. */

const page = (answers: Answers) => served({ at: '/report', answers }, () => <ReportHome />);

type Mine = AppRouterOutputs['projects']['list'][number];
type Home = AppRouterOutputs['sponsor']['home'];
const [portal, ...others] = manager['projects.list'] as unknown as Mine[];
const here = (over: Partial<Mine>): Answers => ({ 'projects.list': [{ ...portal!, ...over }, ...others], 'projects.get': { ...manager['projects.get'], ...(over.phase ? { phase: over.phase } : {}) } });
const stood = manager['status.read'] as unknown as StatusView;
const status = (over: Partial<StatusView>): Answers => ({ 'status.read': { ...stood, ...over } });
const track = { status: 'on_track', shown: 'on_track', since: '2027-02-24', reasons: [], building: [], first: [] } satisfies Partial<StatusView>;
const home = (sponsors as Record<string, unknown>)['sponsor.home'] as Home;
const waits = (asks: Home['asks']): Answers => ({ 'sponsor.home': { ...home, preview: true, asks } });

const change: Warning = {
  today: '2027-03-10',
  status: 'at_risk',
  worse: { on: '2027-03-24', status: 'off_track', reasons: stood.building.filter(({ key }) => key === 'likely_after_contract') },
  better: null,
  sponsorName: 'Omar Saleh',
  owedNames: [],
  money: { currency: 'SAR', digits: 2 },
};
const warning = (over: Partial<Warning>): Answers => ({ 'status.warning': { ...change, ...over } });
const readiness = (stage = checksOf()): Answers => ({ 'readiness.get': { ...stage, visible: true } });
const settled: Answers = { 'matters.questions': { ...questions, questions: questions.questions.filter((q) => !q.options?.some((o) => o.id === 'two_weekly')) }, 'reports.rules': ruled };

const { waiting, scheduled, salma, omar } = lists;
const one = waiting.drafts.reports.filter((r) => r.kind === 'client_progress');
const gone = scheduled.sent.reports;
const [every, committee] = scheduled.drafts.rules as [Rule, Rule];
const earlier: ListedReport[] = ['2027-02-24', '2027-02-10', '2027-01-27', '2027-01-20'].map((on, i) => ({ ...gone[0]!, id: `s${i}`, title: `Client progress report, ${Number(on.slice(8))} ${on.slice(5, 7) === '02' ? 'February' : 'January'} 2027`, period: { from: '2027-01-01', to: on }, sentOn: on }));
const toSponsor: ListedReport = { ...gone[0]!, id: 'sp', kind: 'sponsor_update' as ListedReport['kind'], audience: 'sponsor', title: 'Report to the sponsor, 7 March 2027', sentOn: '2027-03-07', period: { from: '2027-02-08', to: '2027-03-07' } };

/** The managers' page on 10 March: two decisions wait for the sponsor, a report waits for the project manager, and the contract gives two rhythms. */
const managed: Answers = { ...manager, ...project, ...here({}), ...status({}), 'status.health': seenOf(), ...warning({}), ...waits(home.asks), ...readiness(), 'reports.rules': rulesNone, ...listed(waiting, { waiting: one }) };
const calm: Answers = { ...managed, ...settled, ...waits([]), ...listed(scheduled, { waiting: [] }) };
const inTime = { ...PACE, earliest: '2027-08-22', likely: '2027-08-26', latest: '2027-08-26', pace: { doneDays: 49, plannedDays: 50, value: 0.98 }, remaining: 118, needed: 121, against: { side: 'before' as const, days: 5, workingDays: 3 } };
const finish = (forecast: object) => ({ ...stood.forecast!, ...forecast }) as NonNullable<StatusView['forecast']>;
const inside = budgetOf({ spentMinor: 36_000_000n });
const done = { on: '2027-09-05', days: 5 };

const someone = (answers: unknown): Answers => ({ ...project, ...(answers as Answers) });
const { salma: client, rami: vendor } = parties;
const { dalia, karim } = observers;
const told = (party: string, sent: number): Answers => ({ 'status.reportHome': { kind: 'party', party, sent } });
const none: Answers = { 'readiness.get': { visible: false } };

export default {
  trouble: page(managed),
  /** The likely finish kept its day, and nothing waits for the sponsor. */
  track: page({ ...calm, ...status({ ...track, forecast: finish(inTime) }), 'status.health': seenOf({}, { forecast: inTime, budget: inside }), ...warning({ status: 'on_track', worse: null }) }),
  /** The sponsor has the latest report, and nothing has changed since. */
  told: page({ ...calm, ...status({ ...track, forecast: finish(inTime) }), 'status.health': seenOf({}, { forecast: inTime, budget: inside }), ...warning({ status: 'on_track', worse: null }), ...listed(scheduled, { waiting: [], sent: [toSponsor, ...gone] }) }),
  /** It comes back by itself. */
  better: page({ ...calm, ...warning({ worse: null, better: { on: '2027-03-17', status: 'on_track' } }) }),
  off: page({ ...managed, ...status({ status: 'off_track', shown: 'off_track' }), ...warning({ status: 'off_track', worse: null }) }),
  /** A day went by with nothing prepared. */
  late: page({ ...calm, ...listed(scheduled, { waiting: [], rules: [{ ...every, late: ['2027-02-24'] }, committee] }) }),
  /** No Schedule, no budget and nothing sent. */
  first: page({ ...managed, ...here({ startsOn: null }), ...status({ ...track, since: '2027-03-10', forecast: empty().forecast as StatusView['forecast'] }), 'status.health': empty(), ...warning({ status: 'on_track', worse: null }), ...waits([]), ...listed(waiting, { waiting: [], sent: [] }) }),
  /** Nobody is named as the sponsor. */
  unnamed: page({ ...managed, ...status({ sponsorName: null }), ...warning({ sponsorName: null }) }),
  closing: page({ ...calm, ...here({ phase: 'closing' }), ...status({ status: 'on_track', shown: 'finished', since: '2027-09-05', reasons: [], building: [], first: [], forecast: finish({ case: 'finished', likely: null, latest: null, pace: null, needed: null, against: null, done }) }), 'status.health': seenOf({}, { running: false, forecast: { ...PACE, case: 'finished', likely: null, latest: null, pace: null, needed: null, against: null, done } }), ...warning({ status: 'on_track', worse: null }) }),
  archived: page({ ...calm, ...here({ archivedOn: '2027-03-01', archivedBy: 'Layla Haddad' }) }),
  /** The project promised no report, so nothing stands beside the first tile. */
  nothingOwed: page({ ...managed, ...settled, 'communication.items': { items: [] } }),
  coManager: page({ ...managed, ...here({ myRole: 'co_manager' }) }),
  /** Every part of the page but the status failed. */
  parts: page({ ...managed, 'status.health': new Refused('INTERNAL_SERVER_ERROR'), 'reports.list': new Refused('INTERNAL_SERVER_ERROR'), 'readiness.get': new Refused('INTERNAL_SERVER_ERROR'), 'sponsor.home': new Refused('INTERNAL_SERVER_ERROR') }),
  sponsor: page({ ...someone(sponsors), ...readiness(checksOf(undefined, { canMark: false, canMove: false })), ...listed(omar, { sent: [toSponsor, ...earlier] }), 'reports.reach': { offered: true, manages: false } }),
  /** The sponsor's budget failed: the drawing has no money in it, and the page says so. */
  sponsorParts: page({ ...someone(sponsors), ...readiness(checksOf(undefined, { canMark: false, canMove: false })), ...listed(omar, { sent: [toSponsor, ...earlier] }), 'reports.reach': { offered: true, manages: false }, 'sponsor.home': new Refused('INTERNAL_SERVER_ERROR') }),
  team: page({ ...someone(member), ...readiness(checksOf(undefined, { canMark: false, canMove: false })), ...listed(salma, { sent: [] }), 'reports.reach': { offered: false, manages: false } }),
  observer: page({ ...someone(dalia), ...readiness(checksOf(undefined, { canMark: false, canMove: false })), ...listed(salma, { sent: earlier }), 'reports.reach': { offered: true, manages: false } }),
  /** An observer who works elsewhere is told nothing of the status. */
  outside: page({ ...someone(karim), ...none, 'status.reportHome': { kind: 'none' }, ...listed(salma), 'reports.reach': { offered: true, manages: false } }),
  client: page({ ...someone(client), ...none, ...told('Qamar Health Cluster', 5), ...listed(salma, { sent: [...salma.sent.reports, ...earlier] }), 'reports.reach': { offered: true, manages: false } }),
  clientNone: page({ ...someone(client), ...none, ...told('Qamar Health Cluster', 0), ...listed(salma, { sent: [] }), 'reports.reach': { offered: false, manages: false } }),
  vendor: page({ ...someone(vendor), ...none, ...told('Bayan Hosting', 0), ...listed(salma, { sent: [] }), 'reports.reach': { offered: false, manages: false } }),
  loading: page({ ...managed, 'status.health': undefined }),
  /** Whether anything is owed settles how wide the first tile is, so the page waits for it too. */
  owedAsked: page({ ...managed, 'communication.items': undefined }),
  failed: page({ ...managed, 'status.read': new Refused('INTERNAL_SERVER_ERROR') }),
};
