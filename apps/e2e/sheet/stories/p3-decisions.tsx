import type { AppRouterOutputs } from '@almodeer/server/router';
import { DecisionsPage, LessonsPage } from '@/decisions/LogPage';
import { TablePage } from '@/decisions/TablePage';
import { listOf, readBy, SPONSORS, type Reader } from '../answers/p3Decisions';
import { draft, lessons, NO_LESSONS, offers, type Offers } from '../answers/p3Lessons';
import { finished } from '../answers/p3Risks';
import { usePressed } from '../pressed';
import { Refused, served, type Answers } from '../served';

type List = AppRouterOutputs['decisions']['list'];

interface Of {
  who?: Reader;
  list?: List;
  params?: Record<string, string>;
  /** The page of the lessons, in the place of the decisions'. */
  lessons?: boolean;
  press?: readonly RegExp[];
  over?: Answers;
  table?: boolean;
}

/** What the register pages offer a reader: the managers read everything. */
const reach = (who: Reader) => ({ 'registerPages.reach': { views: who === 'layla' || who === 'hana' ? { log: true, lessons: true, 'from-others': true } : { log: true, lessons: false, 'from-others': false } } });
const base = ({ who = 'layla', list, over }: Of): Answers => ({ ...readBy(who), ...reach(who), 'decisions.list': list ?? listOf('demo', who), 'decisions.sponsors': SPONSORS, 'registers.entries': NO_LESSONS, 'lessons.offers': { ...offers, offers: [] }, ...over });
const NONE: readonly RegExp[] = [];

const page = (of: Of = {}) =>
  served({ at: `/run/${of.lessons ? 'lessons' : 'decisions'}${of.table ? '/table' : ''}`, params: of.params ?? {}, answers: base(of) }, function Pressed() {
    usePressed(of.press ?? NONE);
    if (of.table) return <TablePage of={of.lessons ? 'lessons' : 'log'} />;
    return of.lessons ? <LessonsPage /> : <DecisionsPage />;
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
/** Writes a lesson down, with who answers for it in sight. */
const OWNER = [/^Write a lesson$|^كتابة درس$/, /^What it cost, and more$|^تكلفته، والمزيد$/];
const OTHERS = { view: 'from-others' };

export default {
  demo: page(),
  /** Two of the days its answers are wanted on stand side by side. */
  more: page({ list: more }),
  past: page({ list: past }),
  back: page({ list: { ...demo, decisions: demo.decisions.filter((d) => d.status === 'decided') } }),
  better: page({ list: better }),
  worse: page({ list: last }),
  askedAgain: page({ list: asked }),
  decidedAgain: page({ list: settled }),
  many: page({ list: many }),
  decidedOnly: page({ list: many, params: { view: 'decided' } }),
  coManager: page({ who: 'hana', list: listOf('more', 'hana') }),
  sponsor: page({ who: 'omar', list: listOf('demo', 'omar') }),
  member: page({ who: 'yousef', list: listOf('more', 'yousef') }),
  empty: page({ list: { ...demo, decisions: [] } }),
  /** An archived project where nothing was ever recorded. */
  emptyFinished: page({ list: { ...demo, decisions: [] }, over: finished }),
  adding: page({ press: [/^Add a question$|^إضافة سؤال$/] }),
  exporting: page({ press: [/^Export$|^تصدير$/] }),
  finished: page({ list: more, over: finished }),
  loading: page({ over: { 'registerPages.reach': undefined } }),
  failed: page({ over: { 'decisions.list': new Refused('INTERNAL_SERVER_ERROR') } }),
  lookBack: page({ list: more, params: { view: 'lookback' } }),
  lessons: page({ lessons: true, over: kept }),
  lessonsDrafted: page({ lessons: true, over: drafted }),
  /** Two drafts, and nothing that is done with them is kept. */
  lessonsLost: page({ lessons: true, over: { 'registers.entries': { ...lessons, drafts: [draft, { ...draft, id: '01a2a6e6-0000-7000-8000-000000000002', title: 'The test data came a week after the test plan.' }] }, 'registers.setAside': new Refused('INTERNAL_SERVER_ERROR') } }),
  lessonsNone: page({ lessons: true }),
  lessonsNoneFinished: page({ lessons: true, over: finished }),
  /** Someone who is named in a lesson and in no decision. */
  lessonsAlone: page({ who: 'yousef', lessons: true, list: { ...listOf('demo', 'yousef'), decisions: [] }, over: { ...kept, 'registerPages.reach': { views: { log: false, lessons: true, 'from-others': false } } } }),
  lesson: page({ lessons: true, params: { entry: first!.id }, over: kept }),
  lessonDraft: page({ lessons: true, params: { entry: draft.id }, over: drafted }),
  lessonConfirms: page({ lessons: true, over: drafted, press: [/^Confirm it|^تأكيده/] }),
  lessonWritten: page({ lessons: true, over: kept, press: [/^Write a lesson$|^كتابة درس$/] }),
  lessonOwner: page({ lessons: true, over: kept, press: OWNER }),
  lessonOwnerWaits: page({ lessons: true, over: { ...kept, 'projects.people': undefined }, press: OWNER }),
  lessonOwnerFailed: page({ lessons: true, over: { ...kept, 'projects.people': new Refused('INTERNAL_SERVER_ERROR') }, press: OWNER }),
  lessonCosts: page({ lessons: true, params: { entry: first!.id }, over: kept, press: [/^Correct it$|^تصحيحه$/] }),
  offered: page({ lessons: true, params: OTHERS, over: { 'lessons.offers': offers } }),
  offeredAnswered: page({ lessons: true, params: OTHERS, over: { 'lessons.offers': answered } }),
  offeredFinished: page({ lessons: true, params: OTHERS, over: { 'lessons.offers': offers, ...finished } }),
  offeredNone: page({ lessons: true, params: OTHERS }),
  table: page({ table: true, list: last }),
  tableReplaced: page({ table: true, list: settled }),
  tableLessons: page({ table: true, lessons: true, over: kept }),
  tableEmpty: page({ table: true, list: { ...demo, decisions: [] } }),
  tableNotShared: page({ table: true, who: 'omar', over: { 'registerPages.reach': { views: { log: false, lessons: false, 'from-others': false } }, 'decisions.list': { ...demo, decisions: [] } } }),
};
