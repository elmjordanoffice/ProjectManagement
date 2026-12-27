import type { AppRouterOutputs } from '@almodeer/server/router';
import { PlanDecisions, RunDecisions } from '@/decisions/LogPage';
import TablePage from '@/decisions/TablePage';
import { listOf, readBy, type Reader } from '../answers/p3Decisions';
import { draft, lessons, NO_LESSONS, offers, type Offers } from '../answers/p3Lessons';
import { finished } from '../answers/p3Risks';
import { usePressed } from '../pressed';
import { Refused, served, type Answers } from '../served';

type List = AppRouterOutputs['decisions']['list'];

interface Of {
  who?: Reader;
  list?: List;
  params?: Record<string, string>;
  press?: readonly RegExp[];
  over?: Answers;
  table?: boolean;
}

/** What the register pages offer a reader: the managers read everything. */
const reach = (who: Reader) => ({ 'registerPages.reach': { views: who === 'layla' || who === 'hana' ? { log: true, lessons: true, 'from-others': true } : { log: true, lessons: false, 'from-others': false } } });
const base = ({ who = 'layla', list, over }: Of): Answers => ({ ...readBy(who), ...reach(who), 'decisions.list': list ?? listOf('demo', who), 'registers.entries': NO_LESSONS, 'lessons.offers': { ...offers, offers: [] }, ...over });
const NONE: readonly RegExp[] = [];

const plan = (of: Of = {}) =>
  served({ at: of.table ? '/plan/decisions/table' : '/plan/decisions', params: of.params ?? {}, answers: base(of) }, function Plan() {
    usePressed(of.press ?? NONE);
    return of.table ? <TablePage /> : <PlanDecisions />;
  });
const run = (of: Of = {}) =>
  served({ at: '/run/decisions', params: of.params ?? {}, answers: base(of) }, function Run() {
    usePressed(of.press ?? NONE);
    return <RunDecisions />;
  });

const demo = listOf('demo');
const more = listOf('more');
const last = listOf('last');
/** The first question is three days past its date. */
const past: List = { ...more, decisions: more.decisions.map((d, i) => (i ? d : { ...d, decideBy: '2027-03-07', late: true })) };
const better: List = { ...last, decisions: last.decisions.filter((d) => d.status === 'decided').map((d) => (d.outcome ? { ...d, outcome: 'better' as const } : d)) };
/** Two years of them, as a long project keeps. */
const many: List = { ...last, decisions: [0, 1, 2].flatMap((year) => last.decisions.map((d) => ({ ...d, id: `${d.id}${year}`, ...(d.decidedOn ? { decidedOn: `${2027 - year}${d.decidedOn.slice(4)}` } : null) }))) };
/** A client's request that was put back to them and is decided again: in `asked` still open, in `settled` decided since. */
const [, , review] = demo.decisions;
const request = { ...review!, kind: 'request' as const, question: 'Add appointment reminders by text message', taskId: null, taskName: null, lookBackOn: null, toLookBack: false, changeRequestId: '01a2a6bf-0000-7000-8000-000000000010', options: 3 };
const option = (id: string, label: string) => ({ id, label, origin: 'code' as const, consequence: null, coded: true });
const before = { ...request, id: '01a2a6bf-0000-7000-8000-000000000011', raisedOn: '2027-02-28', decidedOn: '2027-03-02', chosen: option('ask_client', 'Ask the client first') };
const since = { ...request, id: '01a2a6bf-0000-7000-8000-000000000012', raisedOn: '2027-03-08', replacesId: before.id };
const asked: List = { ...demo, decisions: [{ ...since, status: 'open', chosen: null, reason: null, decidedOn: null, decidedBy: null, decideBy: '2027-03-15' }, before, review!] };
const settled: List = { ...demo, decisions: [{ ...since, decidedOn: '2027-03-09', chosen: option('change', 'It is a change') }, before, review!] };
const kept: Answers = { 'registers.entries': lessons };
const drafted: Answers = { 'registers.entries': { ...lessons, drafts: [draft] } };
const answered: Offers = { ...offers, offers: offers.offers.map((o, i) => (i === 0 ? { ...o, answer: 'useful' as const } : i === 1 ? { ...o, answer: 'made_risk' as const, riskId: '01a2a6e6-0000-7000-8000-000000000002' } : { ...o, answer: 'not_relevant' as const })) };
const [first] = lessons.entries;
const LESSONS = { view: 'lessons' };
/** Writes a lesson down, with who answers for it in sight. */
const OWNER = [/^Write a lesson$|^كتابة درس$/, /^What it cost, and more$|^تكلفته، والمزيد$/];
const OTHERS = { view: 'from-others' };

export default {
  demo: plan(),
  more: plan({ list: more }),
  past: plan({ list: past }),
  back: plan({ list: { ...demo, decisions: demo.decisions.filter((d) => d.status === 'decided') } }),
  better: plan({ list: better }),
  worse: plan({ list: last }),
  askedAgain: plan({ list: asked }),
  decidedAgain: plan({ list: settled }),
  many: plan({ list: many }),
  decidedOnly: plan({ list: many, params: { filter: 'decided' } }),
  coManager: plan({ who: 'hana', list: listOf('more', 'hana') }),
  sponsor: plan({ who: 'omar', list: listOf('demo', 'omar') }),
  member: plan({ who: 'yousef', list: listOf('more', 'yousef') }),
  empty: plan({ list: { ...demo, decisions: [] } }),
  adding: plan({ press: [/^A question to decide$|^سؤال للبتّ فيه$/] }),
  exporting: plan({ press: [/^Export$|^تصدير$/] }),
  finished: plan({ list: more, over: finished }),
  loading: plan({ over: { 'registerPages.reach': undefined } }),
  failed: plan({ over: { 'decisions.list': new Refused('INTERNAL_SERVER_ERROR') } }),
  run: run({ list: more }),
  runClear: run({ list: { ...demo, decisions: [] } }),
  runLookBack: run({ list: more, params: { view: 'lookback' } }),
  lessons: plan({ params: LESSONS, over: kept }),
  lessonsDrafted: plan({ params: LESSONS, over: drafted }),
  /** Two drafts, and nothing that is done with them is kept. */
  lessonsLost: plan({ params: LESSONS, over: { 'registers.entries': { ...lessons, drafts: [draft, { ...draft, id: '01a2a6e6-0000-7000-8000-000000000002', title: 'The test data came a week after the test plan.' }] }, 'registers.setAside': new Refused('INTERNAL_SERVER_ERROR') } }),
  lessonsNone: plan({ params: LESSONS }),
  lesson: plan({ params: { ...LESSONS, entry: first!.id }, over: kept }),
  lessonDraft: plan({ params: { ...LESSONS, entry: draft.id }, over: drafted }),
  lessonConfirms: plan({ params: LESSONS, over: drafted, press: [/^Confirm it|^تأكيده/] }),
  lessonWritten: plan({ params: LESSONS, over: kept, press: [/^Write a lesson$|^كتابة درس$/] }),
  lessonOwner: plan({ params: LESSONS, over: kept, press: OWNER }),
  lessonOwnerWaits: plan({ params: LESSONS, over: { ...kept, 'projects.people': undefined }, press: OWNER }),
  lessonOwnerFailed: plan({ params: LESSONS, over: { ...kept, 'projects.people': new Refused('INTERNAL_SERVER_ERROR') }, press: OWNER }),
  lessonCosts: plan({ params: { ...LESSONS, entry: first!.id }, over: kept, press: [/^Correct it$|^تصحيحه$/] }),
  offered: plan({ params: OTHERS, over: { 'lessons.offers': offers } }),
  offeredAnswered: plan({ params: OTHERS, over: { 'lessons.offers': answered } }),
  offeredFinished: plan({ params: OTHERS, over: { 'lessons.offers': offers, ...finished } }),
  offeredNone: plan({ params: OTHERS }),
  table: plan({ table: true, list: last }),
  tableReplaced: plan({ table: true, list: settled }),
  tableLessons: plan({ table: true, params: LESSONS, over: kept }),
  tableEmpty: plan({ table: true, list: { ...demo, decisions: [] } }),
  tableNotShared: plan({ table: true, who: 'omar', over: { 'registerPages.reach': { views: { log: false, lessons: false, 'from-others': false } }, 'decisions.list': { ...demo, decisions: [] } } }),
};
