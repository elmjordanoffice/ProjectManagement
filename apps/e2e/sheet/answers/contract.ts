/** What the demo project's server said on 10 March 2027, for the stories of the contract, its paper and the files beside it. */
import type { AppRouterOutputs } from '@almodeer/server/router';
import captured from '../answers/contract.json';
import set from '../answers/contractConfirmed.json';
import rules from '../answers/contractRules.json';
import written from '../answers/contractWritten.json';
import type { Answers } from '../served';

/** Once every fact of its contract was checked. */
export interface Said {
  'projects.list': AppRouterOutputs['projects']['list'];
  'projects.document': AppRouterOutputs['projects']['document'];
  'projects.documents': AppRouterOutputs['projects']['documents'];
  'reading.state': AppRouterOutputs['reading']['state'];
  'reading.written': AppRouterOutputs['reading']['written'];
  'reading.items': AppRouterOutputs['reading']['items'];
  'reading.findings': AppRouterOutputs['reading']['findings'];
  'reading.questions': AppRouterOutputs['reading']['questions'];
  'matters.questions': AppRouterOutputs['matters']['questions'];
  'dates.view': AppRouterOutputs['dates']['view'];
  'contract.setup': AppRouterOutputs['contract']['setup'];
  'contract.propose': AppRouterOutputs['contract']['propose'];
  'contractPage.view': AppRouterOutputs['contractPage']['view'];
}
/** What code reads in a promise's clause, and the dates a rule gives. */
const reading = {
  'dates.propose': ({ factId }: { factId: string }) => rules.proposals.find((p) => p.proposal.rule.fact.id === factId) ?? rules.proposals[0],
  'dates.preview': rules['dates.preview'],
  'dates.fromClause': ({ quote }: { quote: string }) => ({ quote, reading: { proposal: { mode: 'on_event', event: 'change_request', offset: { n: 10, unit: 'working_days', direction: 'after' } }, unread: [], conflict: null } }),
};
export const said = { ...captured, ...reading, 'reading.written': written, 'reading.state': { ...captured['reading.state'], stands: true, stopped: null } } as unknown as Said & Answers;

export const project = said['projects.list'][0]!;
export const as = (over: Partial<typeof project>) => ({ 'projects.list': [{ ...project, ...over }] });
export const state = said['reading.state'];
export const counts = state.counts!;
/** Before its first reading has finished: nothing has come of it yet. */
export const noneRead: Said['reading.state'] = { ...state, stands: false, run: null, counts: null };
export const noDeputy = { available: false as const, reason: 'no_key' as const };
export const days = said['reading.written'];
export const view = said['contractPage.view'];
export const dates = said['dates.view'];
export const setup = said['contract.setup'];

/** What the server says once the four that payment requests rest on are confirmed. */
export const confirmed = { ...(set as unknown as Pick<Said, 'contract.setup' | 'contractPage.view'>), 'dates.view': { ...dates, setupConfirmed: true } };
export const closed = {
  'matters.questions': { ...said['matters.questions'], questions: [] },
  'reading.questions': said['reading.questions'].map((q, i) => ({ ...q, status: 'answered' as const, answer: ['15 June 2027 (Clause 4.3)', 'It came by email today.', 'Yes.'][i] ?? 'Yes.', answeredOn: '2027-03-10' })),
  'reading.findings': said['reading.findings'].map((f, i) => ({ ...f, status: 'resolved' as const, note: ['15 June 2027 (Clause 4.3)', 'It came by email today.', 'Yes.', 'Both: a report every two weeks, and one a month.'][i] ?? null })),
};
