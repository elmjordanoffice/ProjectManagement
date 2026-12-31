import DecisionPage from '@/decisions/DecisionPage';
import { changes, decisionOf, readBy, type Reader } from '../answers/p3Decisions';
import { finished, said } from '../answers/p3Risks';
import { usePressed } from '../pressed';
import { Refused, served, type Answers } from '../served';

type State = Parameters<typeof decisionOf>[0];
type Got = ReturnType<typeof decisionOf>;

/** A decision's page as one of its readers opens it, after a press or two on what it offers, by its words in either language. */
function page(state: State, { who = 'layla', change, over = {}, press = [] }: { who?: Reader; change?: (of: Got) => Got; over?: Answers; press?: readonly RegExp[] } = {}) {
  const of = decisionOf(state, who);
  const answers = { ...readBy(who), ...changes, 'decisions.get': change ? change(of) : of, ...over };
  return served({ at: `/plan/decisions/${of.decision.id}`, params: { id: of.decision.id }, answers }, function Pressed() {
    usePressed(press);
    return <DecisionPage space="plan" />;
  });
}

const hana = said['projects.people'].parties.flatMap((p) => p.people).find((p) => p.name === 'Hana Aziz')!;
const more = /^More$|^المزيد$/;
const task = 'Client review of the design';
const LONG = 'Whether the integration with the hospital information system and the national appointments exchange is built by one team over two sprints or by the vendor’s own engineers under the framework agreement';

/** What was said about it before, in the server's shape. */
const thread = {
  canWrite: true,
  comments: [
    { id: 'c1', authorName: 'Yousef Karim', mine: false, body: 'One team over two sprints keeps the vendor out of the patient record.', on: '2027-03-08', replyTo: null },
    { id: 'c2', authorName: 'Hana Aziz', mine: false, body: 'The framework agreement ends in June, so their engineers may not be there for the tests.', on: '2027-03-09', replyTo: null },
    { id: 'c3', authorName: 'Layla Haddad', mine: true, body: 'I’ll ask them this week.', on: '2027-03-09', replyTo: 'c2' },
  ],
};

/** Somebody else moves the day and asks Hana as well, while the question is changed. */
const meanwhile = (): Answers => {
  const of = decisionOf('mine', 'layla');
  const { decision } = of;
  let arrived = false;
  return {
    'decisions.get': () => (arrived ? { ...of, decision: { ...decision, version: decision.version + 1, decideBy: '2027-03-25', involved: [...decision.involved, { ...decision.involved[0], id: hana.id, name: hana.name }] } } : of),
    'decisions.update': ({ version }: { version: number }) => (arrived ? { version: version + 1 } : ((arrived = true), new Refused('changedElsewhere', 409))),
  } as Answers;
};

export default {
  /** Asked of the sponsor, and read by the project manager who asked it. */
  waits: page('asked'),
  reminded: page('asked', { change: (of) => ({ ...of, ask: { ...of.ask!, remindedOn: of.today } }) }),
  past: page('asked', { change: (of) => ({ ...of, decision: { ...of.decision, decideBy: '2027-03-07', late: true } }) }),
  escalated: page('escalated'),
  coManager: page('asked', { who: 'hana' }),
  /** The sponsor, who answers it. */
  answer: page('asked', { who: 'omar' }),
  approving: page('asked', { who: 'omar', press: [/^Approve|^اعتماد/] }),
  notSent: page('asked', { who: 'omar', over: { 'sponsor.answer': new Refused('INTERNAL_SERVER_ERROR') }, press: [/^Approve|^اعتماد/, /^Send to|^إرساله إلى/] }),
  /** The project manager decides it. */
  own: page('mine'),
  discussed: page('mine', { over: { 'comments.list': thread } }),
  hosting: page('hosting'),
  chosen: page('hosting', { press: [/^Wait for Qamar/] }),
  noOptions: page('noOptions'),
  deputyWrites: page('asking'),
  issue: page('issue-0'),
  reads: page('mine', { who: 'yousef' }),
  prepares: page('hosting', { change: (of) => ({ ...of, canDecide: false }), over: readBy('hana') }),
  ready: page('prepared'),
  readyForHana: page('prepared', { who: 'hana' }),
  /** Its day to be looked back on has come. */
  back: page('review'),
  turning: page('review', { press: [/^Worse|^أسوأ/] }),
  decided: page('decided'),
  decidedForYousef: page('decided', { who: 'yousef' }),
  turned: page('turned'),
  /** The project is archived: a question still open, and one whose day to be looked back on has come. */
  finished: page('mine', { over: finished }),
  finishedBack: page('review', { over: finished }),
  /** The panels it opens. */
  menu: page('mine', { press: [more] }),
  asksSponsor: page('mine', { press: [more, /^Ask the sponsor|^عرضه على/] }),
  changes: page('mine', { press: [more, /^Change the question|^تعديل/] }),
  changesBoth: page('mine', { over: meanwhile(), press: [more, /^Change the question|^تعديل/] }),
  anotherOption: page('mine', { press: [/^Another option|^خيار آخر/] }),
  lookBack: page('review', { press: [/^Look back on another|^تأجيل/] }),
  removes: page('mine', { press: [more, /^Delete|^حذف/] }),
  raisesRisk: page('decided', { press: [more, /^Raise a risk|^تسجيل خطر/] }),
  long: page('mine', { change: (of) => ({ ...of, decision: { ...of.decision, question: LONG, context: LONG }, options: of.options.map((o, i) => (i ? o : { ...o, label: LONG, consequence: LONG })) }) }),
  /** Its task is done, and nothing else has moved. */
  since: page('decided', { change: (of) => ({ ...of, changed: [], rests: of.rests ? { ...of.rests, name: task, doneOn: '2027-03-08', lands: null } : null }) }),
  loading: page('mine', { over: { 'decisions.get': undefined } }),
  failed: page('mine', { over: { 'decisions.get': new Refused('INTERNAL_SERVER_ERROR') } }),
  notShared: page('mine', { who: 'yousef', over: { 'decisions.get': new Refused('NOT_FOUND', 404) } }),
};
