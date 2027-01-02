import type { AppRouterOutputs } from '@almodeer/server/router';
import Today from '../../../app/app/(app)/today/index';
import captured from '../answers/p1-observer.json';
import recordedKept from '../answers/p5-kept.json';
import portfolio from '../answers/p5-portfolio.json';
import { Refused, served, type Answers } from '../served';
import { toCheck } from '../answers/toCheck';

type Status = AppRouterOutputs['status']['read'];
type Project = AppRouterOutputs['projects']['get'];
type Folio = AppRouterOutputs['portfolio']['project'];
type Said = Answers & { 'status.read': Status; 'projects.get': Project; 'projects.list': AppRouterOutputs['projects']['list']; 'status.finishes': AppRouterOutputs['status']['finishes'] };

/**
 * What the demo project's server said on 10 March 2027 to an observer of ours, to an auditor from the client's side, and to
 * an administrator with no role on the project.
 */
const { dalia, karim, maha } = captured as unknown as { dalia: Said; karim: Said; maha: Said };

const day = (said: Said, over: Answers = {}) => served({ at: '/today', answers: { ...said, ...over } }, Today);
const status = (over: Partial<Status>): Answers => ({ 'status.read': { ...dalia['status.read'], ...over } });
const asLeader = (over: Partial<Status>): Answers => ({ 'status.read': { ...maha['status.read'], ...over } });
/** What the portfolio tells the organisation's leaders of the same project. Its sums aren't read here. */
const { qpp } = portfolio.projects as unknown as { qpp: Folio };
const told = (row: Partial<Folio['row']> = {}): Answers => ({ 'portfolio.project': { ...qpp, budget: null, row: { ...qpp.row, ...row } } });
const OFF = { on: '2027-08-31', by: '2027-08-30', holiday: true };
const project = (said: Said, over: Partial<Project>): Answers => ({ 'projects.get': { ...said['projects.get'], ...over } });
const unread = new Refused('INTERNAL_SERVER_ERROR', 500);

const PAPERS = karim['projects.documents'];
const NOTE: Status['note'] = { id: 'n1', body: 'The design is with the client’s reviewers. We expect their answer by the end of the week, and the dates after it hold if it comes.', byName: 'Layla Haddad', on: '2027-03-09', under: 'at_risk', changedSince: false };
const { forecast } = dalia['status.read'];
const HOLDS = { ...forecast!, earliest: '2027-08-31', likely: '2027-08-26', latest: '2027-08-31', against: { side: 'on' as const, days: 0, workingDays: 0 } };

const archived = (said: Said, lines: AppRouterOutputs['benefits']['due']['lines']): Answers => ({
  'projects.list': said['projects.list'].map((p) => ({ ...p, archivedOn: '2027-10-14' })),
  'benefits.due': { today: '2027-11-08', archivedOn: '2027-10-14', lines },
});
const VALUE = { benefitId: 'b1', label: 'B1', title: 'Fewer calls to the appointments desk', every: 'quarter' as const, period: '2027-07-01', since: '2027-10-01', periods: 1 };

type Access = AppRouterOutputs['newProject']['access'];

/** On no project yet: what the person may start, and whether a contract of theirs waits for one. */
const starts = (access: Partial<Access>, more: Answers = {}) =>
  day(dalia, { 'projects.list': [], 'newProject.access': { canCreate: true, namesManager: false, contractWaits: false, today: '2027-03-10', ...access }, ...more });

/** Today for whoever follows the project without working on it, on an archived project, and for someone on none. */
export default {
  ours: day(dalia, { ...status({ note: NOTE }), 'projects.documents': PAPERS }),
  bare: day(dalia),
  check: day(dalia, toCheck(2)),
  outside: day(karim),
  leader: day(maha, told()),
  /** The contract's own day is a holiday, and go-live is told them with it. */
  leaderDayOff: day(maha, {
    ...told({ contract: OFF.by, off: OFF }),
    ...project(maha, { finishesOn: OFF.by, off: OFF }),
    'status.finishes': maha['status.finishes'].map((p) => (p.projectId === qpp.row.id ? { ...p, contract: OFF.by, off: OFF } : p)),
  }),
  leaderTrack: day(maha, { ...asLeader({ status: 'on_track', shown: 'on_track', since: '2026-12-31' }), ...told({ status: 'on_track', likely: '2027-08-26' }) }),
  leaderPast: day(maha, { ...asLeader({ status: 'off_track', shown: 'off_track', since: '2027-03-06' }), ...project(maha, { finishesOn: '2027-03-05' }), ...told({ status: 'off_track', contract: '2027-03-05' }) }),
  leaderLive: day(maha, { ...asLeader({ status: 'on_track', shown: 'finished', since: '2026-12-31' }), ...project(maha, { keyDate: { done: true, doneOn: '2027-03-05' } }), ...told({ status: 'on_track', doneOn: '2027-03-05' }) }),
  leaderAlone: day(maha, { ...told(), 'projects.people': { parties: [] } }),
  track: day(dalia, status({ status: 'on_track', shown: 'on_track', since: '2026-12-31', reasons: [], forecast: HOLDS })),
  began: day(dalia, status({ status: 'on_track', shown: 'on_track', since: '2027-01-10', reasons: [], forecast: { ...forecast!, case: 'no_schedule', earliest: null, likely: null, latest: null, against: null } })),
  live: day(karim, project(karim, { keyDate: { done: true, doneOn: '2027-03-05' } })),
  delivered: day(karim, project(karim, { finishesOn: '2027-03-05', keyDate: { done: false, doneOn: null, deliveredOn: '2027-03-08' } })),
  undated: day(karim, { ...project(karim, { startsOn: null, finishesOn: null }), 'projects.list': karim['projects.list'].map((p) => ({ ...p, startsOn: null, finishesOn: null })), 'projects.documents': [] }),
  archived: day(dalia, archived(dalia, [])),
  value: day(maha, archived(maha, [VALUE])),
  none: starts({ canCreate: false }),
  first: starts({}),
  'first-waits': starts({ contractWaits: true }, { 'newProject.kept': recordedKept.demo }),
  'first-loading': starts({}, { 'newProject.access': undefined }),
  starts: starts({}),
  startsCheck: starts({}, toCheck(1)),
  parts: day(dalia, { 'status.read': unread, 'projects.documents': unread, 'projects.people': unread }),
  failed: day(karim, { 'projects.get': unread }),
  loading: day(dalia, { 'status.read': undefined }),
};
