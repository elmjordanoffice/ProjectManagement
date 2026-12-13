/**
 * Fictional. A short campaign services agreement with a creative agency, in Word. Deliberate
 * issues: the Agency owes "a reasonable number of revisions", with no limit; the Launch Date
 * depends on the Client supplying its brand assets, but no date is set for supplying them.
 */
import type { EvalContract } from '../types';

export const contract: EvalContract = {
  id: 'en-04-marketing',
  sector: 'Marketing: product launch campaign',
  language: 'en',
  documents: [
    {
      kind: 'contract',
      title: 'Campaign services agreement',
      format: 'docx',
      blocks: [
        { title: 'Campaign Services Agreement' },
        { p: 'This Agreement is made on 7 June 2027 between Thamra Orchards Trading Company W.L.L. ("the Client") and Najm Creative Studio ("the Agency").' },

        { section: 'The campaign', num: true },
        { ref: '1.1', clause: 'The Agency shall develop the creative concept for, and produce, the launch campaign for the Client\'s new date syrup, "Thamra Gold", in Kuwait.' },
        { ref: '1.2', clause: 'The Agency shall manage the paid social media advertising for the campaign for eight (8) weeks from the Launch Date.' },
        { ref: '1.3', clause: 'Outdoor media buying and all media spend are not part of the Services and remain with the Client.' },

        { section: 'Deliverables and dates', num: true },
        { ref: '2.1', clause: 'The Agency shall present two (2) creative concepts to the Client by 5 July 2027.' },
        { ref: '2.2', clause: "Following the Client's choice of concept, the Agency shall deliver one thirty-second (30-second) video, twelve (12) social media posts and artwork for six (6) billboard sites by 16 August 2027." },
        { ref: '2.3', clause: 'The campaign shall launch on 1 September 2027 ("the Launch Date"), provided that the Client has supplied its brand assets under clause 3.1.' },
        { ref: '2.4', clause: 'Within ten (10) working days after the end of the paid social media period, the Agency shall deliver a campaign performance report showing reach, engagement and cost per result.' },

        { section: "The Client's responsibilities", num: true },
        { ref: '3.1', clause: 'The Client shall supply its brand assets to the Agency, namely its brand guidelines, logo files, product photographs and approved product claims.' },
        { ref: '3.2', clause: 'The Client shall approve or comment on each concept and each deliverable within five (5) working days of receiving it.' },
        { ref: '3.3', clause: 'The Client shall nominate one representative who is authorised to give approvals on its behalf.' },

        { section: 'Revisions and acceptance', num: true },
        { ref: '4.1', clause: "The Agency shall make a reasonable number of revisions to each deliverable to address the Client's comments." },
        { ref: '4.2', clause: "A deliverable is accepted when the Client's representative approves it in writing, or if the Client gives no comments within the period in clause 3.2." },

        { section: 'Fees and payment', num: true },
        { ref: '5.1', clause: 'The total fee is KWD 38,000 (thirty-eight thousand Kuwaiti dinars), payable as follows: forty per cent (40%) on signing of this Agreement, forty per cent (40%) on acceptance of the deliverables in clause 2.2, and twenty per cent (20%) on delivery of the campaign performance report.' },
        { ref: '5.2', clause: 'The Client shall pay each invoice within thirty (30) days of receiving it.' },

        { section: 'Confidentiality and ending', num: true },
        { ref: '6.1', clause: "The Agency shall keep the Client's product, pricing and launch plans confidential until the Launch Date." },
        { ref: '6.2', clause: "Either party may end this Agreement by giving fourteen (14) days' written notice. The Client shall then pay for the work done up to the date of ending." },
      ],
    },
  ],
  expected: {
    items: [
      // Who the contract is between (step 3f-a): the New project sheet fills its client from these.
      { kind: 'party', fields: { name: 'Thamra Orchards Trading Company W.L.L.', side: 'client' }, cites: ['~This Agreement is made'] },
      { kind: 'party', fields: { name: 'Najm Creative Studio', side: 'supplier' }, cites: ['~This Agreement is made'] },
      { kind: 'scope', fields: { statement: 'Creative concept and launch campaign for Thamra Gold', boundary: 'included' }, cites: ['1.1'] },
      { kind: 'scope', fields: { statement: 'Manage paid social media advertising for eight weeks', boundary: 'included' }, cites: ['1.2'] },
      { kind: 'scope', fields: { statement: 'Outdoor media buying and all media spend', boundary: 'excluded' }, cites: ['1.3'] },

      { kind: 'deliverable', fields: { title: 'Two creative concepts', dueDate: '2027-07-05' }, cites: ['2.1'] },
      { kind: 'deliverable', fields: { title: 'Thirty-second video', dueDate: '2027-08-16' }, cites: ['2.2'] },
      { kind: 'deliverable', fields: { title: 'Twelve social media posts', dueDate: '2027-08-16' }, cites: ['2.2'] },
      { kind: 'deliverable', fields: { title: 'Artwork for six billboard sites', dueDate: '2027-08-16' }, cites: ['2.2'] },
      { kind: 'deliverable', fields: { title: 'Campaign performance report', dueDate: null }, cites: ['2.4'] },

      { kind: 'milestone', fields: { title: 'Launch Date', date: '2027-09-01' }, cites: ['2.3'] },
      { kind: 'milestone', fields: { title: 'End of the paid social media period', date: null }, cites: ['1.2', '2.4'], optional: true },

      { kind: 'acceptance_criterion', fields: { criterion: "Client's representative approves it in writing" }, cites: ['4.2'] },
      { kind: 'acceptance_criterion', fields: { criterion: 'Client gives no comments within the period' }, cites: ['4.2'], optional: true },

      { kind: 'payment_term', fields: { trigger: 'Total fee', amount: 38000, currency: 'KWD' }, cites: ['5.1'], optional: true },
      { kind: 'payment_term', fields: { trigger: 'Signing of this Agreement', percentage: 40 }, cites: ['5.1'] },
      { kind: 'payment_term', fields: { trigger: 'Acceptance of the deliverables', percentage: 40 }, cites: ['5.1'] },
      { kind: 'payment_term', fields: { trigger: 'Delivery of the campaign performance report', percentage: 20 }, cites: ['5.1'] },
      { kind: 'payment_term', fields: { trigger: 'Each invoice', daysToPay: 30 }, cites: ['5.2'] },
      { kind: 'payment_term', fields: { trigger: 'Work done up to the date of ending' }, cites: ['6.2'], optional: true },

      { kind: 'obligation', fields: { owedBy: 'client', kind: 'provide', description: 'Supply its brand assets' }, cites: ['3.1'] },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'approval', description: 'Approve or comment on each concept and deliverable', noticeDays: 5 }, cites: ['3.2'] },
      { kind: 'obligation', fields: { owedBy: 'client', description: 'Nominate one representative authorised to give approvals' }, cites: ['3.3'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Make a reasonable number of revisions' }, cites: ['4.1'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'confidentiality' }, cites: ['6.1'] },
      { kind: 'obligation', fields: { owedBy: 'both', kind: 'notice', noticeDays: 14 }, cites: ['6.2'] },
    ],
    findings: [
      { kind: 'ambiguity', cites: ['4.1'], about: '"A reasonable number of revisions" sets no limit, so the Agency\'s workload and the schedule to 16 August 2027 are open.' },
      { kind: 'gap', cites: ['2.3', '3.1'], about: 'The Launch Date depends on the Client supplying its brand assets, but no date is set for supplying them.' },
    ],
  },
};
