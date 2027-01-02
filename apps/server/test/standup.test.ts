/**
 * The stand-up and the sprint review on Wadi Ghaim refill app (docs/delivery-and-agile.md sections
 * 10.1, 10.2, 13.4 and 20; section 1.1, items 12 and 13): Lina Farouk answers on Lina's own Today,
 * Yousef Karim records Tariq Habib's and Sami Odeh's answers as told, Sami's with an item stuck; the
 * summary reads "3 of 4 answers are in. 1 answer is still to come. 1 item is stuck." and no response
 * of it, for any role, holds the name or id of the one who has not answered. The sponsor, the client's
 * representative and observers read no answer. On 11 March Yousef records Sprint 4's review: Reem
 * Khatib accepts two items and returns one with its reason, and a line of feedback becomes a backlog
 * item and another a client request.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { reviewSentenceText, standupSummaryText } from '@almodeer/i18n';
import { DEMO } from '@almodeer/db';
import { code, message } from './helpers';
import { requestOptions } from '../src/decisions/changes';
import type { WadiGhaimIds } from '../scripts/wadi-ghaim';
import { playedWadiGhaim, type Played, type Who } from './wadi-ghaim-setup';

let t: Played;
const api = (who: Who) => t.api(who);
let wg: WadiGhaimIds;

beforeAll(async () => {
  // Wadi Ghaim played through the routes, with its ceremonies: the reviews and retrospectives of Sprints 1 to 3 and the stand-up of 9 March.
  t = await playedWadiGhaim({ ceremonies: true, seededStatus: true });
  wg = t.wg;
  t.day('2027-03-10');
}, 600_000);

afterAll(async () => {
  await t?.close();
});

const P = () => ({ projectId: wg.project });
const DANA_WORDS = ['Dana Yassin', 'Dana'];

describe('the stand-up of 10 March 2027', () => {
  it('shows Lina’s own card, with Lina’s items in Sprint 4', async () => {
    const mine = await api('lina').standup.mine.query(P());
    expect(mine).toMatchObject({ today: '2027-03-10', sprint: { number: 4, daysToGo: 2 }, answer: null });
    expect(mine!.items.map((i) => [i.name, i.done])).toEqual([['The refill list shows expired prescriptions', true]]);
    expect(await api('omar').standup.mine.query(P())).toBeNull();
  });

  it('reads 3 of 4 once Lina answers and Yousef records Tariq’s and Sami’s, Sami’s stuck, naming nobody who has not answered', async () => {
    const mine = (await api('lina').standup.mine.query(P()))!;
    // Nothing said is no answer, by her or for somebody else.
    const empty = { ...P(), sprintId: mine.sprint!.id, todayLine: ' ', stuck: [], version: null };
    const refused = (e: unknown) => message(e) === 'nothingSaid';
    await expect(api('lina').standup.answer.mutate({ ...empty, personId: null })).rejects.toSatisfy(refused);
    await expect(api('yousef').standup.answer.mutate({ ...empty, personId: (await api('yousef').standup.team.query(P())).people.find((p) => p.name === 'Tariq Habib')!.id })).rejects.toSatisfy(refused);
    const first = await api('lina').standup.answer.mutate({ ...empty, personId: null, todayLine: 'Nothing today' });
    expect((await api('yousef').standup.summary.query(P())).summary).toMatchObject({ answered: 1 });
    // Taken back, it isn't counted any more, and she is asked again.
    const back = await api('lina').standup.answer.mutate({ ...empty, personId: null, version: first.version });
    expect(await api('yousef').standup.summary.query(P())).toMatchObject({ answers: [], summary: { answered: 0 } });
    await api('lina').standup.answer.mutate({ ...P(), sprintId: mine.sprint!.id, personId: null, todayLine: 'Checking the expired prescriptions fix on older phones.', stuck: [], version: back.version });
    const team = await api('yousef').standup.team.query(P());
    const person = (name: string) => team.people.find((p) => p.name === name)!;
    const tariq = person('Tariq Habib');
    const sami = person('Sami Odeh');
    const hours = sami.items.find((i) => i.name === 'Show each branch’s opening hours')!;
    await api('yousef').commitments.checkIn.mutate({ ...P(), taskId: hours.id, personId: sami.id, confidence: 'at_risk' });
    await api('yousef').standup.answer.mutate({ ...P(), sprintId: team.sprint!.id, personId: tariq.id, todayLine: 'Finishing the branch choice on the map.', stuck: [], version: null });
    const told = await api('yousef').standup.answer.mutate({ ...P(), sprintId: team.sprint!.id, personId: sami.id, todayLine: null, stuck: [{ taskId: hours.id, line: 'Waiting for the branch hours from Wadi Ghaim.' }], version: null });
    expect(told).toMatchObject({ stuck: 1, teamLead: 'Yousef Karim' });
    for (const who of ['yousef', 'layla', 'hana', 'lina'] as const) {
      const summary = await api(who).standup.summary.query(P());
      expect(standupSummaryText('en', summary.summary)).toBe('3 of 4 answers are in. 1 answer is still to come. 1 item is stuck.');
      const said = JSON.stringify(summary);
      for (const name of DANA_WORDS) expect(said, who).not.toContain(name);
      expect(said).not.toContain(person('Dana Yassin').id);
      expect(summary.answers[0]).toMatchObject({ name: 'Sami Odeh', asTold: 'Yousef Karim', stuck: [{ item: 'Show each branch’s opening hours', line: 'Waiting for the branch hours from Wadi Ghaim.' }] });
      expect(summary.answers.find((a) => a.name === 'Lina Farouk')!.asTold).toBeNull();
    }
    expect(standupSummaryText('ar', (await api('yousef').standup.summary.query(P())).summary)).toBe('وصلت 3 من أصل 4 إجابات. لم تصل بعد: إجابة واحدة. متعثّر: بند واحد.');
  });

  it('is why the commitment on the same work is at risk that day, for whoever reads the stand-up: never what was said, and nothing to the sponsor, the client or a vendor', async () => {
    const hours = 'Show each branch’s opening hours';
    const reasons = async (who: Who) => (await api(who).commitments.list.query(P())).commitments.filter((c) => c.reasons.some((r) => r === 'stuck_today')).map((c) => [c.name, c.reasons]);
    for (const who of ['yousef', 'layla', 'hana', 'lina'] as const) expect([who, await reasons(who)]).toEqual([who, [[hours, ['at_risk', 'stuck_today']]]]);
    expect(await reasons('omar')).toEqual([]);
    for (const who of ['layla', 'omar'] as const) expect(JSON.stringify(await api(who).commitments.list.query(P()))).not.toContain('Waiting for the branch hours');
    for (const who of ['reem', 'salma', 'observer'] as const) await expect(api(who).commitments.list.query(P()), who).rejects.toThrow();
    expect(JSON.stringify(await api('reem').commitments.party.query(P()))).not.toMatch(/stuck/i);
    // Somebody of the client's on the team reads the plan and how sure an owner is, and none of the stand-up.
    const makeReem = async (role: 'team' | 'client_rep') => {
      await t.owner.query('begin');
      await t.owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.layla.id, DEMO.org]);
      await t.owner.query('update project_member set role = $1 where project_id = $2 and user_id = $3', [role, wg.project, DEMO.users.reem.id]);
      await t.owner.query('commit');
    };
    await makeReem('team');
    try {
      expect((await api('reem').commitments.list.query(P())).commitments.find((c) => c.name === hours)!.reasons).toEqual(['at_risk']);
    } finally {
      await makeReem('client_rep');
    }
    // It is today's: the next morning nobody has said so yet.
    t.day('2027-03-11');
    try {
      expect(await reasons('layla')).toEqual([]);
    } finally {
      t.day('2027-03-10');
    }
  });

  it('counts only the people asked: once Lina’s item is Tariq’s, her answer no longer counts, and the summary and Today agree', async () => {
    const bug = (await t.owner.query('select id from plan_task where project_id = $1 and name = $2', [wg.project, 'The refill list shows expired prescriptions'])).rows[0].id as string;
    const reassign = async (from: string, to: string) => {
      await t.owner.query('begin');
      await t.owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.layla.id, DEMO.org]);
      await t.owner.query('update task_assignment set person_id = $1 where task_id = $2 and person_id = $3', [to, bug, from]);
      await t.owner.query('commit');
    };
    // Layla gives Lina's item to Tariq later on the day: Lina, who answered, is no longer asked; Dana still is.
    await reassign(wg.people['Lina Farouk']!, wg.people['Tariq Habib']!);
    try {
      const summary = await api('yousef').standup.summary.query(P());
      expect(standupSummaryText('en', summary.summary)).toBe('2 of 3 answers are in. 1 answer is still to come. 1 item is stuck.');
      expect((await api('yousef').sprintMoments.today.query(P())).cards).toEqual(expect.arrayContaining([{ kind: 'standup_summary', asked: 3, answered: 2, stuck: 1 }]));
    } finally {
      await reassign(wg.people['Tariq Habib']!, wg.people['Lina Farouk']!);
    }
  });

  it('never replaces a person’s own answer with one recorded for them', async () => {
    const team = await api('yousef').standup.team.query(P());
    const lina = team.people.find((p) => p.name === 'Lina Farouk')!;
    await expect(api('yousef').standup.answer.mutate({ ...P(), sprintId: team.sprint!.id, personId: lina.id, todayLine: 'Other words', stuck: [], version: null })).rejects.toSatisfy((e) => message(e) === 'answeredByThem');
  });

  it('keeps what Layla recorded for Sami when Yousef, who had read the answer before it, records one too: he is told, and saves over what it says now', async () => {
    const told = async (who: 'yousef' | 'layla') => (await api(who).standup.summary.query(P())).answers.find((a) => a.name === 'Sami Odeh')!;
    const read = await told('yousef');
    const sprintId = (await api('yousef').standup.team.query(P())).sprint!.id;
    const record = (who: 'yousef' | 'layla', over: { version: number | null }, stuck: { taskId: string; line: string }[], todayLine: string | null) =>
      api(who).standup.answer.mutate({ ...P(), sprintId, personId: read.personId, todayLine, stuck, version: over.version });
    const waiting = { taskId: read.stuck[0]!.taskId, line: 'Wadi Ghaim sends the hours on Thursday.' };

    const kept = await record('layla', read, [waiting], null);
    // His page still held the answer he had read, or none at all.
    for (const over of [read, { version: null }]) await expect(record('yousef', over, [], 'Drawing the opening hours.')).rejects.toSatisfy((e) => code(e) === 'CONFLICT' && message(e) === 'changedElsewhere');
    expect(await told('yousef')).toMatchObject({ version: kept.version, asTold: 'Layla Haddad', todayLine: null, stuck: [{ line: waiting.line }] });
    expect(kept.version).toBe(read.version + 1);

    // Once he has read it, what he saves goes over it.
    await record('yousef', await told('yousef'), [{ taskId: waiting.taskId, line: 'Waiting for the branch hours from Wadi Ghaim.' }], null);
    expect(await told('layla')).toMatchObject({ version: kept.version + 1, asTold: 'Yousef Karim', stuck: [{ line: 'Waiting for the branch hours from Wadi Ghaim.' }] });

    // Two who save over the same answer at the same moment: one is kept, and the other is told.
    const same = await told('yousef');
    const both = await Promise.allSettled([record('yousef', same, [waiting], null), record('layla', same, [], 'Drawing the opening hours.')]);
    expect(both.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(both.flatMap((r) => (r.status === 'rejected' ? [message(r.reason)] : []))).toEqual(['changedElsewhere']);
    await record('yousef', await told('yousef'), [{ taskId: waiting.taskId, line: 'Waiting for the branch hours from Wadi Ghaim.' }], null);
  });

  it('reads All 4 answers once Dana’s is recorded', async () => {
    const team = await api('yousef').standup.team.query(P());
    const dana = team.people.find((p) => p.name === 'Dana Yassin')!;
    await api('yousef').standup.answer.mutate({ ...P(), sprintId: team.sprint!.id, personId: dana.id, todayLine: 'Nothing today', stuck: [], version: null });
    expect(standupSummaryText('en', (await api('yousef').standup.summary.query(P())).summary)).toBe('All 4 answers are in. 1 item is stuck.');
  });

  it('is answered for by the team lead once somebody was removed, as told and under his name, and by them again once they are back', async () => {
    const lina = async () => (await api('yousef').standup.team.query(P())).people.find((p) => p.name === 'Lina Farouk')!;
    const leads = async () => (await api('layla').approach.get.query(P())).candidates!.teamLead.map((p) => p.name);
    const answer = async (who: 'yousef' | 'lina', personId: string | null, todayLine: string) =>
      api(who).standup.answer.mutate({ ...P(), sprintId: (await api('yousef').standup.team.query(P())).sprint!.id, personId, todayLine, stuck: [], version: null });
    t.day('2027-03-11');
    expect([(await lina()).hasAccount, (await leads()).includes('Lina Farouk')]).toEqual([true, true]);
    await api('maha').organisation.removeMember.mutate({ userId: DEMO.users.lina.id });
    try {
      const gone = await lina();
      // Her work is still hers, so she is on the list to be answered for; nothing more is offered to her.
      expect(gone).toMatchObject({ hasAccount: false, items: [{ name: 'The refill list shows expired prescriptions' }] });
      expect((await leads()).includes('Lina Farouk')).toBe(false);
      await answer('yousef', gone.id, 'The fix is checked on older phones.');
      expect((await api('layla').standup.summary.query(P())).answers.find((a) => a.name === 'Lina Farouk')).toMatchObject({ asTold: 'Yousef Karim', todayLine: 'The fix is checked on older phones.' });
    } finally {
      const { id } = await api('layla').invitations.create.mutate({ ...P(), email: DEMO.users.lina.email, orgRole: 'member', projectRole: 'team' });
      await api('lina').invitations.accept.mutate({ id });
    }
    expect((await lina()).hasAccount).toBe(true);
    expect((await api('lina').standup.mine.query(P()))!.items.map((i) => i.name)).toEqual(['The refill list shows expired prescriptions']);
    t.day('2027-03-10');
  });

  it('gives the sponsor, the client’s representative and anyone outside the team no answer, and no team list', async () => {
    for (const who of ['omar', 'reem', 'salma'] as const) {
      await expect(api(who).standup.summary.query(P())).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN' || code(e) === 'NOT_FOUND');
      await expect(api(who).standup.team.query(P())).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN' || code(e) === 'NOT_FOUND');
    }
    const today = await api('omar').sprintMoments.today.query(P());
    expect(today.cards.map((c) => c.kind)).not.toEqual(expect.arrayContaining(['standup', 'standup_summary']));
    expect(JSON.stringify(today)).not.toContain('Waiting for the branch hours');
    const omarSince = await api('omar').since.list.query({ ...P(), space: 'sponsor_home' });
    expect(JSON.stringify(omarSince)).not.toContain('Waiting for the branch hours');
  });

  it('shows Yousef, the team lead, the summary card, and each person with an item their own card until they answer', async () => {
    const yousef = await api('yousef').sprintMoments.today.query(P());
    expect(yousef.cards).toEqual(expect.arrayContaining([{ kind: 'standup_summary', asked: 4, answered: 4, stuck: 1 }]));
    expect((await api('lina').sprintMoments.today.query(P())).cards.map((c) => c.kind)).not.toContain('standup');
  });

  it('has the days of the sprints and the releases come up for the managers and the team, and not where one of their cards says it', async () => {
    const read = async (who: Who) => (await api(who).matters.list.query(P()));
    const days = async (who: Who) => (await read(who)).comingUp.flatMap((r) => (r.kind === 'sprint' ? [[r.moment, r.number, r.on]] : r.kind === 'release' ? [['release', r.number, r.on]] : []));
    expect(await days('lina')).toEqual([['review', 4, '2027-03-11'], ['start', 5, '2027-03-14']]);
    // Yousef leads the team, so planning is a card of his; with one other day in two weeks, the releases stand with it.
    expect(await days('yousef')).toEqual([['review', 4, '2027-03-11'], ['release', 1, '2027-04-08'], ['release', 2, '2027-06-03']]);
    expect((await days('layla')).filter(([kind]) => kind !== 'release')).toEqual([['review', 4, '2027-03-11']]);
    // The sponsor and the client's product owner are given none of them.
    for (const who of ['omar', 'reem'] as const) expect((await read(who)).comingUp, who).toEqual([]);
    // What is left of Sprint 4 is said the day before, beside its day, and its review is a card once it can be recorded.
    const cards = async () => (await read('yousef')).matters.flatMap((m) => (m.kind === 'sprint' && m.card.kind === 'review_and_retrospective' ? [m.card] : []));
    const undone = { amount: 9, unit: 'points' };
    expect([(await read('yousef')).comingUp.find((r) => r.kind === 'sprint' && r.moment === 'review'), await cards()]).toEqual([{ kind: 'sprint', on: '2027-03-11', moment: 'review', number: 4, undone }, []]);
    // Once Sprint 5 has its goal and work in it, nobody is asked to plan it, and its start comes up as a day. Either alone isn't a plan.
    const asksForPlan = async () => (await api('yousef').sprintMoments.today.query(P())).cards.some((c) => c.kind === 'plan_sprint');
    const sprint5 = wg.sprints[5]!;
    const at = async () => (await api('yousef').sprints.planning.query(P())).sprint!;
    const goal = (await at()).goal;
    await api('yousef').sprints.setGoal.mutate({ ...P(), sprintId: sprint5, version: (await at()).version, goal: 'A patient chooses where to collect a refill.' });
    expect(await asksForPlan()).toBe(true);
    const item = (await api('yousef').backlog.page.query(P())).groups.notInSprint[0]!;
    const put = await api('yousef').backlog.plan.mutate({ projectId: wg.project, taskId: item.id, version: item.version, sprintId: sprint5 });
    expect(await asksForPlan()).toBe(false);
    expect(await days('yousef')).toContainEqual(['start', 5, '2027-03-14']);
    await api('yousef').backlog.plan.mutate({ projectId: wg.project, taskId: item.id, version: put.version, sprintId: null });
    await api('yousef').sprints.setGoal.mutate({ ...P(), sprintId: sprint5, version: (await at()).version, goal });
    expect(await asksForPlan()).toBe(true);
    t.day('2027-03-11');
    expect([await cards(), (await days('yousef')).filter(([kind]) => kind === 'review')]).toEqual([[{ kind: 'review_and_retrospective', number: 4, on: '2027-03-11', undone }], []]);
    // Before the reminder there is no card, and the managers have the day.
    t.day('2027-03-09');
    expect(await days('layla')).toEqual(expect.arrayContaining([['review', 4, '2027-03-11'], ['start', 5, '2027-03-14']]));
    t.day('2027-03-10');
  });

  it('makes the stuck item an issue: a draft when the team lead makes it, confirmed when a manager does', async () => {
    const stuckOf = async (who: Who, name: string) => {
      const answer = (await api(who).standup.summary.query(P())).answers.find((a) => a.name === name)!;
      return { answer, stuck: answer.stuck[0]! };
    };
    const make = (who: Who, at: Awaited<ReturnType<typeof stuckOf>>, title: string) => api(who).standup.stuckToIssue.mutate({ ...P(), answerId: at.answer.id, taskId: at.stuck.taskId, title });
    const issues = async () => (await t.owner.query("select title, state from register_entry where project_id = $1 and kind = 'issue' and origin in ('team', 'manager') order by created_at, id", [wg.project])).rows;
    const before = (await issues()).length;
    const sami = await stuckOf('yousef', 'Sami Odeh');
    const draft = await make('yousef', sami, 'Show each branch’s opening hours is held up');
    expect(draft.confirmed).toBe(false);
    const state = (await t.owner.query('select state, title, owner_person_id from register_entry where id = $1', [draft.entryId])).rows[0];
    expect(state).toEqual({ state: 'draft', title: 'Show each branch’s opening hours is held up', owner_person_id: wg.people['Yousef Karim']! });
    await expect(make('lina', sami, 'Mine')).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    // It is an issue already, whoever presses next: Layla opens it, Yousef knows of the draft the managers confirm, and Lina is told nothing.
    for (const who of ['layla', 'yousef'] as const) await expect(make(who, sami, 'Branch hours are held up')).rejects.toSatisfy((e) => message(e) === 'alreadyBecame');
    expect((await stuckOf('layla', 'Sami Odeh')).stuck).toMatchObject({ entry: { id: draft.entryId, title: 'Show each branch’s opening hours is held up' } });
    expect((await stuckOf('yousef', 'Sami Odeh')).stuck).toMatchObject({ entry: { id: null, title: null } });
    expect((await stuckOf('lina', 'Sami Odeh')).stuck).toMatchObject({ entry: null });

    // Said not to be stuck, and stuck again: the issue stays, and is still the one it became.
    const say = async (stuck: { taskId: string; line: string }[]) => {
      const answer = (await api('yousef').standup.summary.query(P())).answers.find((a) => a.id === sami.answer.id)!;
      await api('yousef').standup.answer.mutate({ ...P(), sprintId: wg.sprints[4]!, personId: answer.personId, todayLine: null, stuck, version: answer.version });
    };
    await say([]);
    await say([{ taskId: sami.stuck.taskId, line: 'The hours came with one branch missing.' }]);
    expect((await stuckOf('layla', 'Sami Odeh')).stuck).toMatchObject({ line: 'The hours came with one branch missing.', entry: { id: draft.entryId } });
    await expect(make('layla', sami, 'Branch hours are held up')).rejects.toSatisfy((e) => message(e) === 'alreadyBecame');

    // Two managers press it at the same moment for Tariq: one issue is made, and the other is told.
    const tariq = (await api('yousef').standup.team.query(P())).people.find((p) => p.name === 'Tariq Habib')!;
    const told = (await api('yousef').standup.summary.query(P())).answers.find((a) => a.personId === tariq.id)!;
    await api('yousef').standup.answer.mutate({ ...P(), sprintId: wg.sprints[4]!, personId: tariq.id, todayLine: told.todayLine, stuck: [{ taskId: tariq.items.find((i) => !i.done)!.id, line: 'The map service is down.' }], version: told.version });
    const map = await stuckOf('layla', 'Tariq Habib');
    const both = await Promise.allSettled([make('layla', map, 'The map is held up'), make('hana', map, 'The map is held up')]);
    expect(both.flatMap((r) => (r.status === 'fulfilled' ? [r.value.confirmed] : []))).toEqual([true]);
    expect(both.flatMap((r) => (r.status === 'rejected' ? [message(r.reason)] : []))).toEqual(['alreadyBecame']);
    expect((await issues()).slice(before)).toEqual([{ title: 'Show each branch’s opening hours is held up', state: 'draft' }, { title: 'The map is held up', state: 'confirmed' }]);
  });

  it('makes one issue of an item that two of its owners call stuck on one day, and tells whoever presses beside the other', async () => {
    const team = (await api('yousef').standup.team.query(P())).people;
    const [sami, lina] = ['Sami Odeh', 'Lina Farouk'].map((name) => team.find((p) => p.name === name)!);
    const [hours, approve] = ['Show each branch’s opening hours', 'Pharmacist approves or queries a refill'].map((name) => sami!.items.find((i) => i.name === name)!);
    const given = async (who: Who, id: string) => (await api(who).standup.summary.query(P())).answers.find((a) => a.personId === id)!;
    const issues = async () => Number((await t.owner.query("select count(*) as n from register_entry where project_id = $1 and kind = 'issue'", [wg.project])).rows[0].n);
    await t.owner.query('insert into task_assignment (id, org_id, project_id, task_id, person_id) select gen_random_uuid(), org_id, project_id, id, $2 from plan_task where id = any($1::uuid[])', [[hours!.id, approve!.id], lina!.id]);
    try {
      for (const [who, id, line] of [['yousef', sami!.id, 'Waiting for the pharmacist.'], ['lina', lina!.id, 'It waits for me too.']] as const) {
        await api(who).standup.answer.mutate({ ...P(), sprintId: wg.sprints[4]!, personId: id, todayLine: null, stuck: [hours!, approve!].map((i) => ({ taskId: i.id, line })), version: (await given('layla', id)).version });
      }
      // Sami's word that the hours are stuck became an issue, so Lina's shows the same one.
      const [samis, linas] = [await given('layla', sami!.id), await given('layla', lina!.id)];
      const entry = (a: typeof samis, item: string) => a.stuck.find((s) => s.taskId === item)!.entry;
      expect(entry(samis, hours!.id)).toMatchObject({ title: 'Show each branch’s opening hours is held up' });
      expect(entry(linas, hours!.id)).toEqual(entry(samis, hours!.id));
      expect(entry(linas, approve!.id)).toBeNull();
      const make = (who: Who, answerId: string, taskId: string) => api(who).standup.stuckToIssue.mutate({ ...P(), answerId, taskId, title: 'It is held up' });
      const before = await issues();
      await expect(make('layla', linas.id, hours!.id)).rejects.toSatisfy((e) => message(e) === 'alreadyBecame');
      // Two managers press at the same moment, one beside each of the two.
      const both = await Promise.allSettled([make('layla', samis.id, approve!.id), make('hana', linas.id, approve!.id)]);
      expect(both.map((r) => (r.status === 'fulfilled' ? 'made' : message(r.reason))).sort()).toEqual(['alreadyBecame', 'made']);
      expect(await issues()).toBe(before + 1);
      const made = both.flatMap((r) => (r.status === 'fulfilled' ? [r.value.entryId] : []))[0];
      for (const id of [sami!.id, lina!.id]) expect(entry(await given('layla', id), approve!.id)).toMatchObject({ id: made });
    } finally {
      await t.owner.query('delete from task_assignment where task_id = any($1::uuid[]) and person_id = $2', [[hours!.id, approve!.id], lina!.id]);
    }
  });
});

describe('Sprint 4’s review, on 11 March 2027', () => {
  it('is not offered before the sprint’s last day', async () => {
    t.day('2027-03-10');
    const review = await api('yousef').sprintReview.get.query({ ...P(), number: 4 });
    expect(review.sprint.offered).toBe(false);
    await expect(api('yousef').sprintReview.save.mutate({ ...P(), sprintId: review.sprint.id, heldOn: '2027-03-10', people: [], nextLine: null, version: null })).rejects.toSatisfy((e) => message(e) === 'notYet');
  });

  it('records who took part, Reem’s answers and the feedback, and reads its sentence', async () => {
    t.day('2027-03-11');
    const page = await api('yousef').sprintReview.get.query({ ...P(), number: 4 });
    // What is counted and wasn't done stands there too: 21 points in the sprint, 12 of them done, and 9 in what is left.
    const tenths = (items: readonly { estimateTenths: number | null }[]) => items.reduce((sum, i) => sum + (i.estimateTenths ?? 0), 0);
    expect(tenths(page.done) + tenths(page.left)).toBe(page.figures.scope * 10);
    expect(page.left.map((i) => [i.here, i.to])).toEqual(page.left.map(() => [true, null]));
    const before = await api('yousef').sprintReview.get.query({ ...P(), number: 3 });
    expect(before.left).toEqual([expect.objectContaining({ name: 'Choose a branch for pick-up', estimateTenths: 30, here: false, to: { number: 4, name: null } })]);
    const person = (name: string) => page.people.find((p) => p.name === name)!.id;
    // Held on is a day from the sprint's last day (its default) to today.
    for (const heldOn of ['2027-02-28', '2027-03-10', '2027-03-12']) {
      await expect(api('yousef').sprintReview.save.mutate({ ...P(), sprintId: page.sprint.id, heldOn, people: [], nextLine: null, version: null })).rejects.toSatisfy((e) => message(e) === 'heldOnOutside');
    }
    const saved = await api('yousef').sprintReview.save.mutate({ ...P(), sprintId: page.sprint.id, heldOn: '2027-03-11', people: ['Layla Haddad', 'Yousef Karim', 'Reem Khatib'].map(person), nextLine: 'Payment by card comes next.', version: null });
    // A team member does not keep the record: refused as not allowed, never as changed elsewhere.
    await expect(api('lina').sprintReview.save.mutate({ ...P(), sprintId: page.sprint.id, heldOn: '2027-03-11', people: [], nextLine: null, version: saved.version })).rejects.toSatisfy(
      (e) => code(e) === 'FORBIDDEN' && message(e) === 'notAllowed',
    );
    const item = (name: string) => page.done.find((d) => d.name === name)!.id;
    expect(page.done.map((d) => d.name)).toEqual(['Reorder a refill from the prescription history', 'See when a refill is ready', 'Pay on pick-up or online', 'The refill list shows expired prescriptions']);
    await api('reem').sprintReview.answer.mutate({ ...P(), taskId: item('See when a refill is ready'), outcome: 'accepted', reason: null });
    await api('reem').sprintReview.answer.mutate({ ...P(), taskId: item('The refill list shows expired prescriptions'), outcome: 'accepted', reason: null });
    await api('reem').sprintReview.answer.mutate({ ...P(), taskId: item('Pay on pick-up or online'), outcome: 'returned', reason: 'The card payment step is missing.' });
    await expect(api('lina').sprintReview.answer.mutate({ ...P(), taskId: item('Reorder a refill from the prescription history'), outcome: 'accepted', reason: null })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    const after = await api('layla').sprintReview.get.query({ ...P(), number: 4 });
    expect(after.review).toMatchObject({ heldOn: '2027-03-11', nextLine: 'Payment by card comes next.', recordedBy: 'Yousef Karim', version: saved.version });
    expect(after.done.find((d) => d.name === 'Pay on pick-up or online')).toMatchObject({ open: false, answer: { outcome: 'returned', reason: 'The card payment step is missing.' } });
    expect(reviewSentenceText('en', { ...after.figures, unit: after.unit })).toBe('Sprint 4: 10 of 21 points done; 2 items accepted, 1 item returned.');
    // Feedback: one line becomes a story at the foot of the backlog, another a request from Wadi Ghaim Pharmacies.
    const a = await api('yousef').sprintReview.addFeedback.mutate({ ...P(), reviewId: saved.id, line: 'Show the pharmacist’s name beside each answer.', fromPersonId: person('Reem Khatib') });
    const b = await api('yousef').sprintReview.addFeedback.mutate({ ...P(), reviewId: saved.id, line: 'Let patients pay at the counter with a code.', fromPersonId: null });
    const story = await api('yousef').sprintReview.feedbackToBacklog.mutate({ ...P(), feedbackId: a.id });
    expect((await t.owner.query('select kind, name, sprint_id from plan_task where id = $1', [story.taskId])).rows[0]).toEqual({ kind: 'story', name: 'Show the pharmacist’s name beside each answer.', sprint_id: null });
    await expect(api('yousef').sprintReview.feedbackToRequest.mutate({ ...P(), feedbackId: b.id, partyId: wg.partyClient, language: 'en' })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    const request = await api('layla').sprintReview.feedbackToRequest.mutate({ ...P(), feedbackId: b.id, partyId: wg.partyClient, language: 'en' });
    expect((await t.owner.query('select origin, request, received_on::text from change_request where id = $1', [request.changeId])).rows[0]).toEqual({ origin: 'client', request: 'Let patients pay at the counter with a code.', received_on: '2027-03-11' });
    const feedback = (await api('omar').sprintReview.get.query({ ...P(), number: 4 })).feedback.map((f) => f.became);
    expect(feedback).toEqual(['item', 'request']);
  });

  it('makes of what the client said a request like any other: dated by the contract’s own time to answer, from the one who said it, and answered by the project manager', async () => {
    // The contract gives five working days to answer a request.
    await api('layla').dates.save.mutate({
      ...P(),
      rule: {
        mode: 'on_event', label: 'Answer a request', owedBy: 'supplier', source: 'manager', factId: null, anchor: null, offset: { n: 5, unit: 'working_days', direction: 'after' },
        every: null, firstOn: null, untilOn: null, event: 'request', onSilence: 'nothing', silenceFactId: null, remindDays: 2,
      },
    });
    t.day('2027-03-14');
    const page = await api('layla').sprintReview.get.query({ ...P(), number: 4 });
    const reem = page.people.find((p) => p.name === 'Reem Khatib')!.id;
    const line = await api('yousef').sprintReview.addFeedback.mutate({ ...P(), reviewId: page.review!.id, line: 'Tell the patient when a branch closes early.', fromPersonId: reem });
    const { changeId } = await api('hana').sprintReview.feedbackToRequest.mutate({ ...P(), feedbackId: line.id, partyId: wg.partyClient, language: 'ar' });
    const request = await api('layla').changes.get.query({ ...P(), id: changeId });
    // Received the day the review was held, though it was made a request three days later.
    expect(request.request).toMatchObject({ request: 'Tell the patient when a branch closes early.', origin: 'client', status: 'assessing', receivedOn: '2027-03-11', assessBy: '2027-03-18', from: { name: 'Reem Khatib' } });
    expect(request.canDecide).toBe(true);
    const decision = request.decisions.find((d) => d.id === request.currentDecisionId)!;
    expect(decision).toMatchObject({ decideBy: '2027-03-18', raisedOn: '2027-03-14' });
    expect(decision.options.map((o) => o.id)).toEqual(['in_scope', 'change', 'ask_client']);
    expect(decision.options.map((o) => o.label)).toEqual(requestOptions('ar').map((o) => o.label));
    await api('layla').decisions.decide.mutate({ id: decision.id, version: decision.version, optionId: 'in_scope', reason: 'Clause 2.1 covers what the patient is told.', agreedWith: [], lookBackOn: null, language: 'en' });
    expect((await api('layla').changes.get.query({ ...P(), id: changeId })).request.status).toBe('in_scope');
  });

  it('makes one request of a line, however often it is pressed, and none of what a vendor said, who asks through no change log', async () => {
    const vendor = (await t.owner.query("insert into party (id, org_id, project_id, name, kind) values (gen_random_uuid(), $1, $2, 'Falaj Labels', 'vendor') returning id", [DEMO.org, wg.project])).rows[0].id as string;
    const page = await api('layla').sprintReview.get.query({ ...P(), number: 4 });
    expect(page.parties.map((p) => p.id)).toEqual([wg.partyClient]);
    const line = await api('yousef').sprintReview.addFeedback.mutate({ ...P(), reviewId: page.review!.id, line: 'The test service is slow on Sundays.', fromPersonId: null });
    const press = (partyId: string) => api('layla').sprintReview.feedbackToRequest.mutate({ ...P(), feedbackId: line.id, partyId, language: 'en' });
    const requests = async () => (await t.owner.query("select count(*)::int as n from change_request where project_id = $1 and request like 'The test service%'", [wg.project])).rows[0].n;
    await expect(press(vendor)).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    expect(await requests()).toBe(0);
    const both = await Promise.allSettled([press(wg.partyClient), press(wg.partyClient)]);
    expect(both.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    await expect(press(wg.partyClient)).rejects.toSatisfy((e) => message(e) === 'alreadyBecame');
    expect(await requests()).toBe(1);
    // What the vendor said is still work for the team to take on.
    const theirs = await api('yousef').sprintReview.addFeedback.mutate({ ...P(), reviewId: page.review!.id, line: 'The labels need a second printer.', fromPersonId: null });
    expect((await api('yousef').sprintReview.feedbackToBacklog.mutate({ ...P(), feedbackId: theirs.id })).taskId).toBeTruthy();
    t.day('2027-03-11');
  });

  it('is read by the sponsor, and refused to the client’s representatives, who read what reaches them in an approved report', async () => {
    expect((await api('omar').sprintReview.get.query({ ...P(), number: 4 })).can).toEqual({ record: false, answer: false, recordAnswer: false, toBacklog: false, toRequest: false });
    for (const who of ['reem', 'salma'] as const) await expect(api(who).sprintReview.get.query({ ...P(), number: 4 })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN' || code(e) === 'NOT_FOUND');
  });

  it('records the client’s product owner’s answer said in the review, never as Reem’s own tap', async () => {
    const page = await api('layla').sprintReview.get.query({ ...P(), number: 4 });
    const reorder = page.done.find((d) => d.name === 'Reorder a refill from the prescription history')!;
    await api('layla').sprintReview.recordAnswer.mutate({ ...P(), taskId: reorder.id, outcome: 'accepted', reason: null, evidence: 'said_in_review', note: 'Said in the room.', reviewId: page.review!.id });
    const after = await api('layla').sprintReview.get.query({ ...P(), number: 4 });
    expect(after.done.find((d) => d.id === reorder.id)!.answer).toMatchObject({ outcome: 'accepted', evidence: 'said_in_review', recordedBy: 'Layla Haddad' });
    await expect(api('yousef').sprintReview.recordAnswer.mutate({ ...P(), taskId: reorder.id, outcome: 'returned', reason: 'No', evidence: 'email', note: null, reviewId: null })).rejects.toThrow();
  });
});
