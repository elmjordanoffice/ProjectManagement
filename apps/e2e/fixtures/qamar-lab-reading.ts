/**
 * HAND-WRITTEN TEST ANSWERS about the Qamar lab results app agreement (contracts/qamar-lab-contract.docx,
 * docs/knowledge-and-archive.md section 21.2): Deputy's reading of it, which the archive's fixture
 * (apps/server/scripts/fixture-qamar-lab.ts) confirms through the routes, and the end-to-end server
 * serves. They were written by a person for these tests and the demo; they are not model output and
 * must never be presented as Deputy's work. Every run they answer records its model as
 * "hand-written-e2e-fixture".
 *
 * The agreement is fictional and written by us, between Sarab Systems and Qamar Health Cluster:
 *   1.1 This Agreement is made between Sarab Systems ("the Supplier") and Qamar Health Cluster ("the
 *       Customer") for the Qamar lab results app.
 *   2.1 The Agreement starts on 1 March 2026.
 *   3.1 The Supplier shall deliver a lab results app through which Qamar's patients see their results.
 *   4.1 The Customer shall approve the hosting environment within ten working days of the Supplier's request.
 *   4.2 The Supplier shall train the clinic staff who release results before the app goes live.
 *   4.3 The Supplier shall deliver the lab results app to Qamar's patients by 30 September 2026.
 *   5.1 Either party may ask for a change in writing; a change binds both parties once both have signed it.
 *   6.1 The Supplier shall give the Customer an acceptance certificate with each delivery.
 *   6.2 The Customer shall return the signed acceptance certificate within ten working days of each delivery.
 *   7.1 The Supplier shall send the Customer a milestone and closure report once the app is accepted.
 *   8.1 The Customer shall pay the fee of SAR 1,200,000.00 in two instalments: 30% on signing and 70% on
 *       acceptance of the delivery under clause 4.3.
 *   8.2 The Customer shall pay each invoice within thirty days of receiving it.
 * It holds no penalty clause, so a question about penalties has nothing to answer it.
 */
import { passageWith } from './demo-reading';

/** Whether the documents Deputy is asked about are the Qamar lab results app agreement. */
export const isQamarLab = (documents: string) => documents.includes('Qamar lab results app');

const cite = (d: string, quote: string, phrase = quote) => ({ passage: passageWith(d, phrase), quote });
const obligation = (owedBy: 'client' | 'supplier', kind: 'report' | 'approval' | 'provide', description: string, more: { dueRule?: string; noticeDays?: number }) => ({
  owedBy,
  kind,
  description,
  dueRule: more.dueRule ?? null,
  recurrence: null,
  noticeDays: more.noticeDays ?? null,
});

export const QAMAR_LAB_READING: Record<'extract_contract' | 'find_issues' | 'ask_questions', (documents: string) => unknown> = {
  extract_contract: (d) => ({
    scope: [
      {
        fields: { statement: "Deliver a lab results app through which Qamar's patients see their results", boundary: 'included' },
        citations: [cite(d, "deliver a lab results app through which Qamar's patients see their results")],
      },
    ],
    deliverables: [],
    acceptance_criteria: [],
    milestones: [{ fields: { title: 'Go-live', date: '2026-09-30', dateRule: null }, citations: [cite(d, "deliver the lab results app to Qamar's patients by 30 September 2026")] }],
    payment_terms: [
      {
        fields: { trigger: 'Signing', amount: null, currency: 'SAR', percentage: 30, daysToPay: null },
        citations: [cite(d, '30% on signing')],
      },
      {
        fields: { trigger: 'Acceptance of the delivery under clause 4.3', amount: null, currency: 'SAR', percentage: 70, daysToPay: null },
        citations: [cite(d, '70% on acceptance of the delivery under clause 4.3')],
      },
      {
        fields: { trigger: 'Each invoice', amount: null, currency: null, percentage: null, daysToPay: 30 },
        citations: [cite(d, 'pay each invoice within thirty days of receiving it')],
      },
    ],
    penalties: [],
    obligations: [
      {
        fields: obligation('client', 'approval', 'Approve the hosting environment', { dueRule: "Within ten working days of the Supplier's request" }),
        citations: [cite(d, "approve the hosting environment within ten working days of the Supplier's request")],
      },
      {
        fields: obligation('client', 'approval', 'Return the signed acceptance certificate', { dueRule: 'Within ten working days of each delivery', noticeDays: 10 }),
        citations: [cite(d, 'return the signed acceptance certificate within ten working days of each delivery')],
      },
      {
        fields: obligation('supplier', 'report', 'Send the Customer a milestone and closure report', { dueRule: 'Once the app is accepted' }),
        citations: [cite(d, 'send the Customer a milestone and closure report once the app is accepted')],
      },
    ],
    parties: [
      { fields: { name: 'Sarab Systems', side: 'supplier' }, citations: [cite(d, 'This Agreement is made between Sarab Systems ("the Supplier")')] },
      { fields: { name: 'Qamar Health Cluster', side: 'client' }, citations: [cite(d, 'Qamar Health Cluster ("the Customer")')] },
    ],
    agreement: [
      {
        fields: { subject: 'Qamar lab results app', startDate: '2026-03-01', startRule: null, finishDate: '2026-09-30', finishRule: null },
        citations: [
          cite(d, 'for the Qamar lab results app'),
          cite(d, 'The Agreement starts on 1 March 2026'),
          cite(d, "deliver the lab results app to Qamar's patients by 30 September 2026"),
        ],
      },
    ],
  }),
  find_issues: () => ({ findings: [] }),
  ask_questions: () => ({ questions: [] }),
};
