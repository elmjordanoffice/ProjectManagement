/**
 * Fictional. A research consultancy for a household survey, with "Article N – Heading" sections,
 * deliverables due by rule, and data protection duties. Deliberate issues: the Client has no time
 * limit to approve the inception report, though the pilot, the first payment and the fixed
 * fieldwork start date depend on it; "substantial completion of fieldwork" triggers the largest
 * instalment but is not defined.
 */
import type { EvalContract } from '../types';

export const contract: EvalContract = {
  id: 'en-06-research',
  sector: 'Research: household survey consultancy',
  language: 'en',
  documents: [
    {
      kind: 'contract',
      title: 'Household survey consultancy agreement',
      format: 'pdf',
      header: 'Diyar Social Development Foundation · Household survey consultancy agreement',
      blocks: [
        { title: 'Consultancy Agreement for a Household Survey' },
        { p: 'This Agreement is made on 3 May 2027 between Diyar Social Development Foundation ("the Client") and Marsad Research and Analytics ("the Consultant").' },

        { section: 'Article 1 – Purpose and scope' },
        { ref: '1.1', clause: 'The Consultant shall design and carry out a household survey on living conditions, income and access to services, covering two thousand four hundred (2,400) households in the four regions named by the Client.' },
        { ref: '1.2', clause: 'Qualitative research, including focus groups and interviews with officials, is not part of the Services and may be procured by the Client separately.' },

        { section: 'Article 2 – Deliverables and schedule' },
        { ref: '2.1', clause: 'The Consultant shall submit an inception report within fifteen (15) working days after the date of this Agreement, setting out the sampling design, the draft questionnaire, the fieldwork plan and the data management plan.' },
        { ref: '2.2', clause: 'Within ten (10) working days after the Client approves the inception report, the Consultant shall pilot the questionnaire with at least fifty (50) households and submit a pilot report.' },
        { ref: '2.3', clause: 'Fieldwork shall start by 1 August 2027 and shall be completed by 30 September 2027.' },
        { ref: '2.4', clause: 'The Consultant shall deliver the cleaned dataset, with a codebook, within twenty (20) working days after the end of fieldwork.' },
        { ref: '2.5', clause: "The Consultant shall deliver a draft final report within twenty (20) working days after the Client accepts the cleaned dataset, and the final report within ten (10) working days after receiving the Client's comments on the draft." },
        { ref: '2.6', clause: 'All reports shall be written in English, with an executive summary in Arabic.' },

        { section: 'Article 3 – Responsibilities of the Client' },
        { ref: '3.1', clause: 'Within ten (10) working days after the date of this Agreement, the Client shall name the four survey regions and provide the latest household listing for them.' },
        { ref: '3.2', clause: 'The Client shall review the inception report and notify the Consultant of its approval or of the changes it requires.' },
        { ref: '3.3', clause: 'Before fieldwork starts, the Client shall provide an official letter introducing the survey teams to the local authorities.' },
        { ref: '3.4', clause: 'The Client shall complete its consistency checks on the cleaned dataset within ten (10) working days of receiving it.' },
        { ref: '3.5', clause: 'The Client shall comment on the draft final report within fifteen (15) working days of receiving it.' },

        { section: 'Article 4 – Quality and acceptance' },
        { ref: '4.1', clause: "The cleaned dataset shall be accepted when it contains completed interviews for at least two thousand one hundred and sixty (2,160) households and passes the Client's consistency checks." },
        { ref: '4.2', clause: "Supervisors shall back-check at least ten per cent (10%) of each interviewer's completed interviews, by revisit or by telephone." },
        { ref: '4.3', clause: 'The final report shall be accepted when the Client confirms in writing, within ten (10) working days of receiving it, that its comments on the draft have been addressed.' },

        { section: 'Article 5 – Fees and payment' },
        { ref: '5.1', clause: 'The total fee is USD 486,000 (four hundred and eighty-six thousand United States dollars), covering all staff, fieldwork and travel costs.' },
        { ref: '5.2', clause: 'The fee is payable in instalments as follows:' },
        { p: '(a) fifteen per cent (15%) on approval of the inception report;' },
        { p: '(b) thirty-five per cent (35%) on substantial completion of fieldwork;' },
        { p: '(c) thirty per cent (30%) on acceptance of the cleaned dataset; and' },
        { p: '(d) twenty per cent (20%) on acceptance of the final report.' },
        { ref: '5.3', clause: 'The Client shall pay each invoice within twenty-one (21) days of receiving it.' },

        { section: 'Article 6 – Data protection and confidentiality' },
        { ref: '6.1', clause: 'The Consultant shall obtain the informed consent of each respondent before the interview and record that consent in the survey data.' },
        { ref: '6.2', clause: "Personal data collected in the survey shall be stored only on encrypted devices and on servers approved by the Client, and shall not be transferred outside the country without the Client's written consent." },
        { ref: '6.3', clause: 'Before delivering the dataset, the Consultant shall remove names, telephone numbers and GPS coordinates from it.' },
        { ref: '6.4', clause: 'The Consultant shall notify the Client of any loss or unauthorised disclosure of personal data within forty-eight (48) hours of becoming aware of it.' },
        { ref: '6.5', clause: "The Consultant shall keep all survey data and the Client's information confidential during this Agreement and for five (5) years after it ends." },
        { ref: '6.6', clause: 'The Consultant shall delete all personal data within ninety (90) days after acceptance of the final report and confirm the deletion to the Client in writing.' },

        { section: 'Article 7 – Team, reporting and termination' },
        { ref: '7.1', clause: "The Consultant shall assign a full-time survey manager, a sampling statistician and four (4) regional field supervisors to the Services, and shall not replace them without the Client's prior written approval." },
        { ref: '7.2', clause: 'During fieldwork, the Consultant shall send the Client a progress report every two weeks showing the interviews completed in each region.' },
        { ref: '7.3', clause: "Either party may terminate this Agreement by giving thirty (30) days' written notice. The Client shall then pay for the work accepted up to the date of termination." },
      ],
    },
  ],
  expected: {
    items: [
      // Who the contract is between (step 3f-a): the New project sheet fills its client from these.
      { kind: 'party', fields: { name: 'Diyar Social Development Foundation', side: 'client' }, cites: ['~This Agreement is made'] },
      { kind: 'party', fields: { name: 'Marsad Research and Analytics', side: 'supplier' }, cites: ['~This Agreement is made'] },
      { kind: 'scope', fields: { statement: 'Design and carry out a household survey on living conditions', boundary: 'included' }, cites: ['1.1'] },
      { kind: 'scope', fields: { statement: 'Qualitative research, focus groups and interviews with officials', boundary: 'excluded' }, cites: ['1.2'] },

      { kind: 'deliverable', fields: { title: 'Inception report', dueDate: null }, cites: ['2.1'] },
      { kind: 'deliverable', fields: { title: 'Pilot report', dueDate: null }, cites: ['2.2'] },
      { kind: 'deliverable', fields: { title: 'Cleaned dataset', dueDate: null }, cites: ['2.4'] },
      { kind: 'deliverable', fields: { title: 'Codebook', dueDate: null }, cites: ['2.4'], optional: true },
      { kind: 'deliverable', fields: { title: 'Draft final report', dueDate: null }, cites: ['2.5'] },
      { kind: 'deliverable', fields: { title: 'Final report', dueDate: null }, cites: ['2.5'] },
      { kind: 'deliverable', fields: { title: 'Fieldwork progress report' }, cites: ['7.2'], optional: true },

      { kind: 'milestone', fields: { title: 'Fieldwork starts', date: '2027-08-01' }, cites: ['2.3'] },
      { kind: 'milestone', fields: { title: 'Fieldwork completed', date: '2027-09-30' }, cites: ['2.3'] },

      { kind: 'acceptance_criterion', fields: { criterion: 'Completed interviews for at least 2,160 households' }, cites: ['4.1'] },
      { kind: 'acceptance_criterion', fields: { criterion: "Passes the Client's consistency checks" }, cites: ['4.1'], optional: true },
      { kind: 'acceptance_criterion', fields: { criterion: 'Client confirms in writing that its comments have been addressed' }, cites: ['4.3'] },
      { kind: 'acceptance_criterion', fields: { criterion: 'Reports in English with an executive summary in Arabic' }, cites: ['2.6'], optional: true },

      { kind: 'payment_term', fields: { trigger: 'Total fee', amount: 486000, currency: 'USD' }, cites: ['5.1'], optional: true },
      { kind: 'payment_term', fields: { trigger: 'Approval of the inception report', percentage: 15 }, cites: ['5.2'] },
      { kind: 'payment_term', fields: { trigger: 'Substantial completion of fieldwork', percentage: 35 }, cites: ['5.2'] },
      { kind: 'payment_term', fields: { trigger: 'Acceptance of the cleaned dataset', percentage: 30 }, cites: ['5.2'] },
      { kind: 'payment_term', fields: { trigger: 'Acceptance of the final report', percentage: 20 }, cites: ['5.2'] },
      { kind: 'payment_term', fields: { trigger: 'Each invoice', daysToPay: 21 }, cites: ['5.3'] },
      { kind: 'payment_term', fields: { trigger: 'Work accepted up to the date of termination' }, cites: ['7.3'], optional: true },

      { kind: 'obligation', fields: { owedBy: 'client', kind: 'provide', description: 'Provide the latest household listing' }, cites: ['3.1'] },
      { kind: 'obligation', fields: { owedBy: 'client', description: 'Name the four survey regions' }, cites: ['3.1'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'approval', description: 'Review and approve the inception report', noticeDays: null }, cites: ['3.2'] },
      { kind: 'obligation', fields: { owedBy: 'client', kind: 'provide', description: 'Official letter introducing the survey teams' }, cites: ['3.3'] },
      { kind: 'obligation', fields: { owedBy: 'client', description: 'Complete consistency checks on the cleaned dataset', noticeDays: 10 }, cites: ['3.4'] },
      { kind: 'obligation', fields: { owedBy: 'client', description: 'Comment on the draft final report', noticeDays: 15 }, cites: ['3.5'] },
      { kind: 'obligation', fields: { owedBy: 'client', description: 'Confirm in writing that comments on the draft have been addressed' }, cites: ['4.3'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Pilot the questionnaire with at least fifty households' }, cites: ['2.2'], optional: true },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Back-check at least 10% of completed interviews' }, cites: ['4.2'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Obtain the informed consent of each respondent' }, cites: ['6.1'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Store personal data only on encrypted devices and approved servers' }, cites: ['6.2'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Remove names, telephone numbers and GPS coordinates from the dataset' }, cites: ['6.3'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'notice', description: 'Notify loss or unauthorised disclosure of personal data', noticeDays: null }, cites: ['6.4'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'confidentiality', description: "Keep survey data and the Client's information confidential" }, cites: ['6.5'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Delete all personal data and confirm the deletion in writing' }, cites: ['6.6'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', description: 'Assign a survey manager, sampling statistician and four field supervisors' }, cites: ['7.1'] },
      { kind: 'obligation', fields: { owedBy: 'supplier', kind: 'report', recurrence: 'every two weeks' }, cites: ['7.2'] },
      { kind: 'obligation', fields: { owedBy: 'both', kind: 'notice', noticeDays: 30 }, cites: ['7.3'] },
    ],
    findings: [
      { kind: 'gap', cites: ['3.2', '2.2', '2.3'], about: 'The Client has no time limit to approve the inception report, though the pilot, the first instalment and the fieldwork start by 1 August 2027 depend on it.' },
      { kind: 'ambiguity', cites: ['5.2'], about: '"Substantial completion of fieldwork" is not defined, so when the 35% instalment falls due is unclear.' },
    ],
  },
};
