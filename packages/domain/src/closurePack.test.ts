import { describe, expect, it } from 'vitest';
import { packFlags, packItemType, packLateBy, packLive, packOffer, packState, type PackCandidate } from './closurePack';
import { assessReadiness, type ReadinessEvidence } from './readiness';
import { NO_REGISTER_EVIDENCE } from './readiness';

const base: PackCandidate = { type: 'file', subKind: 'deliverable', lifecycle: 'approved', sharedWithParty: false, current: true, fromTask: false, access: 'content' };
const of = (c: Partial<PackCandidate>) => packOffer({ ...base, ...c });

describe('what goes in (section 4.2)', () => {
  it('proposes what the party already had: current files shared with it, and documents sent to it', () => {
    expect(of({ sharedWithParty: true })).toBe('proposed');
    expect(of({ type: 'source', subKind: 'contract', lifecycle: 'received', sharedWithParty: true })).toBe('proposed');
    expect(of({ type: 'outgoing', subKind: 'payment_request', lifecycle: 'sent', sharedWithParty: true })).toBe('proposed');
    expect(of({ type: 'outgoing', subKind: 'change_request', lifecycle: 'signed', sharedWithParty: true })).toBe('proposed');
  });

  it('offers, unticked, every other source, file, plan version and sent document the managers read, and an older version of a file shared', () => {
    expect(of({})).toBe('offered');
    expect(of({ sharedWithParty: true, current: false, lifecycle: 'replaced' })).toBe('offered');
    expect(of({ type: 'source', subKind: 'contract', lifecycle: 'received' })).toBe('offered');
    expect(of({ type: 'plan', subKind: 'charter', lifecycle: 'approved' })).toBe('offered');
    expect(of({ type: 'plan', subKind: 'schedule', lifecycle: 'replaced' })).toBe('offered');
    expect(of({ type: 'outgoing', subKind: 'report', lifecycle: 'sent' })).toBe('offered');
    // A task's file kept in the archive is a file of the archive, offered and flagged when ticked.
    expect(of({ fromTask: true })).toBe('offered');
    expect(packItemType({ type: 'file', fromTask: true })).toBe('task_file');
    expect(packItemType({ type: 'file', fromTask: false })).toBe('file');
  });

  it('asks to keep a task’s file in the archive first, and never offers drafts, cancelled or unsent documents, the stakeholder register, another pack, or what the reader cannot open', () => {
    expect(of({ type: 'task_file', subKind: null, lifecycle: 'on_task' })).toBe('keep_first');
    expect(of({ type: 'plan', subKind: 'charter', lifecycle: 'draft' })).toBe('never');
    expect(of({ type: 'plan', subKind: 'stakeholders', lifecycle: 'approved' })).toBe('never');
    for (const lifecycle of ['draft', 'approved', 'cancelled']) expect([lifecycle, of({ type: 'outgoing', subKind: 'payment_request', lifecycle, sharedWithParty: true })]).toEqual([lifecycle, 'never']);
    expect(of({ type: 'outgoing', subKind: 'closure_pack', lifecycle: 'sent', sharedWithParty: true })).toBe('never');
    expect(of({ access: 'metadata', sharedWithParty: true })).toBe('never');
  });
});

describe('a pack’s state and flags', () => {
  it('reads accepted in the app apart from signed on paper, and returned', () => {
    expect(packState({ status: 'draft', outcome: null, answerVia: null })).toBe('draft');
    expect(packState({ status: 'sent', outcome: null, answerVia: null })).toBe('sent');
    expect(packState({ status: 'sent', outcome: 'signed', answerVia: 'app' })).toBe('accepted');
    expect(packState({ status: 'sent', outcome: 'signed', answerVia: 'paper' })).toBe('signed');
    expect(packState({ status: 'sent', outcome: 'declined', answerVia: 'app' })).toBe('returned');
    expect(['draft', 'approved', 'sent', 'accepted', 'signed', 'returned', 'cancelled'].filter((s) => packLive(s as never))).toEqual(['draft', 'approved', 'sent']);
  });

  it('counts days late from the day it was due to the day it was delivered, and none where a day is missing', () => {
    expect(packLateBy({ dueOn: '2026-09-30', doneOn: '2026-10-28' })).toBe(28);
    expect(packLateBy({ dueOn: '2026-10-28', doneOn: '2026-10-26' })).toBe(-2);
    expect(packLateBy({ dueOn: null, doneOn: '2026-10-28' })).toBeNull();
    expect(packLateBy({ dueOn: '2026-09-30', doneOn: null })).toBeNull();
    // From the Saturday the contract gives, and not from the Thursday the Schedule carries for it.
    const dueOff = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    expect(['2027-05-15', '2027-05-20'].map((doneOn) => packLateBy({ dueOn: '2027-05-13', dueOff, doneOn }))).toEqual([0, 5]);
    // Two dates and no word on which holds: it is late against neither.
    expect(packLateBy({ dueOn: '2027-06-15', dueOr: { on: '2027-06-22', clause: 'Annex B, M4' }, doneOn: '2027-06-18' })).toBeNull();
  });

  it('counts the flags still to settle: flagged items and entries not included on purpose, removed lines left out', () => {
    const item = (id: string, flagged: boolean) => ({ id, flagged }) as never;
    const line = (id: string, flagged: boolean) => ({ id, flagged }) as never;
    const c = { items: [item('a', true), item('b', false), item('c', true)], open: [line('d', true), line('e', true)], removed: [{ section: 'open' as const, id: 'e', by: 'Hana Aziz' }], includedOnPurpose: ['c'] };
    expect(packFlags(c)).toEqual([
      { id: 'a', kind: 'item' },
      { id: 'd', kind: 'entry' },
    ]);
  });
});

describe('closing’s handover (E115)', () => {
  const evidence = (handover: ReadinessEvidence['handover']): ReadinessEvidence => ({
    reading: { finished: true, proposed: 0, confirmed: 0 },
    findings: { open: 0, total: 0 },
    questions: { open: 0, total: 0 },
    sponsorNamed: true,
    clientEmailSent: true,
    approved: {},
    acceptances: { recorded: 1, waiting: 0 },
    payments: { due: 1, sent: 1 },
    registers: NO_REGISTER_EVIDENCE,
    handover,
  });
  const handover = (e: ReadinessEvidence, marks: { key: string; status: 'ready' | 'not_applicable'; note: string | null }[] = []) =>
    assessReadiness('closing', e, marks as never).find((i) => i.key === 'handover')!;

  it('is met from evidence once every party owed a milestone accepted or signed a pack, with the latest answer', () => {
    expect(handover(evidence({ owed: 1, prepared: 1, answered: [] }))).toMatchObject({ status: 'missing', auto: true, reason: 'handover_waiting', count: 1 });
    // A manager's mark does not stand in for the answer of a party a pack was prepared for.
    expect(handover(evidence({ owed: 1, prepared: 1, answered: [] }), [{ key: 'handover', status: 'ready', note: null }])).toMatchObject({ status: 'missing', reason: 'handover_waiting' });
    expect(handover(evidence({ owed: 1, prepared: 1, answered: [{ party: 'Qamar Health Cluster', on: '2027-03-15', via: 'app' }] }))).toMatchObject({
      status: 'ready',
      auto: true,
      reason: 'handover_met',
      handover: { on: '2027-03-15', party: 'Qamar Health Cluster', via: 'app' },
    });
  });

  it('keeps the project manager’s own mark for a party no pack was ever prepared for, such as one handed over on paper before packs (review finding 10)', () => {
    const mark = [{ key: 'handover', status: 'ready' as const, note: 'Handed over at the meeting on 2 March 2027.' }];
    // Handed over on paper before 5a and marked ready: no pack was prepared, so the mark stands.
    expect(handover(evidence({ owed: 1, prepared: 0, answered: [] }), mark)).toMatchObject({ status: 'ready', auto: false, reason: 'marked_ready', note: 'Handed over at the meeting on 2 March 2027.' });
    // Unmarked, there is no pack for anybody to accept yet, which is what it says, and it offers the mark.
    expect(handover(evidence({ owed: 1, prepared: 0, answered: [] }))).toMatchObject({ status: 'missing', auto: false, reason: 'handover_unprepared', count: 1 });
    // While one party has a pack to answer, that is what is waited for; once it has, the other's pack is.
    expect(handover(evidence({ owed: 2, prepared: 1, answered: [] }))).toMatchObject({ status: 'missing', auto: false, reason: 'handover_waiting', count: 1 });
    expect(handover(evidence({ owed: 2, prepared: 1, answered: [{ party: 'Qamar Health Cluster', on: '2027-03-15', via: 'app' }] }))).toMatchObject({ status: 'missing', auto: false, reason: 'handover_unprepared', count: 1 });
    // Two parties: one accepted a pack, the other never had one prepared and is covered by the mark.
    expect(handover(evidence({ owed: 2, prepared: 1, answered: [{ party: 'Qamar Health Cluster', on: '2027-03-15', via: 'app' }] }), mark)).toMatchObject({
      status: 'ready',
      reason: 'handover_met',
      handover: { party: 'Qamar Health Cluster' },
    });
    // Two parties, a pack prepared for both and one answered: the mark does not stand in for the other's answer.
    expect(handover(evidence({ owed: 2, prepared: 2, answered: [{ party: 'Qamar Health Cluster', on: '2027-03-15', via: 'app' }] }), mark)).toMatchObject({ status: 'missing', count: 1 });
  });

  it('stays the project manager’s mark on a project with no party owed a milestone', () => {
    expect(handover(evidence({ owed: 0, prepared: 0, answered: [] }))).toMatchObject({ status: 'missing', auto: false, reason: 'needs_your_mark' });
    expect(handover(evidence(undefined), [{ key: 'handover', status: 'ready', note: 'Handed over at the meeting.' }])).toMatchObject({ status: 'ready', reason: 'marked_ready' });
  });
});
