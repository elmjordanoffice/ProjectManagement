import { ReportsPage } from '@/reports/page/ReportsPage';
import { as, listed, lists, project, questions, rules, rulesNone, twoClients, type ListedReport, type Rule } from '../answers/reports';
import { onceRead, Refused, served, type Answers } from '../served';

const page = (answers: Answers, params: Record<string, string> = {}) => served({ at: '/report/reports', params, answers: { ...project, 'reports.rules': rulesNone, ...answers } }, () => <ReportsPage />);

const { waiting, sent, scheduled, salma, omar } = lists;
const one = waiting.drafts.reports.filter((r) => r.kind === 'client_progress');
const settled: Answers = { 'matters.questions': { ...questions, questions: questions.questions.filter((q) => !q.options?.some((o) => o.id === 'two_weekly')) } };
const [every, committee] = scheduled.drafts.rules as [Rule, Rule];
const gone = sent.sent.reports;
const kept = { canManage: true, deputy: true, reports: [{ id: 'k1', name: 'Overdue work by person', request: 'Which tasks are late, by person?', owner: 'Layla Haddad', mine: true, version: 1 }, { id: 'k2', name: 'المهام المتأخرة حسب المرحلة', request: null, owner: 'Hana Aziz', mine: false, version: 1 }] };
const papers = [{ id: 'o1', kind: 'payment_request', title: 'Solution design accepted', party: 'Qamar Health Cluster', sentOn: '2027-03-10', sentBy: 'Layla Haddad', changeRequestId: null, answerBy: null }];
const pack = { id: 'o2', kind: 'closure_pack', title: 'Closure pack 1 to Qamar Health Cluster', party: 'Qamar Health Cluster', sentOn: '2027-03-10', sentBy: 'Hana Aziz', changeRequestId: null, answerBy: '2027-03-24' };
const earlier: ListedReport[] = ['2027-02-24', '2027-02-10', '2027-01-27', '2027-01-20', '2027-01-13', '2027-01-06'].map((on, i) => ({ ...gone[0]!, id: `s${i}`, title: `Client progress report, ${Number(on.slice(8))} ${on.slice(5, 7) === '02' ? 'February' : 'January'} 2027`, period: { from: '2027-01-01', to: on }, sentOn: on }));
const missed: Rule = { ...every, late: ['2027-02-24'] };

type Days = { version: number | null; every: { n: number; unit: 'weeks' | 'months' }; firstOn: string; remindDays: number };
/** The server on the day a colleague stops the days of the client's report, and sets others, just before the person's own arrive. The new ones count on from the ones before. */
const setAgain = (): Answers => {
  let now = rules;
  const put = (id: string, over: Partial<(typeof rules.rules)[number]>) => (now = { ...now, rules: now.rules.map((r) => (r.id === id ? { ...r, ...over } : r)) });
  return {
    'reports.rules': () => now,
    'reports.schedule': ({ version, every: days, firstOn, remindDays }: Days) => {
      if (now === rules) put(every.id, { id: 'again', version: 3, every: { n: 3, unit: 'weeks' }, firstOn: '2027-04-07', next: '2027-04-07' });
      const stands = now.rules.find((r) => r.id === 'again')!;
      if (version !== stands.version) return new Refused('changedElsewhere', 409);
      put('again', { version: version + 1, every: days, firstOn, next: firstOn, remindDays });
      return { ruleId: 'again', queued: 0 };
    },
  };
};
/** The server takes the days at once, and the page is a while in reading them again. */
const readSlowly = (): Answers => {
  let now = rules;
  return {
    'reports.rules': onceRead(() => now),
    'reports.schedule': ({ every: days, firstOn, remindDays }: Days) => {
      now = { ...now, rules: now.rules.map((r) => (r.id === every.id ? { ...r, version: r.version + 1, every: days, firstOn, next: firstOn, remindDays } : r)) };
      return { ruleId: every.id, queued: 0 };
    },
  };
};

export default {
  /** Nothing written yet, and the contract gives two rhythms. */
  first: page(listed(waiting, { waiting: [], sent: [] })),
  /** Two clients, so the press opens a menu of them. */
  firstOfTwo: page({ ...listed(waiting, { waiting: [], sent: [] }), ...twoClients }),
  twoClients: page({ ...settled, ...listed(waiting, { waiting: one }), ...twoClients }),
  /** Our own waits, and the client's is one press away. */
  ownWaits: page({ ...settled, 'reports.rules': rules, ...listed(scheduled, { waiting: waiting.drafts.reports.filter((r) => r.kind === 'monthly'), others: papers }) }),
  /** One of the client's waits for approval, while the rhythm is still open. */
  waiting: page(listed(waiting, { waiting: one })),
  /** Six of them wait. */
  many: page({ ...listed(waiting), 'customReports.saved': kept }),
  approved: page({ ...settled, ...listed(lists.approved, { waiting: lists.approved.drafts.reports.filter((r) => r.kind === 'client_progress') }) }),
  /** The rhythm is settled, and only the first of the two has its days. */
  oneDated: page({ ...settled, 'reports.rules': { ...rules, rules: rules.rules.slice(0, 1) }, ...listed(scheduled, { waiting: [] }) }),
  /** The rhythm is settled, both have their days, and one report has gone. */
  next: page({ ...settled, 'reports.rules': rules, ...listed(scheduled, { waiting: [], others: papers }), 'customReports.saved': kept }),
  daysSetAgain: page({ ...settled, ...listed(scheduled, { waiting: [], others: papers }), ...setAgain() }),
  daysReadSlowly: page({ ...settled, ...listed(scheduled, { waiting: [], others: papers }), ...readSlowly() }),
  /** A day went by with nothing prepared. */
  late: page({ ...settled, 'reports.rules': rules, ...listed(scheduled, { waiting: one, rules: [missed, committee], others: papers }) }),
  lateDraft: page({ ...settled, 'reports.rules': rules, ...listed(scheduled, { waiting: one.map((r) => ({ ...r, ruleId: every.id, occursOn: '2027-03-08', late: true })), rules: [{ ...every, late: ['2027-03-08'] }, committee] }) }),
  /** Whoever set the days has left the project. */
  left: page({ ...settled, 'reports.rules': rules, ...listed(scheduled, { waiting: [], rules: [{ ...every, skipped: true }, committee] }) }),
  /** The project promised no report, so nothing stands beside the first tile. */
  nothingOwed: page({ ...settled, 'communication.items': { items: [] }, ...listed(waiting, { waiting: one }) }),
  coManager: page({ ...as({ myRole: 'co_manager' }), ...settled, ...listed(waiting, { waiting: one }) }),
  archived: page({ ...as({ archivedOn: '2027-03-01', archivedBy: 'Layla Haddad' }), ...settled, 'reports.rules': rules, ...listed(scheduled, { waiting: [], others: papers }) }),
  /** The list behind a tile. */
  allSent: page({ ...settled, 'reports.rules': rules, ...listed(scheduled, { waiting: [], sent: [...gone, ...earlier], others: papers }) }, { view: 'sent' }),
  allWaiting: page({ ...settled, ...listed(waiting) }, { view: 'drafts' }),
  /** Preparing one. */
  making: page(listed(waiting, { waiting: [], sent: [] }), { new: '1' }),
  /** Whoever a report was sent to. */
  client: page({ ...as({ myRole: 'client_rep' }), ...listed(salma), 'reports.reach': { offered: true, manages: false } }),
  /** She answers a closure pack too: it stands before a report from last month. */
  clientAsked: page({ ...as({ myRole: 'client_rep' }), ...listed(salma, { others: [pack] }), 'reports.reach': { offered: true, manages: false } }),
  /** The day that she was to answer by has gone by. */
  clientAskedLate: page({ ...as({ myRole: 'client_rep' }), ...listed(salma, { others: [{ ...pack, answerBy: '2027-03-08' }] }), 'reports.reach': { offered: true, manages: false } }),
  /** Nothing has a day yet, and a report was only opened by its link. */
  opened: page(listed(waiting, { waiting: one, sent: [{ ...one[0]!, status: 'approved', sharedByLink: true }] })),
  sponsor: page({ ...as({ myRole: 'sponsor' }), ...listed(omar, { sent: [...gone, ...earlier], others: papers }), 'reports.reach': { offered: true, manages: false } }),
  team: page({ ...as({ myRole: 'team' }), ...listed(salma, { sent: [] }), 'customReports.saved': { ...kept, canManage: false }, 'reports.reach': { offered: false, manages: false } }),
  loading: page({}),
  failed: page({ 'reports.list': new Refused('INTERNAL_SERVER_ERROR') }),
};
