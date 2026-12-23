/**
 * Fictional. A managed hosting agreement with a separate service-level annex. Deliberate issues:
 * the availability target differs between clause 4.1 and the annex; nothing says how the migration
 * is accepted; "promptly" is the only deadline for security patches.
 */
import type { EvalContract } from '../types';

export const contract: EvalContract = {
  id: 'en-01-hosting',
  sector: 'IT managed hosting',
  language: 'en',
  documents: [
    {
      kind: 'contract',
      title: 'Managed hosting agreement',
      format: 'pdf',
      header: 'Nahr Logistics · Managed hosting agreement',
      blocks: [
        { title: 'Managed Hosting Agreement' },
        { p: 'This Agreement is made on 4 March 2027 between Nahr Logistics Company ("the Customer") and Sahab Cloud Services ("the Provider").' },
        { section: '1. Services' },
        { ref: '1.1', clause: "The Provider shall host the Customer's warehouse management system on dedicated servers in the Provider's Dammam data centre." },
        { ref: '1.2', clause: "The Provider shall migrate the Customer's existing system and data from the Customer's premises to the hosted environment." },
        { ref: '1.3', clause: 'The Provider shall back up all Customer data daily and keep each backup for thirty (30) days.' },
        { ref: '1.4', clause: "Support for the warehouse management software itself is not part of the Services and remains with the software's vendor." },
        { section: '2. Term and dates' },
        { ref: '2.1', clause: 'The Services start on 1 April 2027 and continue for thirty-six (36) months.' },
        { ref: '2.2', clause: 'The Provider shall deliver a migration plan within ten (10) business days of the start date.' },
        { ref: '2.3', clause: 'The migration shall be complete by 30 June 2027.' },
        { section: '3. Customer responsibilities' },
        { ref: '3.1', clause: 'The Customer shall give the Provider remote access to the existing servers within five (5) business days of the start date.' },
        { ref: '3.2', clause: 'The Customer shall approve or comment on the migration plan within five (5) business days of receiving it.' },
        { section: '4. Service levels' },
        { ref: '4.1', clause: 'The hosted environment shall be available 99.9% of each calendar month, measured as set out in Annex A.' },
        { ref: '4.2', clause: 'The Provider shall apply security patches promptly.' },
        { ref: '4.3', clause: 'The Provider shall send the Customer a service report every month.' },
        { section: '5. Fees and payment' },
        { ref: '5.1', clause: 'The one-time migration fee is SAR 120,000, payable on completion of the migration.' },
        { ref: '5.2', clause: 'The monthly hosting fee is SAR 38,500, invoiced monthly in advance.' },
        { ref: '5.3', clause: 'The Customer shall pay each invoice within thirty (30) days of the invoice date.' },
        { section: '6. Service credits' },
        { ref: '6.1', clause: 'For each full 0.1% by which availability falls short of the target in a month, the Provider shall credit 5% of that month\'s hosting fee.' },
        { ref: '6.2', clause: "Service credits in any month shall not exceed 30% of that month's hosting fee." },
        { section: '7. Security and confidentiality' },
        { ref: '7.1', clause: 'The Provider shall notify the Customer of any security incident affecting Customer data within twelve (12) hours of detecting it.' },
        { ref: '7.2', clause: "Each party shall keep the other's confidential information confidential during this Agreement and for three (3) years after it ends." },
        { section: '8. Ending the Agreement' },
        { ref: '8.1', clause: 'Either party may end this Agreement by giving ninety (90) days\' written notice after the first twelve (12) months.' },
        { ref: '8.2', clause: 'On ending, the Provider shall return all Customer data in an agreed format within fifteen (15) business days.' },
        { p: 'Signed for the Customer and for the Provider on the date above.' },
      ],
    },
    {
      kind: 'annex',
      title: 'Annex A: service levels',
      format: 'pdf',
      header: 'Annex A · Service levels',
      blocks: [
        { title: 'Annex A – Service Levels' },
        { ref: 'A.1', clause: 'Availability target: 99.5% per calendar month, excluding planned maintenance.' },
        { ref: 'A.2', clause: 'Planned maintenance takes place on Fridays between 01:00 and 05:00, with at least five (5) days\' notice to the Customer.' },
        { ref: 'A.3', clause: 'Priority 1 incidents are responded to within thirty (30) minutes, at any hour.' },
        { ref: 'A.4', clause: 'Priority 2 incidents are responded to within four (4) hours during business hours.' },
      ],
    },
  ],
  expected: {
    items: [
      // Who the contract is between (step 3f-a): the New project sheet fills its client from these.
      { kind: 'party', fields: { name: 'Nahr Logistics Company', side: 'client' }, cites: ['~This Agreement is made'] },
      { kind: 'party', fields: { name: 'Sahab Cloud Services', side: 'supplier' }, cites: ['~This Agreement is made'] },
      // What the agreement is for and when it starts: a reader might name it or leave it, so neither missed nor extra.
      { kind: 'agreement', fields: { startDate: '2027-04-01' }, cites: ['2.1'], optional: true },
      { kind: 'scope', fields: { statement: "Host the warehouse management system on dedicated servers in the Dammam data centre", boundary: 'included' }, cites: ['1.1'] },
      { kind: 'scope', fields: { statement: 'Migrate the existing system and data to the hosted environment', boundary: 'included' }, cites: ['1.2'] },
      { kind: 'scope', fields: { statement: 'Back up all Customer data daily, keeping each backup thirty days', boundary: 'included' }, cites: ['1.3'] },
      { kind: 'scope', fields: { statement: 'Support for the warehouse management software itself', boundary: 'excluded' }, cites: ['1.4'] },

      { kind: 'deliverable', fields: { title: 'Migration plan', dueDate: null }, cites: ['2.2'] },
      { kind: 'deliverable', fields: { title: 'Migration complete', dueDate: '2027-06-30' }, cites: ['2.3'], optional: true },
      { kind: 'deliverable', fields: { title: 'Monthly service report' }, cites: ['4.3'], optional: true },

      { kind: 'milestone', fields: { title: 'Services start', date: '2027-04-01' }, cites: ['2.1'] },
      { kind: 'milestone', fields: { title: 'Migration complete', date: '2027-06-30' }, cites: ['2.3'] },

      { kind: 'acceptance_criterion', fields: { criterion: 'Availability of 99.9% of each calendar month' }, cites: ['4.1'], optional: true },

      { kind: 'payment_term', fields: { trigger: 'Completion of the migration', amount: 120000, currency: 'SAR' }, cites: ['5.1'] },
      { kind: 'payment_term', fields: { trigger: 'Monthly hosting fee, invoiced monthly in advance', amount: 38500, currency: 'SAR' }, cites: ['5.2'] },
      { kind: 'payment_term', fields: { trigger: 'Each invoice', daysToPay: 30 }, cites: ['5.3'] },

      { kind: 'penalty', fields: { kind: 'performance', ratePercent: 5, rateBase: "month's hosting fee", capPercent: 30 }, cites: ['6.1', '6.2'] },

      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'report', recurrence: 'monthly' }, cites: ['4.3'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'notice', description: 'Notify the Customer of any security incident affecting Customer data', noticeDays: null }, cites: ['7.1'] },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'provide', description: 'Give remote access to the existing servers' }, cites: ['3.1'] },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'approval', description: 'Approve or comment on the migration plan' }, cites: ['3.2'] },
      { kind: 'obligation', fields: { owedBy: 'both', kind: 'confidentiality' }, cites: ['7.2'] },
      { kind: 'obligation', fields: { owedBy: 'both', kind: 'notice', noticeDays: 90 }, cites: ['8.1'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'provide', description: 'Return all Customer data in an agreed format' }, cites: ['8.2'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'notice', description: 'Give notice of planned maintenance', noticeDays: 5 }, cites: ['A.2'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'other', description: 'Apply security patches promptly' }, cites: ['4.2'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'other', description: 'Respond to priority 1 incidents' }, cites: ['A.3'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'other', description: 'Respond to priority 2 incidents' }, cites: ['A.4'], optional: true },
    ],
    findings: [
      { kind: 'contradiction', cites: ['4.1', 'A.1'], about: 'Availability is 99.9% in clause 4.1 and 99.5% in Annex A.' },
      { kind: 'gap', cites: ['1.2', '2.3'], about: 'Nothing says how the migration is tested or accepted before the fee is due.' },
      { kind: 'ambiguity', cites: ['4.2'], about: '"Promptly" is the only deadline for security patches.' },
    ],
  },
};
