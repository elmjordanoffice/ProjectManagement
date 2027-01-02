import type { AppRouterOutputs } from '@almodeer/server/router';
import Today from '../../../app/app/(app)/today/index';
import manager from '../answers/p1-today.json';
import { Pressed, type Name } from '../pressed';
import { Refused, served, type Answers } from '../served';
import { BUDGET } from './p1Living';

type Asked = AppRouterOutputs['ask']['question'];
type Quoted = NonNullable<Asked['answer']>['sentences'][number]['quotes'][number];
type Beneath = AppRouterOutputs['ask']['results'];

/** What was asked of all of a person's projects in the last days, as the demo's Deputy answers it by hand (apps/e2e/fixtures/demo-ask.ts). */
const LAB = { id: 'qlr', name: 'Qamar lab results app', code: 'QLR', archived: false };
const asked = (id: string, question: string, over: Partial<Asked> = {}): Asked => ({ id, projectId: null, scope: 'all', question, language: 'en', state: 'answered', answer: null, askedAt: '2027-03-10T08:00:00Z', handWritten: true, feedback: null, ...over });
const outcome = (over: Partial<NonNullable<Asked['answer']>>): NonNullable<Asked['answer']> => ({ outcome: 'answer', refusal: null, place: 'none', kept: 0, dropped: 0, read: 6, sentences: [], ...over });

const clause: Quoted = {
  quote: 'approve the hosting environment within ten working days',
  source: { kind: 'passage', id: 'c41', refId: 'agreement', sub: 'contract', projectId: LAB.id, projectName: LAB.name, archived: false, title: 'Qamar lab results app agreement', label: '4.1', date: null },
};
const lesson: Quoted = {
  quote: 'approved the hosting environment seven weeks after our request',
  source: { kind: 'org_lesson', id: 'l1', refId: null, sub: 'lesson', projectId: LAB.id, projectName: LAB.name, archived: false, title: 'Hosting approval took seven weeks, not the contract’s ten working days', label: null, date: '2026-11-23' },
};

const PENALTY = 'What penalty applies if the app is late?';
const HOSTING = 'How long did Qamar take to approve hosting?';
const nothing = asked('penalty', PENALTY, { state: 'not_found', answer: outcome({ outcome: 'not_found', terms: ['penalty', 'late delivery'] }) });
const answered = asked('hosting', HOSTING, {
  answer: outcome({
    kept: 2,
    sentences: [
      { text: 'The approval came seven weeks after the request.', quotes: [lesson] },
      { text: 'Clause 4.1 of the agreement allows ten working days for it.', quotes: [clause] },
    ],
  }),
});

const passage = (id: string, clauseRef: string, text: string): Beneath['hits'][number] => ({ project: LAB, hit: { kind: 'passage', id, documentId: 'agreement', documentTitle: 'Qamar lab results app agreement', clauseRef, text } });
const lines: Beneath = {
  hits: [
    passage('c92', '9.2', 'Penalties under this clause shall not exceed 10% of the total fee.'),
    passage('c91', '9.1', 'If the Supplier delivers a deliverable after its date in Annex 1, the Supplier pays a penalty of 0.5% of the total fee for each full week of delay.'),
  ],
};

const SEARCH: Name = /^(Search|البحث|بحث)/;
/** Search as it stands over Today, with one of the last questions opened again, and what is pressed after that. */
const at = (one: Asked, over: Answers = {}, then: readonly Name[] = []) => {
  const each: readonly Name[] = [SEARCH, new RegExp(`^${one.question.replace('?', '\\?')}`), ...then];
  return served({ at: '/today', answers: { ...manager, 'budget.forecast': BUDGET, 'ask.offered': { offered: true, limit: 500 }, 'ask.mine': { questions: [one] }, 'ask.question': one, 'ask.results': lines, ...over } }, () => (
    <Pressed each={each}>
      <Today />
    </Pressed>
  ));
};

export default {
  /** Deputy gave no answer, and its search found two clauses: they lead. */
  matching: at(nothing),
  nothing: at(nothing, { 'ask.results': { hits: [] } }),
  looking: at(nothing, { 'ask.results': undefined }),
  unread: at(nothing, { 'ask.results': new Refused('INTERNAL_SERVER_ERROR', 500) }),
  answer: at(answered),
  /** What an answer holds opens over search. */
  more: at(answered, {}, [['More for this question', 'المزيد لهذا السؤال']]),
  demo: at(answered, {}, [['Demo, written by hand', 'تجريبي، مكتوب يدويًا']]),
  /** Deputy doesn't compare people, and couldn't answer at all: code words both, so neither has the mark of what was written by hand. */
  refused: at(asked('slowest', 'Who on the team is the slowest?', { state: 'refused', answer: outcome({ outcome: 'refused', refusal: 'person' }) })),
  failed: at(asked('warranty', 'Which clause covers the warranty?', { state: 'failed' })),
};
