/**
 * The demo project's contract and Annex B (packages/db/seed/contract.ts), rendered to PDF and read
 * like any upload, so the demo is held to the same thresholds as the evaluation set. Its deliberate
 * issues: clause 4.3 and Annex B give different dates for the testing release; Annex A is
 * referred to but is not among the documents.
 */
import { ANNEX, ANNEX_TITLE, CONTRACT, CONTRACT_TITLE, type DemoClause } from '../../../db/seed/contract';
import type { Block, EvalContract } from '../types';

function blocks(clauses: DemoClause[], title: string, sectionTitle: (heading: string, n: number) => string): Block[] {
  const out: Block[] = [{ title }];
  let heading: string | null = null;
  let n = 0;
  for (const c of clauses) {
    if (c.clauseRef === null) {
      out.push({ p: c.text });
      continue;
    }
    if (c.heading !== heading) {
      heading = c.heading;
      n++;
      out.push({ section: sectionTitle(c.heading ?? '', n) });
    }
    out.push({ ref: c.clauseRef, clause: c.text });
  }
  return out;
}

export const contract: EvalContract = {
  id: 'demo',
  sector: 'Healthcare software delivery',
  language: 'en',
  documents: [
    {
      kind: 'contract',
      title: CONTRACT_TITLE,
      format: 'pdf',
      header: 'Qamar Health Cluster · Sarab Systems',
      blocks: blocks(CONTRACT, 'Services Agreement', (h, n) => `${n}. ${h}`),
    },
    {
      kind: 'annex',
      title: ANNEX_TITLE,
      format: 'pdf',
      header: 'Annex B',
      blocks: [{ title: 'Annex B – Delivery schedule' }, ...blocks(ANNEX, 'Annex B', (h) => h).slice(1)],
    },
  ],
  expected: {
    items: [
      // Who the contract is between (step 3f-a): the New project sheet fills its client from these.
      { kind: 'party', fields: { name: 'Qamar Health Cluster', side: 'client' }, cites: ['~This Services Agreement is made'] },
      { kind: 'party', fields: { name: 'Sarab Systems', side: 'supplier' }, cites: ['~This Services Agreement is made'] },
      // What the agreement is for and when it starts: a reader might name it or leave it, so neither missed nor extra.
      { kind: 'agreement', fields: { subject: 'Qamar patient portal', startDate: '2027-01-10' }, cites: ['~This Services Agreement is made', '3.1'], optional: true },
      { kind: 'scope', fields: { statement: 'Design, build, test and deploy the Portal', boundary: 'included' }, cites: ['2.1'] },
      { kind: 'scope', fields: { statement: "Integrate the Portal with the hospital information system", boundary: 'included' }, cites: ['2.2'] },
      { kind: 'scope', fields: { statement: 'Train up to forty Client staff as trainers', boundary: 'included' }, cites: ['2.3'] },
      { kind: 'scope', fields: { statement: 'Anything not described in clause 2 or Annex A', boundary: 'excluded' }, cites: ['2.4'] },

      { kind: 'deliverable', fields: { title: 'Solution design document', dueDate: null }, cites: ['4.1', '4.2'] },
      { kind: 'deliverable', fields: { title: 'Release for user acceptance testing', dueDate: '2027-06-15' }, cites: ['4.3'] },
      { kind: 'deliverable', fields: { title: 'Production release' }, cites: ['4.1'] },
      { kind: 'deliverable', fields: { title: 'Training materials' }, cites: ['4.1'] },
      { kind: 'deliverable', fields: { title: 'Operations handbook' }, cites: ['4.1'] },

      { kind: 'milestone', fields: { title: 'Start Date', date: '2027-01-10' }, cites: ['3.1'] },
      { kind: 'milestone', fields: { title: 'Go-live', date: '2027-08-31' }, cites: ['4.4', 'B.2'] },
      { kind: 'milestone', fields: { title: 'Project kick-off', date: '2027-01-17' }, cites: ['B.1'] },
      { kind: 'milestone', fields: { title: 'Solution design document accepted', date: '2027-03-07' }, cites: ['B.1'] },
      { kind: 'milestone', fields: { title: 'Integration with the hospital information system complete', date: '2027-04-30' }, cites: ['B.1'] },
      { kind: 'milestone', fields: { title: 'Release for user acceptance testing', date: '2027-06-22' }, cites: ['B.2'] },
      { kind: 'milestone', fields: { title: 'User acceptance testing complete', date: '2027-08-03' }, cites: ['B.2'] },
      { kind: 'milestone', fields: { title: 'M6 Go-live', date: '2027-08-31' }, cites: ['B.2'], optional: true },
      { kind: 'milestone', fields: { title: 'Production environment ready', date: '2027-05-15' }, cites: ['B.5'], optional: true },

      { kind: 'acceptance_criterion', fields: { criterion: 'Passes the agreed acceptance tests with no open critical or high-severity defects' }, cites: ['7.2'] },
      { kind: 'acceptance_criterion', fields: { criterion: 'Deemed accepted if the Client does not respond' }, cites: ['7.3'], optional: true },

      { kind: 'payment_term', fields: { trigger: 'Signature', percentage: 10 }, cites: ['8.2'] },
      { kind: 'payment_term', fields: { trigger: 'Acceptance of the solution design document', percentage: 20 }, cites: ['8.2'] },
      { kind: 'payment_term', fields: { trigger: 'Acceptance of the release for user acceptance testing', percentage: 30 }, cites: ['8.2'] },
      { kind: 'payment_term', fields: { trigger: 'Go-live', percentage: 30 }, cites: ['8.2'] },
      { kind: 'payment_term', fields: { trigger: 'End of the warranty period', percentage: 10 }, cites: ['8.2'] },
      { kind: 'payment_term', fields: { trigger: 'Each valid invoice', daysToPay: 45 }, cites: ['8.3'] },
      { kind: 'payment_term', fields: { trigger: 'Total fee', amount: 4800000, currency: 'SAR' }, cites: ['8.1'], optional: true },

      { kind: 'penalty', fields: { kind: 'delay', ratePercent: 0.5, ratePer: 'week', capPercent: 10 }, cites: ['9.1', '9.2'] },

      { kind: 'obligation', fields: { owedBy: 'client', kind: 'provide', description: 'Name a project sponsor and a single point of contact' }, cites: ['5.1'] },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'provide', description: 'Provide access to test environments' }, cites: ['5.2'] },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'provide', description: 'Provide anonymised test data' }, cites: ['5.3'] },
      { kind: 'obligation', fields: { owedBy: 'client', description: 'Review each deliverable and accept it or list its defects' }, cites: ['7.1'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'report', recurrence: 'every two weeks' }, cites: ['6.2'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'report', recurrence: 'monthly' }, cites: ['B.3'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'notice', description: 'Notify the Client of any personal data breach', noticeDays: null }, cites: ['11.3'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Correct defects reported during the warranty period' }, cites: ['12.1'] },
      { kind: 'obligation', fields: { owedBy: 'both', kind: 'confidentiality' }, cites: ['13.1'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Appoint a project manager' }, cites: ['6.1'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'both', description: 'Steering committee meets monthly' }, cites: ['6.3'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Assess the effect of a requested change' }, cites: ['10.1'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Store and process patient data within the Kingdom' }, cites: ['11.1'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'approval', description: 'Approve the hosting subcontractor in writing' }, cites: ['11.2', 'B.4'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Resolve critical and high-severity defects' }, cites: ['12.2'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'both', kind: 'notice', noticeDays: 30 }, cites: ['14.1'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Have the production environment ready' }, cites: ['B.5'], optional: true },
    ],
    findings: [
      { kind: 'contradiction', cites: ['4.3', 'B.2'], about: 'The testing release is due on 15 June 2027 in clause 4.3 and on 22 June 2027 in Annex B.' },
      { kind: 'gap', cites: ['1.1', '2.2', '2.4', '12.1'], about: 'Annex A, which describes the Portal and its interfaces, is referred to but is not among the documents.' },
      { kind: 'contradiction', cites: ['6.2', 'B.3'], about: 'Progress reports every two weeks in clause 6.2, monthly in Annex B.', optional: true },
    ],
  },
};
