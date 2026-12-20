/**
 * The hand-written answers the end-to-end server serves for drafting the registers
 * (apps/e2e/fixtures/demo-registers.ts) pass the same checks as Deputy's real answers, and the one
 * they hold on purpose is dropped: the assumption log reads "Kept 4, dropped 1" (docs/spaces-and-
 * registers.md section 18.2). A brief like the demo's is written here by hand.
 */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  checkRegistersDraft,
  checkRegistersUpdate,
  RegistersDraftOutput,
  RegistersUpdateOutput,
  renderRegistersBrief,
  withoutNoteWords,
  type AiRequest,
  type RegistersBrief,
} from '@almodeer/ai';
import type { BriefFact } from '@almodeer/domain';
import { DEMO_REGISTERS } from '../../e2e/fixtures/demo-registers';
import { lessonAnswer, SIGNED_REQUEST } from './lessons-fixtures';

const id = (n: number) => `00000000-0000-7000-8000-${String(n).padStart(12, '0')}`;
let next = 0;
const fact = (kind: BriefFact['kind'], label: string, fields: Record<string, unknown>): BriefFact => ({ id: id(++next), kind, label, fields }) as BriefFact;
const obligation = (label: string, owedBy: string, kind: string, description: string, more: { dueRule?: string; recurrence?: string } = {}) =>
  fact('obligation', label, { owedBy, kind, description, dueRule: more.dueRule ?? null, recurrence: more.recurrence ?? null, noticeDays: null });
const deliverable = (label: string, title: string) => fact('deliverable', label, { title, description: null, dueDate: null, dueRule: null });

const person = (n: number, name: string, organisation: string, partyKind: 'internal' | 'sponsor' | 'client' | 'vendor', projectRole: string | null) => ({
  id: id(100 + n),
  name,
  organisation,
  partyId: id(200 + ['internal', 'sponsor', 'client', 'vendor'].indexOf(partyKind)),
  partyKind,
  roleTitle: null,
  projectRole,
  onProject: true,
});

const brief = (language: 'en' | 'ar'): RegistersBrief => ({
  language,
  project: { name: 'Qamar patient portal', code: 'QPP', client: 'Qamar Health Cluster' },
  facts: [
    fact('scope', 'Clause 2.1', { statement: 'Design, build, test and deploy the patient portal, with appointment booking, test results, prescription renewals and secure messaging', boundary: 'included' }),
    deliverable('Clause 3.1', 'Solution design document'),
    deliverable('Clause 4.3', 'Release for user acceptance testing'),
    deliverable('Clause 4.4', 'Production release'),
    deliverable('Clause 4.5', 'Training materials'),
    deliverable('Clause 4.6', 'Operations handbook'),
    fact('milestone', 'Clause 4.7', { title: 'Go-live', date: '2027-08-31', dateRule: null }),
    fact('penalty', 'Clause 9.1', { kind: 'delay', trigger: 'Go-live is late', amount: null, currency: null, percentage: 1, per: 'week', cap: 10 }),
    obligation('Clause 5.1', 'client', 'provide', 'Name a sponsor and a single point of contact'),
    obligation('Clause 5.2', 'client', 'provide', 'Provide test environments of the hospital information system'),
    obligation('Clause 5.3', 'client', 'provide', 'Supply anonymised test data before testing starts'),
    obligation('Clause 6.2', 'supplier', 'report', 'Send the Client a written progress report', { recurrence: 'Every two weeks' }),
    obligation('Annex B, B.3', 'supplier', 'report', 'Report progress to the steering committee', { recurrence: 'Monthly' }),
    obligation('Clause 11.3', 'supplier', 'notice', 'Notify the Client of any personal data breach', { dueRule: 'Within 24 hours of becoming aware of it' }),
  ],
  answers: [{ id: id(300), question: 'Which date applies to the testing release?', answer: 'The date agreed with the client.' }],
  findings: [
    { id: id(301), kind: 'contradiction', severity: 'high', status: 'open', title: 'Two dates for the testing release', explanation: 'Clause 4.3 and Annex B give different dates.' },
    { id: id(302), kind: 'gap', severity: 'high', status: 'open', title: 'Annex A is missing', explanation: 'The agreement refers to Annex A, which is not attached.' },
    { id: id(303), kind: 'gap', severity: 'medium', status: 'open', title: 'No date for approving the hosting company', explanation: 'Nothing says when the client approves it.' },
  ],
  people: [
    person(1, 'Layla Haddad', 'Sarab Systems', 'internal', 'manager'),
    person(2, 'Hana Aziz', 'Sarab Systems', 'internal', 'co_manager'),
    person(3, 'Yousef Karim', 'Sarab Systems', 'internal', 'team'),
    person(4, 'Omar Saleh', 'Sarab Systems', 'sponsor', 'sponsor'),
    person(5, 'Dana Yassin', 'Sarab Systems', 'internal', 'team'),
    person(6, 'Tariq Habib', 'Sarab Systems', 'internal', 'team'),
    person(7, 'Sami Odeh', 'Sarab Systems', 'internal', 'team'),
    person(8, 'Lina Farouk', 'Sarab Systems', 'internal', 'team'),
    person(9, 'Salma Rahman', 'Qamar Health Cluster', 'client', 'client_rep'),
    person(10, 'Khalid Mansour', 'Qamar Health Cluster', 'client', null),
    person(11, 'Rami Aoun', 'Bayan Hosting', 'vendor', 'vendor_rep'),
  ],
  parties: [
    { id: id(200), name: 'Sarab Systems', kind: 'internal' },
    { id: id(202), name: 'Qamar Health Cluster', kind: 'client' },
    { id: id(203), name: 'Bayan Hosting', kind: 'vendor' },
  ],
  tasks: [
    { id: id(400), name: 'Confirm the sponsor and single point of contact', start: '2027-01-10', finish: '2027-01-14', milestone: false },
    { id: id(401), name: 'Write the solution design document', start: '2027-01-25', finish: '2027-02-14', milestone: false },
    { id: id(402), name: 'UX design and clickable prototype', start: '2027-01-25', finish: '2027-02-14', milestone: false },
    { id: id(403), name: 'Integrate with the hospital information system', start: '2027-03-01', finish: '2027-04-25', milestone: false },
    { id: id(404), name: 'Production environment ready', start: '2027-03-15', finish: '2027-04-25', milestone: false },
    { id: id(405), name: 'User acceptance testing', start: '2027-06-07', finish: '2027-07-22', milestone: false },
  ],
  obligations: [],
  entries: [],
});

const request = (documents: string, language: 'en' | 'ar', mode: 'first' | 'update') =>
  ({ documents, instruction: `Write every entry in ${language === 'ar' ? 'Arabic' : 'English'}.`, promptVersion: `registers-x/${mode}` }) as AiRequest<unknown>;

describe('the end-to-end answers for drafting the registers', () => {
  it.each(['en', 'ar'] as const)('keep what section 18.2 lists, and drop the assumption and the benefit whose numbers no source gives (%s)', (language) => {
    const rendered = renderRegistersBrief(brief(language));
    const out = RegistersDraftOutput.parse(DEMO_REGISTERS.draft_registers(request(rendered.text, language, 'first')));
    const checked = checkRegistersDraft(out, rendered);
    expect(checked.counts.assumption).toEqual({ kept: 4, dropped: 1 });
    expect(checked.counts).toMatchObject({
      risk: { kept: 5, dropped: 0 },
      dependency: { kept: 1, dropped: 0 },
      benefit: { kept: 2, dropped: 1 },
      stakeholder: { kept: 3, dropped: 0 },
      matrix: { kept: 6, dropped: 0 },
      message: { kept: 4, dropped: 0 },
    });
    // Code fills the dates from the Schedule: the answers hold none.
    expect(checked.assumptions.map((a) => a.taskId)).toEqual([id(400), id(403), null, id(405)]);
    expect(checked.dependencies[0]).toMatchObject({ onPartyId: id(202), taskId: id(404), direction: 'we_wait' });
    // Ratings only for the other parties' people.
    expect(checked.ratings.map((r) => [r.personId, r.influence, r.interest])).toEqual([
      [id(109), 'high', 'high'],
      [id(110), 'medium', 'low'],
      [id(111), 'medium', 'high'],
    ]);
    // The stand-up names the delivery team, our side, as its only references.
    expect(checked.messages.find((m) => m.kind === 'meeting')).toMatchObject({ audienceGroup: language === 'ar' ? 'فريق التنفيذ' : 'Delivery team', namedPersonIds: [id(103), id(105), id(106), id(107), id(108)] });
  });

  it('drop a rating of someone on our side, an owner of another party, and a judging or first-person reason', () => {
    const rendered = renderRegistersBrief(brief('en'));
    const out = RegistersDraftOutput.parse(DEMO_REGISTERS.draft_registers(request(rendered.text, 'en', 'first')));
    const salmaOwner = 'T9';
    out.stakeholders.push({ person: 'T2', group: '', party: '', influence: 'high', interest: 'high', refs: ['T2'], why: '' });
    out.risks.push({ ...out.risks[0]!, title: 'Another risk.', owner: salmaOwner });
    out.risks.push({ ...out.risks[0]!, title: 'A third risk.', why: 'We think the client is careless.' });
    const checked = checkRegistersDraft(out, rendered);
    expect(checked.counts.stakeholder).toEqual({ kept: 3, dropped: 1 });
    expect(checked.counts.risk).toEqual({ kept: 5, dropped: 2 });
  });

  it.each(['en', 'ar'] as const)('since last time, draft the issue from Dana’s check-in without its words, and the dependency from Yousef’s comment (%s)', (language) => {
    const b = brief(language);
    b.evidence = {
      checkins: [{ id: id(500), taskId: id(402), personId: id(105), note: 'The booking flow needs another round with the clinicians.', on: '2027-03-04' }],
      comments: [{ id: id(501), taskId: id(401), body: 'Section 5, the integration design, is half written. It needs the interface specification of the hospital information system.', on: '2027-03-02' }],
      decisions: [],
      requests: [],
      acceptances: [],
      joined: [],
    };
    const rendered = renderRegistersBrief(b);
    const out = RegistersUpdateOutput.parse(DEMO_REGISTERS.draft_registers(request(rendered.text, language, 'update')));
    const checked = checkRegistersUpdate(out, rendered, new Map());
    expect(checked.counts).toMatchObject({ issue: { kept: 1, dropped: 0 }, dependency: { kept: 1, dropped: 0 } });
    expect(checked.issues[0]).toMatchObject({ checkinId: id(500), ownerPersonId: id(105), taskId: id(402), why: null });
    expect(checked.dependencies[0]).toMatchObject({ onPartyId: id(202), taskId: id(401), refs: [{ kind: 'comment', id: id(501) }] });
    // Evidence these answers were not written for asks nothing.
    const quiet = renderRegistersBrief({ ...b, evidence: { ...b.evidence, checkins: [], comments: [{ id: id(502), taskId: id(401), body: 'Started on section 6.', on: '2027-03-09' }] } });
    const none = checkRegistersUpdate(RegistersUpdateOutput.parse(DEMO_REGISTERS.draft_registers(request(quiet.text, language, 'update'))), quiet, new Map());
    expect(none.issues.length + none.dependencies.length).toBe(0);
  });

  it.each(['en', 'ar'] as const)('since last time, propose two changes to the hosting dependency from the comment journey R3 adds, each kept with its reason (%s)', (language) => {
    const b = brief(language);
    b.entries = [{ id: id(600), kind: 'dependency', title: 'The client’s written approval of the hosting company.', status: 'open', state: 'confirmed' }];
    b.evidence = {
      checkins: [],
      comments: [{ id: id(601), taskId: id(404), body: 'Layla Haddad is chasing the client’s written approval of the hosting company; Bayan Hosting is ready to build the environment once it arrives.', on: '2027-03-10' }],
      decisions: [],
      requests: [],
      acceptances: [],
      joined: [],
    };
    const rendered = renderRegistersBrief(b);
    const out = RegistersUpdateOutput.parse(DEMO_REGISTERS.draft_registers(request(rendered.text, language, 'update')));
    const checked = checkRegistersUpdate(out, rendered, new Map([[id(600), 'dependency' as const]]));
    expect(checked.counts).toMatchObject({ change: { kept: 2, dropped: 0 } });
    expect(checked.changes[0]).toMatchObject({ entryId: id(600), ownerPersonId: id(101), field: null, refs: [{ kind: 'comment', id: id(601) }] });
    expect(checked.changes[1]).toMatchObject({ entryId: id(600), ownerPersonId: null, field: 'needed', refs: [{ kind: 'comment', id: id(601) }] });
    for (const c of checked.changes) expect(c.why).toBeTruthy();
  });

  it('since last time, keep a lesson from a signed change request and drop one whose words hold an amount no source holds; neither has a cost (docs/knowledge-and-archive.md section 13.1)', () => {
    const b = brief('en');
    b.evidence = { checkins: [], comments: [], decisions: [], requests: [SIGNED_REQUEST], acceptances: [], joined: [] };
    const rendered = renderRegistersBrief(b);
    const checked = checkRegistersUpdate(RegistersUpdateOutput.parse(lessonAnswer()), rendered, new Map());
    expect(checked.counts.lesson).toEqual({ kept: 1, dropped: 1 });
    expect(checked.lessons.map((l) => l.title)).toEqual(['A results history screen was asked for after the design was approved.']);
    expect(Object.keys(checked.lessons[0]!).sort()).toEqual(['learned', 'nextTime', 'refs', 'title', 'whatHappened', 'why']);
    // The schema Deputy answers in has no field for a cost or saving.
    expect(JSON.stringify(z.toJSONSchema(RegistersUpdateOutput))).not.toMatch(/cost|saving|amount/i);
  });

  it('removes from an issue any run of six words of the note, and every confidence level', () => {
    const note = 'The booking flow needs another round with the clinicians before we can sign it off.';
    expect(withoutNoteWords('The booking flow needs another round with the clinicians, so the design is at risk.', note)).toBe('so the design is.');
    expect(withoutNoteWords('The booking flow needs a further design round with the clinicians.', note)).toBe('The booking flow needs a further design round with the clinicians.');
  });
});
