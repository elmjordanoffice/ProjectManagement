/**
 * A fictional services agreement written for Almodeer's demo project. Every organisation, person
 * and figure in it is invented. It contains deliberate gaps and contradictions for Deputy to find
 * in Phase 1a (for example, clause 4.3 and Annex B give different dates for the testing release).
 */
export interface DemoClause {
  page: number;
  clauseRef: string | null;
  heading: string | null;
  text: string;
}

export const CONTRACT_TITLE = 'Services agreement: Qamar patient portal';

export const CONTRACT: DemoClause[] = [
  { page: 1, clauseRef: null, heading: 'Services agreement', text: 'This Services Agreement is made on 1 December 2026 between Qamar Health Cluster ("the Client") and Sarab Systems ("the Supplier") for the Qamar patient portal.' },
  { page: 1, clauseRef: '1.1', heading: 'Definitions', text: '"Portal" means the web and mobile patient portal described in Annex A.' },
  { page: 1, clauseRef: '1.2', heading: 'Definitions', text: '"Go-live" means the date on which the Portal is available to patients in production after acceptance under clause 7.' },
  { page: 1, clauseRef: '1.3', heading: 'Definitions', text: '"Working day" means Sunday to Thursday, excluding public holidays in the Kingdom of Saudi Arabia.' },
  { page: 1, clauseRef: '2.1', heading: 'Scope of services', text: 'The Supplier shall design, build, test and deploy the Portal, including appointment booking, test results, prescription renewal requests and secure messaging with care teams.' },
  { page: 1, clauseRef: '2.2', heading: 'Scope of services', text: "The Supplier shall integrate the Portal with the Client's hospital information system through the interfaces listed in Annex A." },
  { page: 1, clauseRef: '2.3', heading: 'Scope of services', text: 'The Supplier shall train up to forty (40) Client staff as trainers before Go-live.' },
  { page: 1, clauseRef: '2.4', heading: 'Scope of services', text: 'Anything not described in this clause or in Annex A is outside the scope of this Agreement and may be added only through clause 10.' },
  { page: 2, clauseRef: '3.1', heading: 'Term', text: 'This Agreement starts on 10 January 2027 ("the Start Date") and ends twelve (12) months after Go-live, at the end of the warranty period.' },
  { page: 2, clauseRef: '4.1', heading: 'Deliverables', text: 'The Supplier shall deliver: (a) the solution design document; (b) the Portal release for user acceptance testing; (c) the production release; (d) the training materials; and (e) the operations handbook.' },
  { page: 2, clauseRef: '4.2', heading: 'Deliverables', text: 'The solution design document is due forty-five (45) days after the Start Date.' },
  { page: 2, clauseRef: '4.3', heading: 'Deliverables', text: 'The release for user acceptance testing is due on 15 June 2027.' },
  { page: 2, clauseRef: '4.4', heading: 'Deliverables', text: 'Go-live shall take place no later than 31 August 2027.' },
  { page: 2, clauseRef: '5.1', heading: 'Client responsibilities', text: 'The Client shall name a project sponsor and a single point of contact within five (5) working days of the Start Date.' },
  { page: 2, clauseRef: '5.2', heading: 'Client responsibilities', text: "The Client shall provide access to test environments of the hospital information system within twenty (20) working days of the Start Date." },
  { page: 2, clauseRef: '5.3', heading: 'Client responsibilities', text: 'The Client shall provide anonymised test data for user acceptance testing at least ten (10) working days before testing starts.' },
  { page: 2, clauseRef: '5.4', heading: 'Client responsibilities', text: "Delays caused by the Client's failure to meet this clause extend the affected dates by the length of the delay." },
  { page: 3, clauseRef: '6.1', heading: 'Project management and reporting', text: "The Supplier shall appoint a project manager who shall be the Client's main contact for delivery." },
  { page: 3, clauseRef: '6.2', heading: 'Project management and reporting', text: 'The Supplier shall send the Client a written progress report every two weeks.' },
  { page: 3, clauseRef: '6.3', heading: 'Project management and reporting', text: 'A steering committee with members from both parties shall meet monthly.' },
  { page: 3, clauseRef: '7.1', heading: 'Acceptance', text: 'The Client shall review each deliverable and either accept it or list its defects in writing within ten (10) working days of receipt.' },
  { page: 3, clauseRef: '7.2', heading: 'Acceptance', text: 'The Portal release is accepted when it passes the acceptance tests agreed in the solution design document with no open critical or high-severity defects.' },
  { page: 3, clauseRef: '7.3', heading: 'Acceptance', text: 'If the Client does not respond within the period in clause 7.1, the deliverable is deemed accepted.' },
  { page: 3, clauseRef: '8.1', heading: 'Fees and payment', text: 'The total fee is SAR 4,800,000 (four million eight hundred thousand Saudi riyals), excluding VAT.' },
  { page: 3, clauseRef: '8.2', heading: 'Fees and payment', text: 'The fee is payable in instalments: 10% on signature; 20% on acceptance of the solution design document; 30% on acceptance of the release for user acceptance testing; 30% on Go-live; and 10% at the end of the warranty period.' },
  { page: 3, clauseRef: '8.3', heading: 'Fees and payment', text: 'The Client shall pay each valid invoice within forty-five (45) days of receipt.' },
  { page: 3, clauseRef: '9.1', heading: 'Delay penalties', text: 'If Go-live is delayed beyond the date in clause 4.4 for reasons attributable to the Supplier, the Supplier shall pay a penalty of 0.5% of the total fee for each week of delay.' },
  { page: 3, clauseRef: '9.2', heading: 'Delay penalties', text: 'Penalties under this clause shall not exceed 10% of the total fee.' },
  { page: 4, clauseRef: '10.1', heading: 'Changes', text: 'Either party may request a change in writing. The Supplier shall assess its effect on scope, schedule and fees within ten (10) working days.' },
  { page: 4, clauseRef: '10.2', heading: 'Changes', text: 'No change is binding until both parties have signed a change order.' },
  { page: 4, clauseRef: '11.1', heading: 'Data protection and hosting', text: 'All patient data shall be stored and processed within the Kingdom of Saudi Arabia.' },
  { page: 4, clauseRef: '11.2', heading: 'Data protection and hosting', text: 'The Supplier may use a hosting subcontractor approved in writing by the Client. The Supplier remains responsible for the work of its subcontractors.' },
  { page: 4, clauseRef: '11.3', heading: 'Data protection and hosting', text: 'The Supplier shall notify the Client of any personal data breach within twenty-four (24) hours of becoming aware of it.' },
  { page: 4, clauseRef: '12.1', heading: 'Warranty', text: 'The Supplier warrants that the Portal will perform materially as described in Annex A for twelve (12) months after Go-live, and shall correct defects reported in that period at no extra cost.' },
  { page: 4, clauseRef: '12.2', heading: 'Warranty', text: 'Critical defects shall be resolved within eight (8) hours and high-severity defects within three (3) working days.' },
  { page: 4, clauseRef: '13.1', heading: 'Confidentiality', text: "Each party shall keep the other's confidential information secret and use it only for this Agreement, during its term and for five (5) years after." },
  { page: 4, clauseRef: '14.1', heading: 'Termination', text: 'Either party may terminate this Agreement by written notice if the other party materially breaches it and does not remedy the breach within thirty (30) days of the notice.' },
  { page: 4, clauseRef: '15.1', heading: 'Governing law', text: 'This Agreement is governed by the laws of the Kingdom of Saudi Arabia.' },
];

export const ANNEX_TITLE = 'Annex B: delivery schedule';

export const ANNEX: DemoClause[] = [
  { page: 1, clauseRef: 'B.1', heading: 'Milestones', text: 'M1 Project kick-off: 17 January 2027. M2 Solution design document accepted: 7 March 2027. M3 Integration with the hospital information system complete: 30 April 2027.' },
  { page: 1, clauseRef: 'B.2', heading: 'Milestones', text: 'M4 Release for user acceptance testing: 22 June 2027. M5 User acceptance testing complete: 3 August 2027. M6 Go-live: 31 August 2027.' },
  { page: 1, clauseRef: 'B.3', heading: 'Reporting', text: 'The Supplier reports progress to the steering committee monthly.' },
  { page: 1, clauseRef: 'B.4', heading: 'Hosting', text: "The production environment will be hosted by Bayan Hosting in its Riyadh data centre, subject to the Client's written approval under clause 11.2." },
  { page: 1, clauseRef: 'B.5', heading: 'Hosting', text: 'The hosting subcontractor shall have the production environment ready by 15 May 2027.' },
];

/** Joins clauses into the document's full text, returning each passage's offsets and each page's start. */
export function assemble(clauses: DemoClause[]): {
  text: string;
  pageStarts: number[];
  passages: (DemoClause & { start: number; end: number })[];
} {
  let text = '';
  const pageStarts: number[] = [];
  const passages: (DemoClause & { start: number; end: number })[] = [];
  for (const clause of clauses) {
    if (text.length > 0) text += '\n\n';
    if (pageStarts.length < clause.page) pageStarts.push(text.length);
    const body = clause.clauseRef ? `${clause.clauseRef} ${clause.text}` : clause.text;
    const start = text.length + (clause.clauseRef ? clause.clauseRef.length + 1 : 0);
    text += body;
    passages.push({ ...clause, start, end: text.length });
  }
  return { text, pageStarts, passages };
}
