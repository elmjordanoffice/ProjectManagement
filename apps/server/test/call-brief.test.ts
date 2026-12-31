/**
 * The brief for a call with the client on the demo project (packages/domain/src/callBrief.ts), with its
 * contract read by hand-written answers and Deputy off, on Wednesday 10 March 2027: the questions, what
 * each side owes, what the client is likely to raise, and what an answer changes everywhere.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { planId } from '../../../packages/db/seed/plan';
import { EVERYONE, playedMatters, refusal, type Person, type PlayedMatters } from './matters-setup';

const P = DEMO.project;
let p: PlayedMatters;
beforeAll(async () => {
  p = await playedMatters();
}, 180_000);
afterAll(() => p.close());

const brief = (who: Person = 'layla') => p.api(who).briefs.forCall.query({ projectId: P });
const alone = (who: Person = 'layla') => p.api(who).briefs.forCallAlone.query({ projectId: P });

describe('the brief for a call', () => {
  it('asks each open question once, the soonest needed first, of the person at the client, and says when they were last heard from', async () => {
    const b = await brief();
    expect([b.for?.partyName, b.for?.person?.name, b.lastHeardOn]).toEqual(['Qamar Health Cluster', 'Salma Rahman', '2027-02-17']);
    expect(b.questions).toHaveLength(4);
    expect(b.questions[0]).toMatchObject({ neededBy: '2027-03-15', dependencies: [{ label: 'D1', neededBy: '2027-03-15' }] });
    expect(b.questions.map((q) => q.key)).toEqual((await p.api('layla').matters.questions.query({ projectId: P })).questions.map((q) => q.key));
    expect(b.answered).toEqual([]);
  });

  it('says what we owe them and what they owe us, each with the contract’s date, the one first agreed or the register’s', async () => {
    const b = await brief();
    const rows = (list: typeof b.weOwe) => list.map((r) => [r.on, r.other?.on ?? null, r.name, r.from.kind === 'contract' ? r.from.source : r.from.kind]);
    expect(rows(b.weOwe)).toEqual([
      ['2027-03-07', null, 'Solution design accepted', 'Annex B, M2'],
      ['2027-04-30', null, 'Integration complete', 'Annex B, M3'],
      ['2027-06-15', '2027-06-22', 'Release for user acceptance testing', 'Clause 4.3'],
      ['2027-07-18', null, 'Train forty client staff as trainers', 'agreed'],
      ['2027-08-03', null, 'User acceptance testing complete', 'Annex B, M5'],
      ['2027-08-31', null, 'Go-live', 'Clause 4.4'],
      ['2027-09-26', null, 'Hand over and close the project', 'agreed'],
    ]);
    // Their review of the design is not owed yet: it waits for late work of ours.
    expect(rows(b.theyOwe)).toEqual([
      ['2027-03-15', null, 'The client’s written approval of the hosting company.', 'register'],
      ['2027-05-23', null, 'Anonymised test data from the client', 'agreed'],
    ]);
  });

  it('holds nothing that may not be seen beside the manager: no colleague, no share done, no risk, no forecast', async () => {
    const text = JSON.stringify(await brief());
    const ours = (await p.owner.query<{ name: string }>("select pe.name from person pe join party pa on pa.id = pe.party_id where pe.project_id = $1 and pa.kind <> 'client'", [P])).rows.map((r) => r.name);
    const risks = (await p.owner.query<{ title: string }>("select title from register_entry where project_id = $1 and kind = 'risk'", [P])).rows.map((r) => r.title);
    expect(ours.length).toBeGreaterThan(5);
    expect([...ours, ...risks, 'percent', 'confidence', 'likely', 'late', '2027-09-22', '2027-12-08'].filter((w) => text.includes(w))).toEqual([]);
  });

  it('keeps what the client is likely to raise apart: their ten days, the decision with the sponsor, and go-live with what brings it back', async () => {
    const overlap = (await p.owner.query<{ id: string }>('select id from task_link where successor_id = $1', [planId('booking')])).rows[0]!.id;
    await p.api('layla').whatIf.save.mutate({ projectId: P, id: null, version: null, name: 'Start the build while the design is reviewed', base: 'plan', changes: [{ kind: 'overlap', linkId: overlap, fromTaskId: planId('ux'), percent: 50 }] });
    const t = await alone();
    expect(t.reviews).toMatchObject([
      { name: 'Client review of the design', start: '2027-03-22', finish: '2027-04-04', workingDays: 10, clause: '7.1', after: [{ name: 'Write the solution design document', finish: '2027-03-17' }, { name: 'UX design and clickable prototype', finish: '2027-03-21' }] },
    ]);
    expect(t.decisions.map((d) => [d.question, d.decideBy])).toEqual([['Ask Qamar for the interface specification of the hospital information system.', '2027-03-24']]);
    expect(t.keyDate).toMatchObject({ name: 'Go-live', contract: '2027-08-31', dates: { earliest: '2027-09-26', likely: '2027-12-08' } });
    expect(t.bringsBack).toMatchObject([{ name: 'Start the build while the design is reviewed', dates: { earliest: '2027-08-31', likely: '2027-11-03' } }]);
  });

  it('is for the managers alone, and the co-manager reads the same', async () => {
    expect(await brief('hana')).toEqual(await brief());
    for (const who of EVERYONE.filter((w) => w !== 'layla' && w !== 'hana')) {
      expect([who, await refusal(brief(who)), await refusal(alone(who))]).toEqual([who, 'FORBIDDEN notAllowed', 'FORBIDDEN notAllowed']);
    }
  });
});

describe('a meeting’s brief', () => {
  /** The brief for a meeting, read once and deleted. */
  async function meeting(who: { with: 'client' | 'sponsor' | 'team'; partyId?: string }) {
    const { id: briefId } = await p.api('layla').briefs.create.mutate({ projectId: P, ...who, meetsOn: '2027-03-14', language: 'en' });
    try {
      return await p.api('layla').briefs.get.query({ briefId });
    } finally {
      await p.api('layla').briefs.delete.mutate({ briefId });
    }
  }
  const client = async () => meeting({ with: 'client', partyId: (await p.api('layla').commitments.list.query({ projectId: P })).parties.find((party) => party.kind === 'client')!.id });

  it('brings back the call’s own questions from the client, the sponsor’s decision from the sponsor, and nothing from the team', async () => {
    const { questions } = await brief();
    expect((await client()).bringBack).toEqual({ questions, decisions: [] });
    const fromSponsor = (await meeting({ with: 'sponsor' })).bringBack;
    expect([fromSponsor.questions, fromSponsor.decisions.map((d) => [d.question, d.decideBy])]).toEqual([
      [],
      [
        ['Add a second developer to the integration with the hospital information system for eight weeks.', '2027-03-15'],
        ['Ask Qamar for the interface specification of the hospital information system.', '2027-03-24'],
      ],
    ]);
    expect((await meeting({ with: 'team' })).bringBack).toEqual({ questions: [], decisions: [] });
  });

  it('says of late work of ours the day it can be done at the earliest, for the manager alone', async () => {
    const { topic, sections, earliest, sheet } = await client();
    const hard = [...sections.waiting, ...sections.owe].find((item) => topic && 'ref' in topic && item.ref === topic.ref);
    expect([topic, hard?.source === 'commitment' && [hard.name, hard.finish], earliest]).toEqual([{ by: 'rule', ref: hard?.ref, rule: 'owed_late', deputyFailed: false }, ['UX design and clickable prototype', '2027-02-10'], '2027-03-21']);
    expect(JSON.stringify(sheet)).not.toContain(earliest);
  });
});

describe('an answer recorded on the call', () => {
  it('settles the date the contract gives twice, in the Schedule too, and is the last word heard from the client', async () => {
    const q = (await brief()).questions.find((x) => x.dated)!;
    expect(q.dated).toMatchObject({ taskId: planId('m4'), dates: [{ on: '2027-06-15', source: 'Clause 4.3' }, { on: '2027-06-22', source: 'Annex B, M4' }] });
    const input = {
      projectId: P, key: q.key, answer: '22 June 2027.', question: q.question, findings: q.findings, dependencies: [], fromClient: true,
      date: { taskId: q.dated!.taskId, version: q.dated!.version, on: '2027-06-22' },
    };
    // A day the contract does not give settles nothing, and neither does another task.
    expect(await refusal(p.api('layla').matters.answer.mutate({ ...input, date: { ...input.date, on: '2027-06-30' } }))).toBe('CONFLICT changedElsewhere');
    expect(await refusal(p.api('layla').matters.answer.mutate({ ...input, date: { ...input.date, taskId: planId('m6') } }))).toBe('CONFLICT changedElsewhere');
    await p.api('layla').matters.answer.mutate(input);

    const after = await brief();
    expect([after.questions.length, after.lastHeardOn]).toEqual([3, '2027-03-10']);
    expect(after.answered).toMatchObject([{ text: q.text, answer: '22 June 2027.', clauses: [{ clause: '4.3' }, { clause: 'B.2' }] }]);
    expect(after.weOwe.find((r) => r.name === 'Release for user acceptance testing')).toMatchObject({ on: '2027-06-22', other: null, from: { kind: 'contract', source: 'Annex B, M4' } });
    // The client was heard from, so their line leaves "Not heard yet".
    expect((await p.api('layla').notHeard.list.query({ projectId: P })).lines.some((l) => l.kind === 'party')).toBe(false);
  });

  it('leaves the client unheard when the answer came from somewhere else', async () => {
    p.day('2027-03-28');
    const q = (await brief()).questions.find((x) => x.question && x.dependencies.length === 0)!;
    await p.api('layla').matters.answer.mutate({ projectId: P, key: q.key, answer: 'The annex was in the tender folder.', question: q.question, findings: q.findings, dependencies: [] });
    expect((await brief()).lastHeardOn).toBe('2027-03-10');
    p.day('2027-03-10');
  });
});
