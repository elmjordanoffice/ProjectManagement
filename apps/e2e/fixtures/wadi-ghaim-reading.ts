/**
 * HAND-WRITTEN TEST ANSWERS about the Wadi Ghaim contract fixture (contracts/wadi-ghaim-contract.docx,
 * docs/delivery-and-agile.md section 22.2): Deputy's reading of it, with the parties and the agreement's
 * dates the New project sheet fills its details from, and its suggestion of how the work will run. They stand in for the model in the end-to-end tests and the screenshot matrix, so the
 * real reading and the real checks of the suggestion run without an API key. They were written by a
 * person for these tests; they are not model output and must never be presented as Deputy's work.
 * Every run they answer records its model as "hand-written-e2e-fixture".
 *
 * The contract is fictional and written by us, between Sarab Systems and Wadi Ghaim Pharmacies:
 *   1.1 This Agreement is made between Sarab Systems ("the Supplier") and Wadi Ghaim Pharmacies ("the
 *       Customer") for the Wadi Ghaim refill app.
 *   2.1 The Agreement starts on 3 January 2027.
 *   3.1 The Supplier shall build each release in two-week iterations, working with the Customer's
 *       product owner, who sets the order of the work.
 *   3.2 The first release shall be accepted by 29 April 2027.
 *   3.3 The full release shall be accepted by 1 July 2027.
 *   3.4 The Supplier shall complete the rollout to every branch by 29 July 2027.
 *   4.1 The Customer shall pay each invoice within thirty days of receiving it.
 *   5.1 The Customer shall name its product owner within five working days of the start.
 *   6.1 The Supplier shall send the Customer a written progress report every two weeks.
 *   7.1 The Customer shall accept a release, or list its defects, within ten working days of its delivery.
 */
import { passageWith } from './demo-reading';

/** Whether the documents Deputy is asked about are the Wadi Ghaim contract. */
export const isWadiGhaim = (documents: string) => documents.includes('Wadi Ghaim Pharmacies');

const cite = (d: string, quote: string, phrase = quote) => ({ passage: passageWith(d, phrase), quote });
const milestone = (title: string, date: string) => ({ title, date, dateRule: null });
const obligation = (owedBy: 'client' | 'supplier', kind: 'report' | 'approval' | 'provide', description: string, more: { dueRule?: string; recurrence?: string; noticeDays?: number }) => ({
  owedBy,
  kind,
  description,
  dueRule: more.dueRule ?? null,
  recurrence: more.recurrence ?? null,
  noticeDays: more.noticeDays ?? null,
});

export const WADI_GHAIM_READING: Record<'extract_contract' | 'find_issues' | 'ask_questions', (documents: string) => unknown> = {
  extract_contract: (d) => ({
    scope: [
      {
        fields: { statement: 'Build the Wadi Ghaim refill app release by release, in two-week iterations with the Customer’s product owner', boundary: 'included' },
        citations: [cite(d, "build each release in two-week iterations, working with the Customer's product owner")],
      },
    ],
    deliverables: [],
    acceptance_criteria: [],
    // Three milestones, so "Add the contract's milestones" offers exactly these once they are confirmed.
    milestones: [
      { fields: milestone('First release accepted', '2027-04-29'), citations: [cite(d, 'The first release shall be accepted by 29 April 2027')] },
      { fields: milestone('Full release accepted', '2027-07-01'), citations: [cite(d, 'The full release shall be accepted by 1 July 2027')] },
      { fields: milestone('Rollout complete', '2027-07-29'), citations: [cite(d, 'complete the rollout to every branch by 29 July 2027')] },
    ],
    payment_terms: [
      { fields: { trigger: 'Each invoice', amount: null, currency: null, percentage: null, daysToPay: 30 }, citations: [cite(d, 'pay each invoice within thirty days of receiving it')] },
    ],
    penalties: [],
    obligations: [
      {
        fields: obligation('client', 'provide', 'Name its product owner', { dueRule: 'Within five working days of the start' }),
        citations: [cite(d, 'name its product owner within five working days of the start')],
      },
      {
        fields: obligation('client', 'approval', 'Accept a release or list its defects', { dueRule: 'Within ten working days of its delivery', noticeDays: 10 }),
        citations: [cite(d, 'accept a release, or list its defects, within ten working days of its delivery')],
      },
      {
        fields: obligation('supplier', 'report', 'Send the Customer a written progress report', { recurrence: 'Every two weeks' }),
        citations: [cite(d, 'send the Customer a written progress report every two weeks')],
      },
    ],
    // Who the agreement is between (clause 1.1), and what it is for with its start (clause 2.1) and the day
    // its work must be complete (clause 3.4): the New project sheet fills its details from these.
    parties: [
      { fields: { name: 'Sarab Systems', side: 'supplier' }, citations: [cite(d, 'This Agreement is made between Sarab Systems ("the Supplier")')] },
      { fields: { name: 'Wadi Ghaim Pharmacies', side: 'client' }, citations: [cite(d, 'Wadi Ghaim Pharmacies ("the Customer")')] },
    ],
    agreement: [
      {
        fields: { subject: 'Wadi Ghaim refill app', startDate: '2027-01-03', startRule: null, finishDate: '2027-07-29', finishRule: null },
        citations: [
          cite(d, 'for the Wadi Ghaim refill app'),
          cite(d, 'The Agreement starts on 3 January 2027'),
          cite(d, 'complete the rollout to every branch by 29 July 2027'),
        ],
      },
    ],
  }),
  find_issues: () => ({ findings: [] }),
  ask_questions: () => ({ questions: [] }),
};

/** The sentence on clause 3.1, in the language the instruction asks for. */
const iterations = (d: string, ar: boolean) => ({
  text: ar
    ? 'يطلب العقد بناء كل إصدار في دورات مدتها أسبوعان بالتعاون مع مالك المنتج لدى العميل (البند 3.1).'
    : 'The contract asks for each release to be built in two-week iterations with the customer’s product owner (Clause 3.1).',
  citations: [cite(d, "build each release in two-week iterations, working with the Customer's product owner")],
});

/** The sentence on clauses 3.2 and 3.4. */
const dates = (d: string, ar: boolean) => ({
  text: ar
    ? 'ويحدد أيضًا مواعيد لقبول كل إصدار، ولإتمام التشغيل في جميع الفروع بحلول 29 يوليو 2027 (البندان 3.2 و3.4).'
    : 'It also fixes acceptance dates for each release and a rollout to every branch by 29 July 2027 (Clauses 3.2 and 3.4).',
  citations: [cite(d, 'The first release shall be accepted by 29 April 2027'), cite(d, 'complete the rollout to every branch by 29 July 2027')],
});

const arabic = (instruction: string) => instruction.includes('Write the sentences in Arabic');

/**
 * `suggest_approach` (section 4.4): Mixed, in two sentences, each citing clauses whose quotes are in
 * the contract word for word. Both are kept.
 */
export function wadiGhaimApproach(documents: string, instruction: string) {
  const ar = arabic(instruction);
  return { approach: 'hybrid', sentences: [iterations(documents, ar), dates(documents, ar)] };
}

/**
 * The dropped case (section 22.2): the same first sentence, and a second that cites clause 3.3 with
 * the quote "accepted by 1 June 2027", which is not in it, so code drops it: "Kept 1, dropped 1".
 */
export function wadiGhaimApproachDropped(documents: string, instruction: string) {
  const ar = arabic(instruction);
  return {
    approach: 'hybrid',
    sentences: [
      iterations(documents, ar),
      {
        text: ar ? 'ويُقبل الإصدار الكامل بحلول 1 يونيو 2027 (البند 3.3).' : 'The full release is accepted by 1 June 2027 (Clause 3.3).',
        citations: [{ passage: passageWith(documents, 'The full release shall be accepted'), quote: 'accepted by 1 June 2027' }],
      },
    ],
  };
}
