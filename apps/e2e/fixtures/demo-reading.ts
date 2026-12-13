/**
 * HAND-WRITTEN TEST ANSWERS about the demo contract and Annex B. They stand in for the model in the
 * end-to-end tests and the screenshot matrix, so the real reading pipeline (verification, storage,
 * review) runs without an API key. They were written by a person for these tests; they are not
 * model output and must never be presented as Deputy's work. The run they produce records the
 * model as "hand-written-e2e-fixture".
 *
 * Passages are found by a phrase they contain, so the answers stay valid whatever the passage ids.
 * One milestone deliberately quotes words without its date, so the review shows the "check this"
 * notice.
 */

/** The prompt id ("P12") of the first passage containing the phrase. */
export function passageWith(documents: string, phrase: string): string {
  for (const m of documents.matchAll(/\[(P\d+)\][^\n]*\n([^\n]*)/g)) if (m[2]!.includes(phrase)) return m[1]!;
  throw new Error(`No passage contains "${phrase}"`);
}

const cite = (d: string, quote: string, phrase = quote) => ({ passage: passageWith(d, phrase), quote });

const deliverable = (title: string, dueDate: string | null, dueRule: string | null) => ({ title, description: null, dueDate, dueRule });
const milestone = (title: string, date: string | null) => ({ title, date, dateRule: null });
const share = (trigger: string, percentage: number) => ({ trigger, amount: null, currency: null, percentage, daysToPay: null });
const obligation = (
  owedBy: 'client' | 'supplier' | 'both',
  kind: 'report' | 'notice' | 'approval' | 'provide' | 'confidentiality' | 'other',
  description: string,
  more: { dueRule?: string; recurrence?: string; noticeDays?: number } = {},
) => ({ owedBy, kind, description, dueRule: more.dueRule ?? null, recurrence: more.recurrence ?? null, noticeDays: more.noticeDays ?? null });

export const DEMO_READING: Record<'extract_contract' | 'find_issues' | 'ask_questions', (documents: string) => unknown> = {
  extract_contract: (d) => ({
    scope: [
      {
        fields: { statement: 'Design, build, test and deploy the patient portal, with appointment booking, test results, prescription renewals and secure messaging', boundary: 'included' },
        citations: [cite(d, 'design, build, test and deploy the Portal, including appointment booking')],
      },
      {
        fields: { statement: 'Integrate the portal with the hospital information system through the interfaces in Annex A', boundary: 'included' },
        citations: [cite(d, "integrate the Portal with the Client's hospital information system")],
      },
      {
        fields: { statement: 'Train up to forty Client staff as trainers before go-live', boundary: 'included' },
        citations: [cite(d, 'train up to forty (40) Client staff as trainers before Go-live')],
      },
      {
        fields: { statement: 'Anything not described in clause 2 or in Annex A', boundary: 'excluded' },
        citations: [cite(d, 'is outside the scope of this Agreement')],
      },
    ],
    deliverables: [
      { fields: deliverable('Solution design document', null, '45 days after the Start Date'), citations: [cite(d, 'due forty-five (45) days after the Start Date')] },
      { fields: deliverable('Release for user acceptance testing', '2027-06-15', null), citations: [cite(d, 'is due on 15 June 2027')] },
      { fields: deliverable('Production release', null, null), citations: [cite(d, 'the production release')] },
      { fields: deliverable('Training materials', null, null), citations: [cite(d, 'the training materials')] },
      { fields: deliverable('Operations handbook', null, null), citations: [cite(d, 'the operations handbook')] },
    ],
    acceptance_criteria: [
      {
        fields: { deliverable: 'Portal release', criterion: 'Passes the acceptance tests agreed in the solution design document with no open critical or high-severity defects', measurable: true },
        citations: [cite(d, 'passes the acceptance tests agreed in the solution design document with no open critical or high-severity defects')],
      },
      {
        fields: { deliverable: null, criterion: 'A deliverable is deemed accepted if the Client does not respond within the review period', measurable: true },
        citations: [cite(d, 'the deliverable is deemed accepted')],
      },
    ],
    milestones: [
      { fields: milestone('Start Date', '2027-01-10'), citations: [cite(d, 'starts on 10 January 2027')] },
      { fields: milestone('Go-live', '2027-08-31'), citations: [cite(d, 'no later than 31 August 2027')] },
      { fields: milestone('M1 Project kick-off', '2027-01-17'), citations: [cite(d, 'M1 Project kick-off: 17 January 2027')] },
      { fields: milestone('M2 Solution design document accepted', '2027-03-07'), citations: [cite(d, 'M2 Solution design document accepted: 7 March 2027')] },
      { fields: milestone('M3 Integration with the hospital information system complete', '2027-04-30'), citations: [cite(d, 'M3 Integration with the hospital information system complete: 30 April 2027')] },
      // The quote leaves out the date: stored, but marked for the PM to check.
      { fields: milestone('M4 Release for user acceptance testing', '2027-06-22'), citations: [cite(d, 'M4 Release for user acceptance testing')] },
      { fields: milestone('M5 User acceptance testing complete', '2027-08-03'), citations: [cite(d, 'M5 User acceptance testing complete: 3 August 2027')] },
    ],
    payment_terms: [
      { fields: share('Signature', 10), citations: [cite(d, '10% on signature')] },
      { fields: share('Acceptance of the solution design document', 20), citations: [cite(d, '20% on acceptance of the solution design document')] },
      { fields: share('Acceptance of the release for user acceptance testing', 30), citations: [cite(d, '30% on acceptance of the release for user acceptance testing')] },
      { fields: share('Go-live', 30), citations: [cite(d, '30% on Go-live')] },
      { fields: share('End of the warranty period', 10), citations: [cite(d, '10% at the end of the warranty period')] },
      {
        fields: { trigger: 'Each valid invoice', amount: null, currency: null, percentage: null, daysToPay: 45 },
        citations: [cite(d, 'pay each valid invoice within forty-five (45) days of receipt')],
      },
    ],
    penalties: [
      {
        fields: { kind: 'delay', trigger: 'Go-live is late for reasons attributable to the Supplier', ratePercent: 0.5, ratePer: 'week', rateBase: 'the total fee', capPercent: 10, capAmount: null, currency: null },
        citations: [cite(d, 'a penalty of 0.5% of the total fee for each week of delay'), cite(d, 'shall not exceed 10% of the total fee')],
      },
    ],
    obligations: [
      { fields: obligation('client', 'provide', 'Name a project sponsor and a single point of contact', { dueRule: 'Within five working days of the Start Date' }), citations: [cite(d, 'name a project sponsor and a single point of contact within five (5) working days')] },
      { fields: obligation('client', 'provide', 'Give access to test environments of the hospital information system', { dueRule: 'Within twenty working days of the Start Date' }), citations: [cite(d, 'provide access to test environments of the hospital information system')] },
      { fields: obligation('client', 'provide', 'Provide anonymised test data for user acceptance testing', { dueRule: 'At least ten working days before testing starts' }), citations: [cite(d, 'provide anonymised test data for user acceptance testing')] },
      { fields: obligation('client', 'approval', 'Review each deliverable and accept it or list its defects in writing', { dueRule: 'Within ten working days of receipt', noticeDays: 10 }), citations: [cite(d, 'within ten (10) working days of receipt')] },
      { fields: obligation('supplier', 'report', 'Send the Client a written progress report', { recurrence: 'Every two weeks' }), citations: [cite(d, 'send the Client a written progress report every two weeks')] },
      { fields: obligation('supplier', 'report', 'Report progress to the steering committee', { recurrence: 'Monthly' }), citations: [cite(d, 'reports progress to the steering committee monthly')] },
      { fields: obligation('supplier', 'notice', 'Notify the Client of any personal data breach', { dueRule: 'Within 24 hours of becoming aware of it' }), citations: [cite(d, 'notify the Client of any personal data breach within twenty-four (24) hours')] },
      { fields: obligation('both', 'confidentiality', "Keep the other party's confidential information secret", { dueRule: 'During the agreement and for five years after' }), citations: [cite(d, "keep the other's confidential information secret")] },
    ],
    // Written before the reading held the parties and the agreement's dates: the Qamar patient portal's
    // journeys of steps 3a to 3c count its facts as they were, so these answers give none.
    parties: [],
    agreement: [],
  }),

  find_issues: (d) => ({
    findings: [
      {
        kind: 'contradiction',
        severity: 'high',
        title: 'Two dates for the testing release',
        explanation: 'Clause 4.3 says the release for user acceptance testing is due on 15 June 2027; Annex B puts it on 22 June 2027. The 30% instalment in clause 8.2 depends on accepting this release.',
        citations: [cite(d, 'is due on 15 June 2027'), cite(d, 'M4 Release for user acceptance testing: 22 June 2027')],
      },
      {
        kind: 'gap',
        severity: 'high',
        title: 'Annex A is missing',
        explanation: 'The portal, its interfaces and the warranty are all defined by Annex A, which is not among the documents. Scope and acceptance cannot be checked without it.',
        citations: [cite(d, 'described in Annex A'), cite(d, 'through the interfaces listed in Annex A')],
      },
      {
        kind: 'gap',
        severity: 'medium',
        title: 'No date for approving the hosting company',
        explanation: 'Annex B needs the production environment ready by 15 May 2027, but nothing says when the Client must approve the hosting subcontractor in writing.',
        citations: [cite(d, 'approved in writing by the Client'), cite(d, 'ready by 15 May 2027')],
      },
      {
        kind: 'ambiguity',
        severity: 'low',
        title: 'Two reporting rhythms',
        explanation: 'Clause 6.2 asks for a written report every two weeks; Annex B says progress is reported to the steering committee monthly. It is not clear whether these are two reports or one.',
        citations: [cite(d, 'written progress report every two weeks'), cite(d, 'reports progress to the steering committee monthly')],
      },
    ],
  }),

  ask_questions: (d) => ({
    questions: [
      {
        question: 'Which date for the testing release has the Client agreed to: 15 June or 22 June 2027?',
        why: 'The 30% instalment and the testing plan depend on it.',
        citations: [cite(d, 'is due on 15 June 2027'), cite(d, 'M4 Release for user acceptance testing: 22 June 2027')],
      },
      {
        question: 'Do you have Annex A, which describes the portal and its interfaces?',
        why: 'Scope, integration and the warranty all refer to it.',
        citations: [cite(d, 'described in Annex A')],
      },
      {
        question: 'Has the Client already approved Bayan Hosting in writing?',
        why: 'The production environment must be ready by 15 May 2027, and the hosting company needs written approval first.',
        citations: [cite(d, 'hosted by Bayan Hosting in its Riyadh data centre')],
      },
    ],
  }),
};
