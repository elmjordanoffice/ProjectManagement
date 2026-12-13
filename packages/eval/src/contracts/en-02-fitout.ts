/**
 * Fictional. An office fit-out works contract in Word, with the programme as a separate annex.
 * Deliberate issues: the Completion Date is 31 May 2027 in clause 2.2 but Practical Completion is
 * 14 June 2027 in the Annex A programme; "minor defects that do not prevent occupation" decides
 * when Practical Completion is reached but is not defined.
 */
import type { EvalContract } from '../types';

export const contract: EvalContract = {
  id: 'en-02-fitout',
  sector: 'Construction: office fit-out',
  language: 'en',
  documents: [
    {
      kind: 'contract',
      title: 'Office fit-out works contract',
      format: 'docx',
      blocks: [
        { title: 'Office Fit-Out Works Contract' },
        { p: 'This Contract is made on 10 January 2027 between Sahil Crescent Investments LLC ("the Client") and Dar Al Masaar Interiors LLC ("the Contractor").' },
        { p: 'The Client has leased Levels 21 and 22 of Sadaf Tower, Abu Dhabi, for its new head office and wishes the Contractor to fit them out on the terms below.' },

        { section: 'The Works', num: true },
        { ref: '1.1', clause: 'The Contractor shall carry out and complete the fit-out of Levels 21 and 22 of Sadaf Tower ("the Premises"), including the strip-out of existing finishes and new partitions, ceilings, flooring and decoration, in accordance with the Drawings and the Specification.' },
        { ref: '1.2', clause: 'The Works include the mechanical, electrical and plumbing works within the Premises, including the modification of the base-build air-conditioning, lighting, power and fire alarm systems to suit the new layout.' },
        { ref: '1.3', clause: 'The Works include the supply and installation of the reception desk, the meeting room joinery and the pantry fittings described in the Specification.' },
        { ref: '1.4', clause: 'The Works include obtaining the fit-out permit from the building management and the civil defence approvals required for the Works.' },
        { ref: '1.5', clause: "Loose furniture, audio-visual equipment and IT network equipment are not part of the Works and will be supplied and installed by the Client's separate suppliers." },

        { section: 'Time', num: true },
        { ref: '2.1', clause: 'The Commencement Date is 1 February 2027. On that date the Client shall give the Contractor possession of the Premises.' },
        { ref: '2.2', clause: 'The Contractor shall achieve Practical Completion of the Works by 31 May 2027 ("the Completion Date").' },
        { ref: '2.3', clause: 'The Contractor shall submit a detailed construction programme, consistent with the Programme in Annex A, within fourteen (14) days of the Commencement Date.' },
        { ref: '2.4', clause: 'The Contractor shall submit a progress report every two weeks showing progress against the programme, the labour on site and any delays.' },
        { ref: '2.5', clause: 'The Contractor shall give the Client written notice within seven (7) days of becoming aware of any event that may delay Practical Completion.' },
        { ref: '2.6', clause: "The Client's Representative shall respond to any request for an extension of the Completion Date within fourteen (14) days of receiving it." },

        { section: 'The site', num: true },
        { ref: '3.1', clause: 'Noisy works, including drilling and cutting, shall be carried out only between 18:00 and 06:00 on weekdays or at any time on Saturdays and Sundays, as the building management rules require.' },
        { ref: '3.2', clause: "The Contractor shall appoint a full-time site manager and a health and safety officer for the duration of the Works, both subject to the Client's approval." },
        { ref: '3.3', clause: 'The Contractor shall keep the Premises and the common areas it uses clean and shall remove waste from the building every day.' },
        { ref: '3.4', clause: 'The Client shall provide temporary electricity and water at the Premises free of charge from the Commencement Date until Practical Completion.' },

        { section: 'Submittals and materials', num: true },
        { ref: '4.1', clause: "The Contractor shall submit shop drawings and material samples for the Client's approval at least twenty-one (21) days before the related work is due to start." },
        { ref: '4.2', clause: 'The Client shall approve or reject each submission within ten (10) days of receiving it, giving reasons for any rejection.' },
        { ref: '4.3', clause: "All materials shall be new and of the brands and grades named in the Specification. Any substitute requires the Client's prior written approval." },

        { section: 'Testing, completion and defects', num: true },
        { ref: '5.1', clause: "Before Practical Completion, the Contractor shall test and commission the mechanical, electrical and fire alarm systems in the presence of the Client's Representative and hand over the signed test certificates." },
        { ref: '5.2', clause: 'Practical Completion is achieved when the Works are complete except for minor defects that do not prevent occupation, all systems have been tested and commissioned, and the civil defence completion certificate has been issued.' },
        { ref: '5.3', clause: "Within five (5) days of the Contractor's notice that the Works are complete, the Client's Representative shall inspect the Works and either issue the Certificate of Practical Completion or list the work outstanding." },
        { ref: '5.4', clause: 'The Contractor shall deliver the as-built drawings and the operation and maintenance manuals within twenty-eight (28) days after Practical Completion.' },
        { ref: '5.5', clause: 'The Defects Liability Period is twelve (12) months from the date of the Certificate of Practical Completion. The Contractor shall make good any defect notified during that period within fourteen (14) days of the notice.' },

        { section: 'Variations', num: true },
        { ref: '6.1', clause: "The Contractor shall not carry out any variation without a written instruction from the Client's Representative." },
        { ref: '6.2', clause: 'The Contractor shall submit a priced quotation for each instructed variation within seven (7) days of the instruction, using the rates in the priced bill of quantities where they apply.' },

        { section: 'Contract Sum and payment', num: true },
        { ref: '7.1', clause: 'The Contract Sum is AED 6,480,000 (six million four hundred and eighty thousand UAE dirhams), exclusive of value added tax. It is a fixed lump sum, adjusted only for instructed variations.' },
        { ref: '7.2', clause: 'The Client shall pay an advance payment of ten per cent (10%) of the Contract Sum within fourteen (14) days after the Contractor provides an advance payment guarantee for the same amount.' },
        { ref: '7.3', clause: 'The advance payment shall be recovered by deducting ten per cent (10%) from each interim payment until it has been repaid in full.' },
        { ref: '7.4', clause: 'At the end of each month the Contractor shall submit an application for interim payment valuing the work completed and the materials delivered to the Premises.' },
        { ref: '7.5', clause: "The Client's Representative shall issue an interim payment certificate within fourteen (14) days of receiving each application." },
        { ref: '7.6', clause: 'The Client shall pay the amount certified within thirty (30) days of the date of each interim payment certificate.' },
        { ref: '7.7', clause: 'The Client shall retain five per cent (5%) of each interim payment as retention.' },
        { ref: '7.8', clause: 'One half of the retention shall be released with the first payment after the Certificate of Practical Completion, and the balance at the end of the Defects Liability Period.' },

        { section: 'Delay damages', num: true },
        { ref: '8.1', clause: 'If the Contractor fails to achieve Practical Completion by the Completion Date, it shall pay the Client delay damages of one half of one per cent (0.5%) of the Contract Sum for each week or part of a week of delay.' },
        { ref: '8.2', clause: 'The total delay damages shall not exceed ten per cent (10%) of the Contract Sum. The Client may deduct delay damages from any payment due to the Contractor.' },

        { section: 'Security and insurance', num: true },
        { ref: '9.1', clause: 'Within fourteen (14) days of the date of this Contract, the Contractor shall provide a performance bond of ten per cent (10%) of the Contract Sum, issued by a bank licensed in the UAE and valid until the end of the Defects Liability Period.' },
        { ref: '9.2', clause: "The Contractor shall maintain contractor's all risks insurance for the full value of the Works, and third-party liability insurance of not less than AED 5,000,000, until Practical Completion." },

        { section: 'Confidentiality and termination', num: true },
        { ref: '10.1', clause: "The Contractor shall keep the Drawings, the Client's floor layouts and its security arrangements confidential, and shall not publish photographs of the Works without the Client's written consent." },
        { ref: '10.2', clause: "Either party may terminate this Contract by giving twenty-eight (28) days' written notice if the other party commits a material breach and fails to remedy it within that period." },
        { p: 'Signed for the Client and for the Contractor on the date above.' },
      ],
    },
    {
      kind: 'annex',
      title: 'Annex A: programme',
      format: 'docx',
      blocks: [
        { title: 'Annex A – Programme' },
        { p: 'The dates below are the latest dates by which each activity shall be complete.' },
        { ref: 'A.1', clause: 'Possession of the Premises and mobilisation: 1 February 2027.' },
        { ref: 'A.2', clause: 'Strip-out, partitions and ceiling framing complete: 31 March 2027.' },
        { ref: 'A.3', clause: 'Mechanical, electrical and plumbing first fix complete: 15 April 2027.' },
        { ref: 'A.4', clause: 'Flooring, joinery and decoration complete: 20 May 2027.' },
        { ref: 'A.5', clause: 'Testing and commissioning of all systems: 24 May 2027 to 7 June 2027.' },
        { ref: 'A.6', clause: 'Practical Completion: 14 June 2027.' },
        { ref: 'A.7', clause: "Installation of the Client's furniture and IT equipment by its separate suppliers: 15 June 2027 to 30 June 2027." },
      ],
    },
  ],
  expected: {
    items: [
      // Who the contract is between (step 3f-a): the New project sheet fills its client from these.
      { kind: 'party', fields: { name: 'Sahil Crescent Investments LLC', side: 'client' }, cites: ['~This Contract is made'] },
      { kind: 'party', fields: { name: 'Dar Al Masaar Interiors LLC', side: 'supplier' }, cites: ['~This Contract is made'] },
      { kind: 'scope', fields: { statement: 'Fit-out of Levels 21 and 22 of Sadaf Tower', boundary: 'included' }, cites: ['1.1'] },
      { kind: 'scope', fields: { statement: 'Mechanical, electrical and plumbing works within the Premises', boundary: 'included' }, cites: ['1.2'] },
      { kind: 'scope', fields: { statement: 'Reception desk, meeting room joinery and pantry fittings', boundary: 'included' }, cites: ['1.3'] },
      { kind: 'scope', fields: { statement: 'Obtaining the fit-out permit and civil defence approvals', boundary: 'included' }, cites: ['1.4'] },
      { kind: 'scope', fields: { statement: 'Loose furniture, audio-visual and IT network equipment', boundary: 'excluded' }, cites: ['1.5'] },

      { kind: 'milestone', fields: { title: 'Commencement Date', date: '2027-02-01' }, cites: ['2.1', 'A.1'] },
      { kind: 'milestone', fields: { title: 'Possession of the Premises and mobilisation', date: '2027-02-01' }, cites: ['A.1'], optional: true },
      { kind: 'milestone', fields: { title: 'Practical Completion', date: '2027-05-31' }, cites: ['2.2'] },
      { kind: 'milestone', fields: { title: 'Partitions and ceiling framing complete', date: '2027-03-31' }, cites: ['A.2'] },
      { kind: 'milestone', fields: { title: 'Mechanical, electrical and plumbing first fix complete', date: '2027-04-15' }, cites: ['A.3'] },
      { kind: 'milestone', fields: { title: 'Flooring, joinery and decoration complete', date: '2027-05-20' }, cites: ['A.4'] },
      { kind: 'milestone', fields: { title: 'Testing and commissioning of all systems' }, cites: ['A.5'], optional: true },
      { kind: 'milestone', fields: { title: 'Practical Completion', date: '2027-06-14' }, cites: ['A.6'] },
      { kind: 'milestone', fields: { title: "Installation of the Client's furniture and IT equipment" }, cites: ['A.7'], optional: true },
      { kind: 'milestone', fields: { title: 'End of the Defects Liability Period', date: null }, cites: ['5.5'], optional: true },

      { kind: 'deliverable', fields: { title: 'Detailed construction programme', dueDate: null }, cites: ['2.3'] },
      { kind: 'deliverable', fields: { title: 'Progress report' }, cites: ['2.4'], optional: true },
      { kind: 'deliverable', fields: { title: 'Shop drawings and material samples', dueDate: null }, cites: ['4.1'] },
      { kind: 'deliverable', fields: { title: 'Signed test certificates', dueDate: null }, cites: ['5.1'], optional: true },
      { kind: 'deliverable', fields: { title: 'As-built drawings', dueDate: null }, cites: ['5.4'] },
      { kind: 'deliverable', fields: { title: 'Operation and maintenance manuals', dueDate: null }, cites: ['5.4'] },
      { kind: 'deliverable', fields: { title: 'Practical Completion of the Works', dueDate: '2027-05-31' }, cites: ['2.2'], optional: true },
      { kind: 'deliverable', fields: { title: 'Practical Completion', dueDate: '2027-06-14' }, cites: ['A.6'], optional: true },

      { kind: 'acceptance_criterion', fields: { criterion: 'Works complete except for minor defects that do not prevent occupation' }, cites: ['5.2'] },
      { kind: 'acceptance_criterion', fields: { criterion: 'All systems tested and commissioned' }, cites: ['5.2', '5.1'], optional: true },
      { kind: 'acceptance_criterion', fields: { criterion: 'Civil defence completion certificate issued' }, cites: ['5.2'], optional: true },
      { kind: 'acceptance_criterion', fields: { criterion: 'Materials new and of the brands and grades named in the Specification' }, cites: ['4.3'], optional: true },

      { kind: 'payment_term', fields: { trigger: 'Contract Sum', amount: 6480000, currency: 'AED' }, cites: ['7.1'], optional: true },
      { kind: 'payment_term', fields: { trigger: 'Advance payment against an advance payment guarantee', percentage: 10, daysToPay: 14 }, cites: ['7.2'] },
      { kind: 'payment_term', fields: { trigger: 'Advance payment recovered from each interim payment' }, cites: ['7.3'], optional: true },
      { kind: 'payment_term', fields: { trigger: 'Monthly application for interim payment' }, cites: ['7.4'], optional: true },
      { kind: 'payment_term', fields: { trigger: 'Interim payment certificate', daysToPay: 30 }, cites: ['7.6'] },
      { kind: 'payment_term', fields: { trigger: 'Retention from each interim payment' }, cites: ['7.7'] },
      { kind: 'payment_term', fields: { trigger: 'Half of the retention after the Certificate of Practical Completion' }, cites: ['7.8'] },
      { kind: 'payment_term', fields: { trigger: 'Balance of retention at end of Defects Liability Period' }, cites: ['7.8'] },

      { kind: 'penalty', fields: { kind: 'delay', ratePercent: 0.5, ratePer: 'week', rateBase: 'Contract Sum', capPercent: 10 }, cites: ['8.1', '8.2'] },

      { kind: 'obligation', fields: { owedBy: 'client', kind: 'provide', description: 'Give possession of the Premises' }, cites: ['2.1'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'report', recurrence: 'every two weeks' }, cites: ['2.4'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'notice', description: 'Notice of any event that may delay Practical Completion', noticeDays: 7 }, cites: ['2.5'] },
      { kind: 'obligation', fields: { owedBy: 'client', description: 'Respond to request for extension of the Completion Date', noticeDays: 14 }, cites: ['2.6'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Noisy works only between 18:00 and 06:00' }, cites: ['3.1'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Appoint a full-time site manager and health and safety officer' }, cites: ['3.2'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Keep the Premises clean and remove waste every day' }, cites: ['3.3'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'provide', description: 'Temporary electricity and water at the Premises' }, cites: ['3.4'] },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'approval', description: 'Approve or reject each submission', noticeDays: 10 }, cites: ['4.2'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Materials new and of the brands and grades named in the Specification' }, cites: ['4.3'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: "Test and commission the systems in the presence of the Client's Representative" }, cites: ['5.1'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'client', description: 'Inspect the Works and issue the Certificate of Practical Completion' }, cites: ['5.3'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Make good any defect notified during the Defects Liability Period' }, cites: ['5.5'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'No variation without a written instruction' }, cites: ['6.1'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Submit a priced quotation for each instructed variation' }, cites: ['6.2'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'provide', description: 'Advance payment guarantee' }, cites: ['7.2'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Submit an application for interim payment each month' }, cites: ['7.4'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'client', description: 'Issue an interim payment certificate' }, cites: ['7.5'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'provide', description: 'Provide a performance bond' }, cites: ['9.1'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Maintain all risks and third-party liability insurance' }, cites: ['9.2'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'confidentiality' }, cites: ['10.1'] },
      { kind: 'obligation', fields: { owedBy: 'both', kind: 'notice', noticeDays: 28 }, cites: ['10.2'] },
    ],
    findings: [
      { kind: 'contradiction', cites: ['2.2', 'A.6'], about: 'The Completion Date is 31 May 2027 in clause 2.2, but the Annex A programme puts Practical Completion on 14 June 2027.' },
      { kind: 'ambiguity', cites: ['5.2'], about: '"Minor defects that do not prevent occupation" is not defined, so when Practical Completion is reached, and delay damages stop, is open to dispute.', optional: true },
    ],
  },
};
