import { useEffect } from 'react';
import DecisionPage from '@/decisions/DecisionPage';
import { changes, decisionOf, readBy, type Reader } from '../answers/p3Decisions';
import { Refused, served, type Answers } from '../served';

type State = Parameters<typeof decisionOf>[0];
type Got = ReturnType<typeof decisionOf>;

/** A decision's page as one of its readers opens it, after a press or two on what it offers, by its words in either language. */
function page(state: State, { who = 'layla', change, over = {}, press = [] }: { who?: Reader; change?: (of: Got) => Got; over?: Answers; press?: readonly RegExp[] } = {}) {
  const of = decisionOf(state, who);
  const answers = { ...readBy(who), ...changes, 'decisions.get': change ? change(of) : of, ...over };
  return served({ at: `/plan/decisions/${of.decision.id}`, params: { id: of.decision.id }, answers }, function Pressed() {
    useEffect(() => {
      let at = 0;
      const tick = setInterval(() => {
        if (at === press.length) {
          clearInterval(tick);
          return;
        }
        const found = Array.from(document.querySelectorAll<HTMLElement>('main button, main a, button, [role="menuitem"]')).find((x) => press[at]!.test(x.getAttribute('aria-label') ?? x.textContent ?? '') || press[at]!.test(x.textContent ?? ''));
        if (!found) return;
        found.click();
        at += 1;
      }, 150);
      return () => clearInterval(tick);
    }, []);
    return <DecisionPage space="plan" />;
  });
}

const more = /^More$|^المزيد$/;
const task = 'Client review of the design';
const LONG = 'Whether the integration with the hospital information system and the national appointments exchange is built by one team over two sprints or by the vendor’s own engineers under the framework agreement';

export default {
  /** Asked of the sponsor, and read by the project manager who asked it. */
  waits: page('asked'),
  reminded: page('asked', { change: (of) => ({ ...of, ask: { ...of.ask!, remindedOn: of.today } }) }),
  past: page('asked', { change: (of) => ({ ...of, decision: { ...of.decision, decideBy: '2027-03-07', late: true } }) }),
  escalated: page('escalated'),
  coManager: page('asked', { who: 'hana' }),
  /** The sponsor, who answers it. */
  answer: page('asked', { who: 'omar' }),
  approving: page('asked', { who: 'omar', press: [/^Approve|^الموافقة/] }),
  notSent: page('asked', { who: 'omar', over: { 'sponsor.answer': new Refused('INTERNAL_SERVER_ERROR') }, press: [/^Approve|^الموافقة/] }),
  /** The project manager decides it. */
  own: page('mine'),
  hosting: page('hosting'),
  chosen: page('hosting', { press: [/^Ask Qamar|^Take/] }),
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
  /** The panels it opens. */
  menu: page('mine', { press: [more] }),
  asksSponsor: page('mine', { press: [more, /^Ask the sponsor|^عرضه على/] }),
  changes: page('mine', { press: [more, /^Change the question|^تعديل/] }),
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
