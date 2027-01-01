import type { AppRouterOutputs } from '@almodeer/server/router';
import ProjectsRoute from '../../../app/app/(app)/organisation/projects';
import recorded from '../answers/p5-portfolio.json';
import { Refused, served, type Answers } from '../served';
import type { Stories } from '../story';

/** Projects, the portfolio, as the demo organisation's owner reads it on 10 March 2027, and in the states it can be in. */

type List = AppRouterOutputs['portfolio']['list'];
type Row = List['rows'][number];
type Archived = AppRouterOutputs['retention']['archived'];

const { faris, noura, archived } = recorded as unknown as { faris: Answers & { 'portfolio.list': List }; noura: Answers; archived: { list: Archived; restore: unknown } };
const all = faris['portfolio.list'];
const [QAMAR, LAB, WADI] = all.rows as [Row, Row, Row];
const AT = '/organisation/projects';

const list = (rows: Row[], over: Partial<List> = {}): List => ({ ...all, rows, total: rows.length, ...over });
/** The list as the server filters it. */
const filtered = (from: List) => (by?: { stage?: string; status?: string; client?: string }) => ({
  ...from,
  rows: from.rows.filter((row) => (!by?.stage || row.stage === by.stage) && (!by?.status || (row.doneOn ? 'finished' : row.status) === by.status) && (!by?.client || row.client === by.client)),
});
const page = (answers: Answers, params: Record<string, string> = {}, who: Answers = faris) => served({ at: AT, params, answers: { ...who, 'portfolio.list': filtered(all), ...answers } }, ProjectsRoute);
const of = (from: List, params?: Record<string, string>) => page({ 'portfolio.list': filtered(from) }, params);

const counts = (over: Partial<NonNullable<Row['counts']>>): Row['counts'] => ({ ...WADI.counts!, ...over });
const LONG = 'National appointments and referrals platform for the health clusters of the central and eastern regions';
const off: Row = { ...WADI, id: 'off', name: 'Najd clinics rota', client: 'Najd Clinics', status: 'off_track', since: '2027-02-21', contract: '2027-06-30', likely: '2027-11-02', counts: counts({ commitmentsOpen: 41, commitmentsOverdue: 12, commitmentsOverdueWaiting: 4, decisionsOpen: 3, decisionsPastDecideBy: 2, risksOpen: 6, risksNeedAttention: 3 }) };
const waits: Row = { ...WADI, id: 'waits', name: LONG, client: 'المجلس الصحي', status: null, since: null, contract: null, likely: null, needsManager: true, counts: null, workedOut: null };
const early: Row = { ...WADI, id: 'early', name: 'بوابة المرضى في الرياض', client: 'تجمع الرياض الصحي', status: null, since: null, planned: false, likely: null, startsOn: '2027-03-01', contract: '2028-01-31', counts: counts({ commitmentsOpen: 0, commitmentsDone: 0 }) };
/** Nothing is in its plan, and its contract date was 12 weeks ago. */
const past: Row = { ...early, id: 'past', name: 'Clinic signs', client: 'Hail Cluster', startsOn: '2026-10-01', contract: '2026-12-16' };
const failed: Row = { ...WADI, id: 'failed', name: 'Hail booking line', client: 'Hail Cluster', status: 'on_track', likely: null, counts: null, figuresFailed: true, workedOut: null };
const sent: Row = { ...WADI, id: 'sent', name: 'Tabuk triage tablets', client: 'Tabuk Cluster', deliveredOn: '2027-03-02', deliveredTo: 'client', contract: '2027-02-26', likely: '2027-03-02' };
const risky: Row = { ...QAMAR, id: 'risky', name: 'Jazan stock counts', client: 'Jazan Pharmacies', likely: '2027-08-20', counts: counts({ commitmentsOverdue: 2, commitmentsOverdueWaiting: 2, risksOpen: 2, risksNeedAttention: 1 }) };
const many = list([off, QAMAR, risky, waits, early, WADI, sent, failed, LAB], { options: { ...all.options, clients: ['Najd Clinics', 'Qamar Health Cluster', 'Wadi Ghaim Pharmacies'], statuses: ['off_track', 'at_risk', 'on_track', 'finished', 'none'] } });

const kept = archived.list.projects[0]!;
const old = (over: Partial<Archived['projects'][number]>) => ({ ...kept, deletion: null, ...over });
const shelf: Archived = {
  ...archived.list,
  projects: [
    old({ id: 'past', name: 'Clinic queue screens', code: 'CQS', archivedOn: '2021-11-04', keepUntil: '2026-11-04', past: true, benefits: [] }),
    kept,
    old({ id: 'half', name: 'منصة المواعيد', code: 'MWD', archivedOn: '2024-08-19', keepUntil: '2029-08-19' }),
    old({ id: 'on', name: 'Najd clinics rota', code: 'NCR', archivedOn: '2026-12-01', keepUntil: null }),
  ],
  tombstones: [{ name: 'Ward tablets pilot', code: 'WTP', deletedOn: '2026-07-30', by: 'Faris Nasser', files: 48, records: 391 }] as Archived['tombstones'],
};
const archive = (answer: unknown) => page({ 'retention.archived': answer, 'archive.restoreSheet': archived.restore }, { view: 'archived' });

/** Before the first project: the sidebar has none to list either. */
const none = (access: object) => page({ 'portfolio.list': list([]), 'projects.list': [], 'newProject.access': access });

const stories: Stories = {
  risk: page({}),
  lead: page({}, {}, noura),
  many: of(many),
  filtered: of(many, { status: 'at_risk' }),
  nomatch: of(many, { status: 'at_risk', client: 'Nobody' }),
  calm: of(list([WADI, early, LAB])),
  unplanned: of(list([WADI, past])),
  track: of(list([WADI, { ...WADI, id: 'two', name: 'Jazan stock counts', client: 'Jazan Pharmacies' }])),
  /** On track by their status, while their forecasts have passed the contract's date for less than the ten working days that change it. */
  slipping: of(list([{ ...QAMAR, status: 'on_track', since: '2027-01-10' }, { ...WADI, id: 'two', name: 'Jazan stock counts', client: 'Jazan Pharmacies', likely: '2027-08-12' }, LAB])),
  done: of(list([LAB])),
  empty: none({ canCreate: true, namesManager: true, contractWaits: false, today: '2027-03-10' }),
  'empty-told': none({ canCreate: false }),
  open: page({}, { view: 'open' }),
  'open-many': of(many, { view: 'open' }),
  archived: archive(shelf),
  'archived-none': archive({ ...archived.list, years: null, projects: [], tombstones: [] }),
  loading: page({ 'portfolio.list': undefined }),
  failed: page({ 'portfolio.list': new Refused('INTERNAL_SERVER_ERROR') }),
  refused: page({}, {}, { ...faris, 'me.get': { ...(faris['me.get'] as object), organisations: (faris['me.get'] as { organisations: object[] }).organisations.map((org) => ({ ...org, role: 'member' })) } }),
};
export default stories;
