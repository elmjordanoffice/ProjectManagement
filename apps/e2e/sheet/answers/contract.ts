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
export const said = { ...captured, ...reading, 'reading.written': { ...written, open: [] }, 'reading.state': { ...captured['reading.state'], stands: true, stopped: null }, 'newProject.contractMilestones': { client: null, offered: [], needsRule: [] } } as unknown as Said & Answers;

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

type Dates = Said['reading.written'];
/** The same contract, had it written two of its days in figures and given a month and no day for a third. */
const OPEN = [
  { on: '2027-03-07', was: '7 March 2027', written: '07/03/2027', because: 'two_ways', either: ['2027-03-07', '2027-07-03'] },
  { on: '2027-05-15', was: '15 May 2027', written: 'end of May 2027', because: 'no_day', either: null },
  { on: '2027-08-03', was: '3 August 2027', written: '03/08/2027', because: 'two_ways', either: ['2027-08-03', '2027-03-08'] },
] as const;
const rewritten = (words: string) => OPEN.reduce((all, o) => all.replace(o.was, o.written), words);
export const leavesOpen = (all: Dates): Dates => ({
  ...all,
  days: all.days.filter((d) => !OPEN.some((o) => o.on === d.on)),
  open: OPEN.map(({ on, written: as, because, either }) => ({
    written: as,
    because,
    either: either && [...either],
    on: null,
    places: all.days.find((d) => d.on === on)!.places.map((p) => ({ ...p, sentence: rewritten(p.sentence), day: [p.day[0], p.day[0] + as.length] as [number, number] })),
  })),
});
/** Its facts as the server gives them until somebody has said which day it is: the figures and no day. */
export const inFigures = (all: Said['reading.items']): Said['reading.items'] =>
  all.map((f) => {
    const figures = OPEN.find((o) => o.either && f.citations.some((c) => c.quote.includes(o.was)));
    const words = { ...f, citations: f.citations.map((c) => ({ ...c, quote: rewritten(c.quote), passageText: rewritten(c.passageText) })) };
    return (figures && 'date' in f.fields && f.reviewStatus === 'proposed' ? { ...words, needsConfirmation: 'date_two_ways', fields: { ...f.fields, date: null, dateRule: figures.written } } : words) as Said['reading.items'][number];
  });

/** What the server says once the four that payment requests rest on are confirmed. */
export const confirmed = { ...(set as unknown as Pick<Said, 'contract.setup' | 'contractPage.view'>), 'dates.view': { ...dates, setupConfirmed: true } };
export const closed = {
  'matters.questions': { ...said['matters.questions'], questions: [] },
  'reading.questions': said['reading.questions'].map((q, i) => ({ ...q, status: 'answered' as const, answer: ['15 June 2027 (Clause 4.3)', 'It came by email today.', 'Yes.'][i] ?? 'Yes.', answeredBy: 'Layla Haddad', answeredOn: '2027-03-10' })),
  'reading.findings': said['reading.findings'].map((f, i) => ({ ...f, status: 'resolved' as const, note: ['15 June 2027 (Clause 4.3)', 'It came by email today.', 'Yes.', 'Both: a report every two weeks, and one a month.'][i] ?? null, settledBy: 'Layla Haddad', settledOn: '2027-03-10', answeredIn: said['reading.questions'][i]?.id ?? null })),
};
