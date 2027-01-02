import { changeLabel, deliveredOf, type ContractItemKind, type ItemFields, type QualityStatus } from '@almodeer/domain';
import type { DatesView } from '../../../living/data';
import type { ChangeItem } from '../../../money/data';
import type { Check, DeliverablesData, GapList } from '../../data';
import type { ContractText, ReadItem, ScopeReads } from '../compose';

/** The demo project as the server gives it to Scope and quality: for the tests of what the page makes of it, and to look at the page. */

export const TODAY = '2027-03-10';
export const TITLE = 'Services agreement: Qamar patient portal';

const CLAUSES: Record<string, { page: number; text: string }> = {
  '2.1': { page: 1, text: 'The Supplier shall design, build, test and deploy the Portal, including appointment booking, test results, prescription renewal requests and secure messaging with care teams.' },
  '2.2': { page: 1, text: "The Supplier shall integrate the Portal with the Client's hospital information system through the interfaces listed in Annex A." },
  '2.4': { page: 1, text: 'Anything not described in this clause or in Annex A is outside the scope of this Agreement and may be added only through clause 10.' },
  '4.1': {
    page: 2,
    text: 'The Supplier shall deliver: (a) the solution design document; (b) the Portal release for user acceptance testing; (c) the production release; (d) the training materials; and (e) the operations handbook.',
  },
  '4.2': { page: 2, text: 'The solution design document is due forty-five (45) days after the Start Date.' },
  '4.3': { page: 2, text: 'The release for user acceptance testing is due on 15 June 2027.' },
  '7.1': { page: 3, text: 'The Client shall review each deliverable and either accept it or list its defects in writing within ten (10) working days of receipt.' },
  '7.2': { page: 3, text: 'The Portal release is accepted when it passes the acceptance tests agreed in the solution design document with no open critical or high-severity defects.' },
  '7.3': { page: 3, text: 'If the Client does not respond within the period in clause 7.1, the deliverable is deemed accepted.' },
  '8.2': {
    page: 3,
    text: 'Fees are paid as follows: 10% on signature; 20% on acceptance of the solution design document; 30% on acceptance of the release for user acceptance testing; 30% on Go-live; and 10% at the end of the warranty period.',
  },
  '10.1': { page: 4, text: 'Either party may request a change in writing. The Supplier shall assess its effect on scope, schedule and fees within ten (10) working days.' },
  '10.2': { page: 4, text: 'No change is binding until both parties have signed a change order.' },
};

export const contract: ContractText = {
  id: 'contract',
  title: TITLE,
  language: 'en',
  passages: Object.entries(CLAUSES).map(([clauseRef, { page, text }]) => ({ id: `passage-${clauseRef}`, page, clauseRef, text })),
};

export function item<K extends ContractItemKind>(kind: K, id: string, clause: string, quote: string, fields: ItemFields<K>, reviewStatus: ReadItem['reviewStatus'] = 'confirmed'): ReadItem {
  const { page, text } = CLAUSES[clause]!;
  return {
    id,
    kind,
    fields,
    extractedFields: null,
    origin: 'extracted',
    reviewStatus,
    needsConfirmation: null,
    rejectionReason: null,
    note: null,
    reviewedOn: TODAY,
    version: 1,
    citations: [
      {
        citationId: `cite-${id}`,
        passageId: `passage-${clause}`,
        documentId: contract.id,
        documentTitle: TITLE,
        documentKind: 'contract',
        language: 'en',
        clauseRef: clause,
        heading: '',
        page,
        quote,
        start: text.indexOf(quote),
        end: text.indexOf(quote) + quote.length,
        passageText: text,
      },
    ],
    added: null,
    sameAs: null,
  } as unknown as ReadItem;
}

/** The same fact as somebody wrote it down themselves, with its clause or without one. */
export const byHand = (fact: ReadItem, more: Partial<ReadItem> = {}): ReadItem => ({ ...fact, origin: 'manual', citations: [], added: { by: 'Layla Haddad', on: '2027-03-04' }, ...more });

const deliverable = (id: string, clause: string, quote: string, title: string) => item('deliverable', id, clause, quote, { title, dueDate: null, dueRule: null, description: null });
const pays = (id: string, percentage: number, trigger: string) => item('payment_term', id, '8.2', `${percentage}% on`, { trigger, percentage, amount: null, currency: null, daysToPay: null });
const criterion = (id: string, clause: string, quote: string, words: string, about: string | null) => item('acceptance_criterion', id, clause, quote, { criterion: words, measurable: true, deliverable: about });

export const TEST = 'Passes the acceptance tests agreed in the solution design document with no open critical or high-severity defects';

export const ITEMS: readonly ReadItem[] = [
  item('scope', 'in-1', '2.1', 'design, build, test and deploy the Portal, including appointment booking', { boundary: 'included', statement: 'Design, build, test and deploy the patient portal' }),
  item('scope', 'in-2', '2.2', "integrate the Portal with the Client's hospital information system", { boundary: 'included', statement: 'Integrate the portal through the interfaces in Annex A' }),
  item('scope', 'out-1', '2.4', 'is outside the scope of this Agreement', { boundary: 'excluded', statement: 'Anything not described in clause 2 or in Annex A' }),
  deliverable('design', '4.2', 'due forty-five (45) days after the Start Date', 'Solution design document'),
  deliverable('uat', '4.3', 'is due on 15 June 2027', 'Release for user acceptance testing'),
  deliverable('production', '4.1', 'the production release', 'Production release'),
  deliverable('training', '4.1', 'the training materials', 'Training materials'),
  deliverable('handbook', '4.1', 'the operations handbook', 'Operations handbook'),
  criterion('test-7.2', '7.2', 'passes the acceptance tests agreed in the solution design document with no open critical or high-severity defects', TEST, 'Portal release'),
  criterion('test-7.3', '7.3', 'the deliverable is deemed accepted', 'A deliverable is deemed accepted if the Client does not respond within the review period', null),
  pays('pay-1', 10, 'Signature'),
  pays('pay-2', 20, 'Acceptance of the solution design document'),
  pays('pay-3', 30, 'Acceptance of the release for user acceptance testing'),
  pays('pay-4', 30, 'Go-live'),
  pays('pay-5', 10, 'End of the warranty period'),
  item('obligation', 'review', '7.1', 'within ten (10) working days of receipt', {
    kind: 'approval',
    owedBy: 'client',
    dueRule: 'Within ten working days of receipt',
    noticeDays: 10,
    recurrence: null,
    description: 'Review each deliverable and accept it or list its defects in writing',
  }),
];

type Row = DeliverablesData['deliverables'][number];

const WORK: Record<string, [id: string, name: string, due: string]> = {
  design: ['m-design', 'Solution design accepted', '2027-03-07'],
  uat: ['m-uat', 'Release for user acceptance testing', '2027-06-15'],
  production: ['m-live', 'Go-live', '2027-08-31'],
  training: ['t-trainers', 'Train forty client staff as trainers', '2027-07-18'],
  handbook: ['t-close', 'Hand over and close the project', '2027-09-26'],
};

export const keyOf = (id: string) => `key-${id}`;

/** The five deliverables, with what is said of any of them. */
export const deliverables = (more: Partial<Record<string, Partial<Row>>> = {}): DeliverablesData =>
  ({
    managed: true,
    today: TODAY,
    unattached: [],
    deliverables: ITEMS.filter(({ kind }) => kind === 'deliverable').map(({ id, fields }): Row => {
      const [taskId, name, due] = WORK[id]!;
      return {
        factId: id,
        key: keyOf(id),
        label: (fields as ItemFields<'deliverable'>).title,
        hasCriteria: false,
        taskId: null,
        taskName: null,
        suggested: { taskId, name, due, or: null },
        deliveredOn: null,
        reviewEnds: null,
        acceptedOn: null,
        acceptedBy: null,
        bySilence: false,
        ...more[id],
      };
    }),
  }) as DeliverablesData;

/** It hangs on its milestone. */
export const linked = (id: string, more: Partial<Row> = {}): Partial<Row> => ({ taskId: WORK[id]![0], taskName: WORK[id]![1], suggested: null, ...more });

export const check = (id: string, on: string, words: string, status: QualityStatus = 'not_checked', more: Partial<Check> = {}): Check => ({
  id,
  subjectKind: 'deliverable',
  subjectKey: `deliverable:${keyOf(on)}`,
  subject: (ITEMS.find((one) => one.id === on)!.fields as ItemFields<'deliverable'>).title,
  check: words,
  criterion: null,
  status,
  evidenceNote: null,
  hasEvidence: false,
  checkedBy: status === 'not_checked' ? null : 'Layla Haddad',
  checkedOn: status === 'not_checked' ? null : '2027-03-08',
  state: 'confirmed',
  origin: 'manager',
  version: 1,
  ...more,
});

const task = (id: string, name: string, due: string, milestone: boolean, deadlines: readonly string[] = [due]) => ({
  id,
  name,
  milestone,
  summary: false,
  status: 'not_started',
  due,
  deadlines: milestone ? deadlines.map((date) => ({ date, source: '' })) : [],
  late: due < TODAY,
  delivered: null,
});

export const TASKS = [
  task('m-design', 'Solution design accepted', '2027-03-07', true),
  task('m-uat', 'Release for user acceptance testing', '2027-06-15', true, ['2027-06-15', '2027-06-22']),
  task('m-live', 'Go-live', '2027-08-31', true),
  task('t-materials', 'Prepare the training materials', '2027-07-04', false),
  task('t-trainers', 'Train forty client staff as trainers', '2027-07-18', false),
  task('t-close', 'Hand over and close the project', '2027-09-26', false),
] as unknown as ScopeReads['tasks'];

const rule = (id: string, event: string, owedBy: string, clause: string, more: object = {}) => ({ rule: { id, mode: 'on_event', status: 'active', event, owedBy, offset: { n: 10, unit: 'working_days', direction: 'after' }, clause, fact: null, onSilence: 'nothing', silence: null, ...more } });

/** The plan, one of its milestones delivered and waiting for the client. */
export const deliveredWork = (id: string, on: string): ScopeReads['tasks'] =>
  TASKS.map((one) => (one.id === WORK[id]![0] ? { ...one, late: false, delivered: deliveredOf({ status: one.status, deliveredOn: on, deliveredTo: 'client', dates: one.deadlines.map(({ date }) => date) }) } : one));

/** The date rules that a manager confirmed: the client's ten working days to answer a delivery, and ours to weigh a request. */
export const dates = (confirmed = true): DatesView =>
  ({
    today: TODAY,
    groups: {
      earlier: [],
      passed: [],
      coming_up: [],
      later: [],
      waiting: confirmed ? [rule('review-rule', 'delivery', 'client', '7.1', { fact: { id: 'review' }, onSilence: 'deemed_accepted', silence: { id: 'test-7.3' } }), rule('request-rule', 'request', 'supplier', '10.1')] : [],
    },
  }) as unknown as DatesView;

export const gaps = (dismissed: GapList['dismissed'] = [], open: GapList['open'] = []): GapList => ({ open, dismissed }) as GapList;

/** Someone said that a deliverable needs no criteria. */
export const excusedGap = (id: string, reason: string) =>
  ({ check: 'deliverable_without_criteria', target: { kind: 'deliverable', factId: id, key: keyOf(id) }, key: `gap-${id}`, answer: { reason, by: 'Layla Haddad', on: '2027-03-09' } }) as unknown as GapList['dismissed'][number];

export const openGap = (id: string, count: number) =>
  ({ check: 'accepted_with_open_checks', target: { kind: 'deliverable', factId: id, key: keyOf(id) }, key: `open-${id}`, params: { count }, earlier: null }) as unknown as GapList['open'][number];

/** A delivery of a milestone of the plan. */
export const handedOver = (id: string, status: ScopeReads['deliveries'][number]['status'], on = '2027-03-01'): ScopeReads['deliveries'][number] => ({
  task: { id, name: TASKS.find((one) => one.id === id)?.name ?? id },
  status,
  deliveredOn: on,
  acceptedOn: status === 'accepted' ? '2027-03-09' : null,
  deemedOn: status === 'deemed' ? '2027-03-09' : null,
});

export const reads = (more: Partial<ScopeReads> = {}): ScopeReads => ({
  readOnly: false,
  deliverables: deliverables(),
  checks: { canManage: true, checks: [], drafts: [] },
  gaps: gaps(),
  items: ITEMS,
  tasks: TASKS,
  dates: dates(),
  deliveries: [],
  links: [],
  ...more,
});

export const request = (number: number, words: string, more: Partial<ChangeItem> = {}): ChangeItem => ({
  id: `request-${number}`,
  number,
  label: changeLabel(number),
  origin: 'client',
  request: words,
  from: null,
  receivedOn: TODAY,
  assessBy: '2027-03-24',
  assessRule: { id: 'request-rule', label: 'Assess a requested change', clause: '10.1' },
  status: 'assessing',
  decision: null,
  document: null,
  parts: null,
  version: 1,
  ...more,
});
