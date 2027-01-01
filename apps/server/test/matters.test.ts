/**
 * Matters on the server (docs/ui/house-style.md section 8): one thing that needs the person, counted
 * once, each role's composed from what that role reads. What a role may not see is not in its answer,
 * and nothing in its answer moves when what it may not see changes. The rule is tested in
 * packages/domain/src/matters.test.ts; what is put off is kept as packages/db/test/matters.test.ts says.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { OTHER } from '../../../packages/db/test/harness';
import { planId } from '../../../packages/db/seed/plan';
import { EVERYONE, playedMatters, refusal, type Person, type PlayedMatters } from './matters-setup';

const P = DEMO.project;
let p: PlayedMatters;
const list = (who: Person) => p.api(who).matters.list.query({ projectId: P });
type Listed = Awaited<ReturnType<typeof list>>;
const HOLDS_A_ROLE = ['layla', 'hana', 'yousef', 'omar', 'salma', 'rami'] as const;
const NOT_THE_MANAGERS = ['yousef', 'omar', 'salma', 'rami'] as const;

const questionsIn = (l: Listed) => l.matters.flatMap((m) => (m.kind === 'questions' ? m.questions : []));
const json = (x: unknown) => JSON.stringify(x);
const keysOf = (x: unknown): string[] => (x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => [k, ...keysOf(v)]) : []);

beforeAll(async () => {
  p = await playedMatters();
}, 300_000);
afterAll(async () => p?.close());

describe('the managers’ matters', () => {
  it('join the approval the contract waits for with the question, the issue, the risk and the dependency that rest on it, once', async () => {
    const l = await list('layla');
    const all = questionsIn(l);
    const approval = all.filter((q) => json(q).includes('Bayan Hosting') || q.findings.some((f) => f.title === 'No date for approving the hosting company'));
    expect(approval).toHaveLength(1);
    expect([approval[0]!.question !== null, approval[0]!.findings.length, approval[0]!.entries.map((e) => e.kind).sort(), approval[0]!.neededBy !== null]).toEqual([true, 1, ['dependency', 'risk'], true]);
    // Every open question and issue stands in exactly one of them.
    const questions = (await p.api('layla').reading.questions.query({ projectId: P })).filter((q) => q.status === 'open');
    const findings = (await p.api('layla').reading.findings.query({ projectId: P })).filter((f) => f.status === 'open');
    expect(all.flatMap((q) => (q.question ? [q.question.id] : [])).sort()).toEqual(questions.map((q) => q.id).sort());
    expect(all.flatMap((q) => q.findings.map((f) => f.id)).sort()).toEqual(findings.map((f) => f.id).sort());
    expect(all.length).toBeLessThan(questions.length + findings.length);
  });

  it('are the same number for the two managers, but for what is the project manager’s alone', async () => {
    const [layla, hana] = [await list('layla'), await list('hana')];
    expect(hana.matters.map((m) => m.key)).toEqual(layla.matters.filter((m) => m.kind !== 'delivery').map((m) => m.key));
    expect(hana.people).toBe(0);
  });

  it('say the two late tasks that hold the design up as one, and never count someone to talk to', async () => {
    const l = await list('layla');
    const chain = l.matters.filter((m) => m.kind === 'chain');
    expect(chain).toHaveLength(1);
    expect(chain[0]!.kind === 'chain' && chain[0]!.tasks.map((t) => [t.name, t.daysLate])).toEqual([
      ['UX design and clickable prototype', 28],
      ['Write the solution design document', 24],
    ]);
    expect(new Set(l.matters.map((m) => m.key)).size).toBe(l.matters.length);
  });
});

describe('what waits behind late work', () => {
  it('is the same number on every page, also where nobody has a milestone in between', async () => {
    const layla = p.api('layla');
    const [doc, stone] = [planId('sdd'), planId('m2')];
    const said = async () => {
      const chain = (await list('layla')).matters.find((m) => m.kind === 'chain')!;
      const { commitments, chains } = await layla.commitments.list.query({ projectId: P });
      const digest = await layla.today.project.query({ projectId: P });
      const of = commitments.find((c) => c.taskId === doc)!;
      return { today: chain.holds, next: chain.next.map((n) => n.taskId), commitments: of.downstream, digest: digest.atRisk.find((c) => c.taskId === doc)!.downstream, chain: chains.find((c) => c.steps[0] === doc)!.downstream };
    };
    const had = await said();
    expect(had).toMatchObject({ today: 19, commitments: 19, digest: 19, chain: 19 });
    expect(had.next).toContain(stone);

    const { rows: whose } = await p.owner.query<{ personId: string; allocation: number }>('select person_id as "personId", allocation from task_assignment where task_id = $1', [stone]);
    await layla.plan.assign.mutate({ taskId: stone, assignees: [], expected: whose });
    // The milestone is nobody's commitment now, and all that comes after it still waits.
    const { next, ...counted } = await said();
    expect(counted).toEqual({ today: 18, commitments: 18, digest: 18, chain: 18 });
    // So the path shows one step more.
    expect([next.length, next.slice(0, -1)]).toEqual([had.next.length, had.next.filter((id) => id !== stone)]);
    await layla.plan.assign.mutate({ taskId: stone, assignees: whose, expected: [] });
    expect(await said()).toEqual(had);
  });
});

describe('what a role may not see', () => {
  it('is refused, or not in its answer: no question, issue, risk, dependency, lesson, forecast or count of them', async () => {
    const records = (
      await p.owner.query<{ id: string }>(
        `select id from question where project_id = $1 union all select id from finding where project_id = $1
         union all select id from register_entry where project_id = $1 union all select id from private_review where project_id = $1 union all select id from people_prompt where project_id = $1`,
        [P],
      )
    ).rows.map((r) => r.id);
    expect(records.length).toBeGreaterThan(8);
    for (const who of NOT_THE_MANAGERS) {
      const l = await list(who);
      const text = json(l);
      expect([who, records.filter((id) => text.includes(id))]).toEqual([who, []]);
      expect([who, l.later, l.comingUp, l.people]).toEqual([who, [], [], 0]);
      expect([who, await refusal(p.api(who).matters.questions.query({ projectId: P }))]).toEqual([who, 'FORBIDDEN notAllowed']);
    }
    // A check-in stays with the team: neither the sponsor nor a guest reads one here.
    for (const who of ['omar', 'salma', 'rami'] as const) {
      const keys = new Set(keysOf(await list(who)));
      expect([who, ['confidence', 'expectedOn', 'percent', 'owners', 'heldUpBy', 'askedBy'].filter((k) => keys.has(k))]).toEqual([who, []]);
    }
  });

  it('cannot be told from its answer: nothing moves when a question is answered, a risk closed and a date asked for', async () => {
    const before = new Map(await Promise.all(NOT_THE_MANAGERS.map(async (who) => [who, json(await list(who))] as const)));
    const open = questionsIn(await list('layla')).find((q) => q.question === null)!;
    await p.api('layla').matters.answer.mutate({ projectId: P, key: open.key, answer: 'A monthly report.', question: null, findings: open.findings.map((f) => ({ id: f.id, version: f.version })), dependencies: [] });
    const risk = (await p.api('layla').registers.entries.query({ projectId: P, view: 'raid' })).entries.find((e) => e.kind === 'risk' && e.open && e.label !== 'R1')!;
    await p.api('layla').registers.setStatus.mutate({ entryId: risk.id, version: risk.version, status: 'closed', reviewed: false, reviewOn: null, note: null });
    await p.api('layla').notHeard.askForDate.mutate({ projectId: P, taskIds: [planId('ux')], inPerson: true });
    for (const who of NOT_THE_MANAGERS) expect([who, json(await list(who))]).toEqual([who, before.get(who)]);
  });

  it('names no one by id, and joins no one’s records', async () => {
    const people = (await p.owner.query<{ id: string }>('select id from person where org_id = $1 union all select id from app_user', [DEMO.org])).rows.map((r) => r.id);
    for (const who of HOLDS_A_ROLE) {
      const text = json(await list(who));
      expect([who, people.filter((id) => text.includes(id))]).toEqual([who, []]);
    }
  });

  it('is refused whole to those who hold no role on the project, and to another organisation', async () => {
    for (const who of EVERYONE.filter((w) => !(HOLDS_A_ROLE as readonly string[]).includes(w))) {
      expect([who, await refusal(list(who))]).toEqual([who, 'FORBIDDEN notOnProject']);
    }
    expect(await refusal(p.api('layla').matters.list.query({ projectId: OTHER.project }))).toBe('FORBIDDEN notOnProject');
  });
});

describe('each role’s own', () => {
  it('the sponsor’s are the decisions asked of him; a team member’s, their own late work that can move; the client’s, what waits on her', async () => {
    const before = (await list('omar')).matters;
    expect([before.length, before.every((m) => m.kind === 'decide')]).toEqual([2, true]);
    const [omar] = await p.api('layla').decisions.sponsors.query({ projectId: P });
    const { id } = await p.api('layla').decisions.create.mutate({
      projectId: P, question: 'Hold the steering committee in Riyadh.', context: null, decideBy: '2027-03-15', taskId: null, involved: [], options: [], ask: { personId: omar!.personId, asks: 'approve' },
    });
    expect((await list('omar')).matters).toEqual(before);
    const page = await p.api('layla').decisions.get.query({ projectId: P, id });
    await p.api('layla').decisions.addressSponsor.mutate({ id, version: page.decision.version, personId: omar!.personId, asks: 'approve', decideBy: '2027-03-15', ask: true });
    const now = (await list('omar')).matters;
    expect([now.length, now.some((m) => m.kind === 'decide' && m.on === '2027-03-15' && m.ask.question === 'Hold the steering committee in Riyadh.')]).toEqual([3, true]);
    // It waits for him, so it is on the managers' Coming up and is no matter of theirs before its day.
    const layla = await list('layla');
    expect([layla.matters.some((m) => m.kind === 'sponsor' || m.kind === 'decision'), layla.comingUp.some((c) => c.kind === 'decision' && c.withSponsor && c.question === 'Hold the steering committee in Riyadh.')]).toEqual([false, true]);
    expect(json(await list('yousef'))).not.toContain('steering committee');
    expect((await list('yousef')).matters.map((m) => m.kind)).toEqual(['own']);
    for (const who of ['salma', 'rami'] as const) expect((await list(who)).matters.every((m) => m.kind === 'answer' || m.kind === 'late')).toBe(true);
  });
});

describe('answering a question everywhere it stands', () => {
  it('is all or nothing: a stale version of one record leaves the rest as they were', async () => {
    const q = questionsIn(await list('layla')).find((x) => x.entries.some((e) => e.kind === 'dependency'))!;
    const input = {
      projectId: P, key: q.key, answer: 'Yes, approved in writing on 9 March.', question: { id: q.question!.id, version: q.question!.version },
      findings: q.findings.map((f) => ({ id: f.id, version: f.version })), dependencies: q.entries.filter((e) => e.kind === 'dependency').map((e) => ({ id: e.id, version: e.version })),
    };
    expect(await refusal(p.api('layla').matters.answer.mutate({ ...input, dependencies: input.dependencies.map((d) => ({ ...d, version: d.version + 1 })) }))).toMatch(/^(CONFLICT|BAD_REQUEST)/);
    expect(questionsIn(await list('layla')).find((x) => x.key === q.key)).toEqual(q);

    const { documentId } = await p.api('layla').matters.answer.mutate(input);
    expect(questionsIn(await list('layla')).some((x) => x.key === q.key)).toBe(false);
    const kept = (await p.owner.query('select status, answer_document_id from question where id = $1', [q.question!.id])).rows[0];
    expect(kept).toEqual({ status: 'answered', answer_document_id: documentId });
    expect((await p.owner.query('select status, resolution_note from finding where id = $1', [q.findings[0]!.id])).rows[0]).toEqual({ status: 'resolved', resolution_note: input.answer });
    expect((await p.owner.query('select status from register_entry where id = $1', [input.dependencies[0]!.id])).rows[0]).toEqual({ status: 'met' });
  });

  it('closes nothing that does not rest on the question, and is the managers’ alone', async () => {
    const [a, b] = questionsIn(await list('layla')).filter((q) => q.findings.length > 0);
    const input = { projectId: P, key: a!.key, answer: 'Yes.', question: a!.question ? { id: a!.question.id, version: a!.question.version } : null, findings: [{ id: b!.findings[0]!.id, version: b!.findings[0]!.version }], dependencies: [] };
    expect(await refusal(p.api('layla').matters.answer.mutate(input))).toBe('CONFLICT changedElsewhere');
    for (const who of [...NOT_THE_MANAGERS, 'faris'] as const) expect([who, await refusal(p.api(who).matters.answer.mutate(input))]).toEqual([who, 'FORBIDDEN notAllowed']);
  });
});

describe('Not yet', () => {
  it('is the last word heard from the client, and leaves the question open with what rests on it', async () => {
    const q = questionsIn(await list('layla'))[0]!;
    const { lastHeardOn: before, today } = await p.api('layla').briefs.forCall.query({ projectId: P });
    expect(before).not.toBe(today);
    await p.api('layla').matters.notYet.mutate({ projectId: P, key: q.key, note: 'Not yet' });
    expect(questionsIn(await list('layla')).find((x) => x.key === q.key)).toEqual(q);
    expect((await p.api('layla').briefs.forCall.query({ projectId: P })).lastHeardOn).toBe(today);
  });

  it('is said of an open question alone, and by the managers alone', async () => {
    expect(await refusal(p.api('layla').matters.notYet.mutate({ projectId: P, key: 'question:none', note: 'Not yet' }))).toBe('CONFLICT changedElsewhere');
    const { key } = questionsIn(await list('layla'))[0]!;
    for (const who of [...NOT_THE_MANAGERS, 'faris'] as const) expect([who, await refusal(p.api(who).matters.notYet.mutate({ projectId: P, key, note: 'Not yet' }))]).toEqual([who, 'FORBIDDEN notAllowed']);
  });
});

describe('Not this week', () => {
  const putOff = (who: Person, parts: string[], until: string | null) => p.api(who).matters.putOff.mutate({ projectId: P, parts, until });

  it('takes a matter out of the list and its number until the day given, whoever put it off, and for them alone', async () => {
    // The client owes something that is late, so that they have a matter too.
    const due = (day: string | null) => p.owner.query('update plan_task set deadline = $1 where id = $2 returning deadline', [day, planId('data')]);
    const [{ deadline }] = (await p.owner.query<{ deadline: string | null }>('select deadline::text from plan_task where id = $1', [planId('data')])).rows as [{ deadline: string | null }];
    await due('2027-03-05');
    const all = { layla: (await list('layla')).matters, yousef: (await list('yousef')).matters, omar: (await list('omar')).matters, salma: (await list('salma')).matters };
    for (const who of ['layla', 'yousef', 'omar', 'salma'] as const) {
      const [first, ...rest] = all[who];
      expect([who, first]).not.toEqual([who, undefined]);
      await putOff(who, first!.parts, '2027-03-14');
      expect([who, (await list(who)).matters.map((m) => m.key)]).toEqual([who, rest.map((m) => m.key)]);
    }
    expect((await list('hana')).matters.map((m) => m.key)).toContain(all.layla[0]!.key);
    for (const who of ['layla', 'yousef', 'omar', 'salma'] as const) {
      await putOff(who, all[who][0]!.parts, null);
      expect([who, (await list(who)).matters]).toEqual([who, all[who]]);
    }
    await due(deadline);
  });

  it('gives a matter back when a late task is added to it', async () => {
    const chain = (await list('layla')).matters.find((m) => m.kind === 'chain')!;
    expect(chain.parts.length).toBeGreaterThan(1);
    // Put off while it held one late task fewer.
    await putOff('layla', chain.parts.slice(1), '2027-03-14');
    expect((await list('layla')).matters.map((m) => m.key)).toContain(chain.key);
    await putOff('layla', chain.parts, '2027-03-14');
    expect((await list('layla')).matters.map((m) => m.key)).not.toContain(chain.key);
    await putOff('layla', chain.parts, null);
  });

  it('is never for longer than two weeks, nor for a day that has passed', async () => {
    for (const until of ['2027-03-10', '2027-03-25', '2027-02-01']) expect(await refusal(putOff('layla', ['x'], until))).toBe('BAD_REQUEST invalid');
  });
});

describe('Ask for a date', () => {
  it('says which of the work is the asker’s own, and asks nobody', async () => {
    const ask = () => p.api('layla').notHeard.askForDate.mutate({ projectId: P, taskIds: [planId('sdd')] });
    const [mine] = (await p.owner.query<{ id: string }>("select id from person where project_id = $1 and name = 'Layla Haddad'", [P])).rows;
    const held = (await p.owner.query<{ task_id: string; person_id: string; org_id: string; project_id: string }>('delete from task_assignment where task_id = $1 returning *', [planId('sdd')])).rows;
    expect(held).toHaveLength(1);
    const name = 'Write the solution design document';
    const give = (person: string) => p.owner.query('insert into task_assignment select * from jsonb_populate_record(null::task_assignment, $1::jsonb)', [json({ ...held[0]!, person_id: person })]);
    await give(mine!.id);
    expect(await ask()).toEqual({ asked: [], answerIds: [], notReached: [], yours: [{ taskId: planId('sdd'), name }] });
    await p.owner.query('delete from task_assignment where task_id = $1', [planId('sdd')]);
    await give(held[0]!.person_id);
  });

  it('reaches the owners who have an account, gives back the rest by name, and ends the matter once everyone was asked', async () => {
    // Dana was asked in person above; the design document's owner has an account.
    const chain = async () => (await list('layla')).matters.find((m) => m.kind === 'chain');
    const before = await chain();
    expect(before && 'tasks' in before && before.tasks.map((t) => [t.name, t.needsDay, t.reached])).toEqual([
      ['UX design and clickable prototype', false, []],
      ['Write the solution design document', true, ['Yousef Karim']],
    ]);
    expect(await p.api('layla').notHeard.askForDate.mutate({ projectId: P, taskIds: [planId('sdd'), planId('ux')] })).toEqual({ asked: [planId('sdd')], answerIds: [expect.any(String)], notReached: [], yours: [] });
    expect(await chain()).toBeUndefined();
    // Asked twice is asked once, and the owner reads the ask beside their own commitment.
    expect(await p.api('hana').notHeard.askForDate.mutate({ projectId: P, taskIds: [planId('sdd')] })).toEqual({ asked: [], answerIds: [], notReached: [], yours: [] });
    expect((await list('yousef')).matters).toMatchObject([{ kind: 'own', askedBy: 'Layla Haddad', askedOn: '2027-03-10' }]);
    expect((await p.api('layla').notHeard.askedForDate.query({ projectId: P })).map((a) => a.askedOn)).toEqual(['2027-03-10', '2027-03-10']);
  });

  it('is taken back by whoever asked, on the same day, as if it had not been asked', async () => {
    const [sdd, ux] = [planId('sdd'), planId('ux')];
    const asks = async (who: 'layla' | 'hana') => Object.fromEntries((await p.api(who).notHeard.askedForDate.query({ projectId: P })).map((a) => [a.taskId, a.answerId]));
    const own = await asks('layla');
    expect(own).toEqual({ [sdd]: expect.any(String), [ux]: expect.any(String) });
    const back = (who: Parameters<typeof p.api>[0]) => p.api(who).notHeard.takeBack.mutate({ projectId: P, answerIds: [own[sdd]!] });
    // It is Layla's to take back, and nobody else's.
    expect(await asks('hana')).toEqual({ [sdd]: null, [ux]: null });
    expect(await refusal(back('hana'))).toMatch(/^FORBIDDEN/);
    for (const who of [...NOT_THE_MANAGERS, 'faris'] as const) expect([who, await refusal(back(who))]).toEqual([who, 'FORBIDDEN notAllowed']);
    // Not on a later day: it has been read by then.
    const askedOn = (on: string) => p.owner.query('update not_heard_answer set answered_on = $2 where id = $1', [own[sdd], on]);
    await askedOn('2027-03-09');
    expect((await asks('layla'))[sdd]).toBeNull();
    expect(await refusal(back('layla'))).toBe('BAD_REQUEST noLongerValid');
    await askedOn('2027-03-10');

    expect(await back('layla')).toEqual({ takenBack: [own[sdd]] });
    expect(await asks('layla')).toEqual({ [ux]: own[ux] });
    // The owner reads nothing of it, the matter is back, and the work can be asked about again.
    expect(await p.api('yousef').notHeard.mine.query({ projectId: P })).toEqual([]);
    expect((await list('yousef')).matters.some((m) => 'askedBy' in m && m.askedBy)).toBe(false);
    expect((await list('layla')).matters.some((m) => m.kind === 'chain')).toBe(true);
    expect(await refusal(back('layla'))).toMatch(/^NOT_FOUND/);
    expect(await p.api('layla').notHeard.askForDate.mutate({ projectId: P, taskIds: [sdd] })).toEqual({ asked: [sdd], answerIds: [expect.any(String)], notReached: [], yours: [] });
  });

  it('asks about work that is expected to miss its day too, before it is late', async () => {
    const data = planId('data');
    const piece = (await p.api('layla').commitments.list.query({ projectId: P })).commitments.find((c) => c.taskId === data)!;
    expect([piece.overdue, piece.due < (await p.api('layla').plan.get.query({ projectId: P })).tasks.find((t) => t.id === data)!.expected!]).toEqual([false, true]);
    // It is the client's to bring, so nobody is asked here until the manager says that they have asked.
    expect(await p.api('layla').notHeard.askForDate.mutate({ projectId: P, taskIds: [data] })).toEqual({ asked: [], answerIds: [], notReached: [{ taskId: data, name: piece.name, owners: [{ name: 'Salma Rahman', ours: false }] }], yours: [] });
    const { asked, answerIds } = await p.api('layla').notHeard.askForDate.mutate({ projectId: P, taskIds: [data], inPerson: true });
    expect(asked).toEqual([data]);
    await p.api('layla').notHeard.takeBack.mutate({ projectId: P, answerIds });
  });

  it('is the managers’ alone, and passes over work that is done or held up', async () => {
    for (const who of [...NOT_THE_MANAGERS, 'faris'] as const) {
      expect([who, await refusal(p.api(who).notHeard.askForDate.mutate({ projectId: P, taskIds: [planId('sdd')] }))]).toEqual([who, 'FORBIDDEN notAllowed']);
      expect([who, await refusal(p.api(who).notHeard.askedForDate.query({ projectId: P }))]).toEqual([who, 'FORBIDDEN notAllowed']);
    }
    expect(await p.api('layla').notHeard.askForDate.mutate({ projectId: P, taskIds: [planId('review'), planId('sponsor')], inPerson: true })).toEqual({ asked: [], answerIds: [], notReached: [], yours: [] });
  });
});

describe('work that is to be done by now and that nobody has', () => {
  it('is one matter of the managers’ and of nobody else’s, and goes once somebody has it', async () => {
    const layla = p.api('layla');
    const theirs = async (who: Person) => (await list(who)).matters.filter((m) => m.kind === 'unassigned');
    expect(await theirs('layla')).toEqual([]);
    const before = new Map(await Promise.all(NOT_THE_MANAGERS.map(async (who) => [who, json(await list(who))] as const)));
    const add = async (name: string, start: string, more: { deadline?: string; milestone?: boolean } = {}) => (await layla.plan.addTask.mutate({ projectId: P, name, start, duration: 3, ...more })).id;
    const today = await add('Test the sign-in', '2027-03-10');
    const late = await add('Write the guide', '2027-03-01', { deadline: '2027-03-04' });
    // One that comes later, and a date, are nobody's to begin yet.
    await add('Train the clinics', '2027-03-14');
    await add('Kick-off held', '2027-03-10', { milestone: true });

    const both = {
      kind: 'unassigned', key: 'unassigned', state: 'late', on: '2027-03-04', parts: [`unassigned:${late}:late`, `unassigned:${today}`],
      work: [
        { taskId: late, name: 'Write the guide', start: '2027-03-01', begun: false, waits: false, daysLate: 6 },
        { taskId: today, name: 'Test the sign-in', start: '2027-03-10', begun: false, waits: false, daysLate: 0 },
      ],
    };
    for (const who of ['layla', 'hana'] as const) expect([who, await theirs(who)]).toEqual([who, [both]]);
    for (const who of NOT_THE_MANAGERS) expect([who, json(await list(who))]).toEqual([who, before.get(who)]);
    // It is counted once: late work that somebody has is a matter of its own.
    expect((await list('layla')).matters.flatMap((m) => ('tasks' in m ? m.tasks.map((t) => t.taskId) : [])).filter((id) => id === late || id === today)).toEqual([]);

    // Put off, it is back as soon as there is more of it.
    await layla.matters.putOff.mutate({ projectId: P, parts: both.parts, until: '2027-03-14' });
    expect(await theirs('layla')).toEqual([]);
    const more = await add('Set up the test room', '2027-03-09');
    expect((await theirs('layla')).map((m) => m.work.map((w) => w.taskId))).toEqual([[late, more, today]]);

    const [yousef] = (await p.owner.query<{ id: string }>("select id from person where project_id = $1 and name = 'Yousef Karim'", [P])).rows;
    for (const taskId of [late, more, today]) await layla.plan.assign.mutate({ taskId, assignees: [{ personId: yousef!.id, allocation: 100 }], expected: [] });
    expect(await theirs('layla')).toEqual([]);

    // A milestone whose date in the contract has passed is late, though the plan has it after work that is still to come.
    const rewrite = await add('Rewrite the guide', '2027-03-21');
    const stone = await add('Guide accepted', '2027-03-21', { milestone: true, deadline: '2027-03-07' });
    await layla.plan.addLink.mutate({ predecessorId: rewrite, successorId: stone });
    expect(await theirs('layla')).toMatchObject([{ state: 'late', on: '2027-03-07', work: [{ taskId: stone, waits: true, daysLate: 3 }] }]);

    // While that date has still to come, the managers are told that the plan goes past it, and nobody else is.
    const printed = await add('Guide printed', '2027-03-21', { milestone: true, deadline: '2027-03-15' });
    await layla.plan.addLink.mutate({ predecessorId: rewrite, successorId: printed });
    const { finish } = (await layla.plan.get.query({ projectId: P })).tasks.find((t) => t.id === printed)!;
    const past = async (who: Person) => (await list(who)).matters.filter((m) => m.kind === 'past_contract');
    const beyond = { kind: 'past_contract', key: 'past_contract', state: 'open', on: null, parts: [`past_contract:${printed}`], milestones: [{ taskId: printed, name: 'Guide printed', due: '2027-03-15', otherDue: null, planned: finish, daysAfter: Number(finish.slice(8)) - 15 }] };
    for (const who of ['layla', 'hana'] as const) expect([who, await past(who)]).toEqual([who, [beyond]]);
    for (const who of NOT_THE_MANAGERS) expect([who, await past(who)]).toEqual([who, []]);
    expect(await theirs('layla')).toMatchObject([{ work: [{ taskId: stone }] }]);
  });
});
