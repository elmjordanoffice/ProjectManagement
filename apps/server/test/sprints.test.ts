/**
 * Run → Sprint's and the releases' routes (docs/delivery-and-agile.md sections 7 and 8; decisions E50,
 * E52 and E56), on Wadi Ghaim refill app as its fixture plays it: the Sprint view for each reader;
 * planning Sprint 5 against the last three sprints; closing Sprint 4 on Thursday 11 March 2027 with the
 * close sheet prepared, its burndown kept and the fourth bar of done per sprint; refusals before the
 * last day and to those who do not run the sprints; cancelling, the project manager's alone; laying out
 * sprints; and a release delivered through step 3a's acceptance, which Reem Khatib accepts in the app.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { withNewDays } from '@almodeer/domain';
import { burndownTitle } from '@almodeer/i18n';
import { code } from './helpers';
import { playedWadiGhaim, type Played } from './wadi-ghaim-setup';

let t: Played;
const refused = (e: unknown) => ['FORBIDDEN', 'NOT_FOUND'].includes(code(e) ?? '');
const named = (message: string) => (e: unknown) => e instanceof Error && e.message === message;

beforeAll(async () => {
  t = await playedWadiGhaim();
}, 180_000);

afterAll(async () => {
  await t?.close();
});

const current = (who: Parameters<Played['api']>[0] = 'yousef') => t.api(who).sprints.current.query({ projectId: t.wg.project });
/** A piece of work as the client's product owner, who holds it, reads it on their own page. */
const theirs = async (taskId: string) => (await t.api('reem').commitments.party.query({ projectId: t.wg.project })).commitments.find((p) => p.taskId === taskId);
/** The name of an item planned into Sprint 4 and taken out again before its close. */
let passingThrough = '';

describe('the Sprint view', () => {
  it('reads the same sentence for the team, the managers and the sponsor, and offers the sponsor nothing to change', async () => {
    for (const who of ['layla', 'hana', 'yousef', 'lina', 'omar'] as const) {
      const s = await current(who);
      expect(burndownTitle('en', s.burndown!, s.sprint!.endsOn)).toBe('9 points left with 2 working days to go.');
    }
    expect((await current('omar')).can).toEqual({ plan: false, start: false, close: false, cancel: false, moveAny: false, columns: false, phases: false });
    expect((await current('yousef')).can).toMatchObject({ plan: true, start: true, close: true, cancel: false, moveAny: true, columns: true, phases: false });
    expect((await current('layla')).can).toMatchObject({ cancel: true, phases: true });
    expect((await current('yousef')).closeOffered).toBe(false);
    // Planning Sprint 5 is offered from the day before Sprint 4 ends.
    expect((await current('yousef')).planningOffered).toBe(true);
  });

  it('is refused to the client and vendor representatives, an observer and the organisation’s leaders without a role', async () => {
    for (const who of ['reem', 'observer', 'maha', 'salma', 'rami'] as const) await expect(current(who)).rejects.toSatisfy(refused);
  });

  it('shows a past sprint by its number as it stood at its close', async () => {
    const s3 = await t.api('lina').sprints.one.query({ projectId: t.wg.project, number: 3 });
    expect(burndownTitle('en', s3.burndown!, s3.sprint.endsOn)).toBe('Sprint 3 closed with 17 of 20 points done.');
    expect(s3.done.map((i) => i.name)).toHaveLength(5);
    expect(s3.movedOn.map((i) => i.name)).toEqual(['Choose a branch for pick-up']);
    await expect(t.api('lina').sprints.one.query({ projectId: t.wg.project, number: 99 })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
  });
});

describe('planning Sprint 5 (section 7.2)', () => {
  it('guides with the last three sprints and never limits: more than the best of them is said, and starting waits for Sprint 4 to close', async () => {
    const empty = await t.api('yousef').sprints.planning.query({ projectId: t.wg.project });
    expect(empty.sprint).toMatchObject({ number: 5, startsOn: '2027-03-14', endsOn: '2027-03-25', goal: null });
    expect(empty.guide).toMatchObject({ unit: 'points', chosen: 0, average: 16, best: 18, moreThanBest: false });
    expect(empty.startOffered).toBe(false);
    expect(empty.backlog.map((i) => i.name).slice(0, 2)).toEqual(['Pay with a saved card', 'Order a refill for a family member']);
    // What Sprint 4 has not finished may come over when it closes: each item with its points, and chosen by nobody yet.
    expect(empty.stillOpen.reduce((sum, i) => sum + (i.estimate ?? 0), 0)).toBe(9);
    expect(empty.stillOpen.every((i) => i.status !== 'done' && i.sprint?.number === 4)).toBe(true);
    expect(empty.chosen).toEqual([]);
    for (const key of ['b1', 'b2', 'b3']) {
      const v = (await t.api('layla').backlog.item.query({ projectId: t.wg.project, taskId: t.wg.items[key]! })).item.version;
      await t.api('yousef').backlog.plan.mutate({ projectId: t.wg.project, taskId: t.wg.items[key]!, version: v, sprintId: empty.sprint!.id });
    }
    expect((await t.api('yousef').sprints.planning.query({ projectId: t.wg.project })).guide).toMatchObject({ chosen: 18, moreThanBest: false });
    const b4 = (await t.api('layla').backlog.item.query({ projectId: t.wg.project, taskId: t.wg.items.b4! })).item;
    await t.api('yousef').backlog.plan.mutate({ projectId: t.wg.project, taskId: b4.id, version: b4.version, sprintId: empty.sprint!.id });
    const more = await t.api('yousef').sprints.planning.query({ projectId: t.wg.project });
    expect(more.guide).toMatchObject({ chosen: 21, moreThanBest: true });
    await expect(t.api('yousef').sprints.start.mutate({ projectId: t.wg.project, sprintId: more.sprint!.id, version: more.sprint!.version })).rejects.toSatisfy(named('anotherActive'));
  });

  it('sets the goal for the managers and the team lead, and no one else', async () => {
    const plan = await t.api('yousef').sprints.planning.query({ projectId: t.wg.project });
    await expect(
      t.api('lina').sprints.setGoal.mutate({ projectId: t.wg.project, sprintId: plan.sprint!.id, version: plan.sprint!.version, goal: 'From Lina.' }),
    ).rejects.toSatisfy(refused);
    await t.api('yousef').sprints.setGoal.mutate({ projectId: t.wg.project, sprintId: plan.sprint!.id, version: plan.sprint!.version, goal: 'Pay and collect without waiting at the counter.' });
    expect((await t.api('omar').sprints.planning.query({ projectId: t.wg.project })).sprint!.goal).toBe('Pay and collect without waiting at the counter.');
  });
});

describe('the days of a sprint that is still to start', () => {
  type Who = Parameters<Played['api']>[0];
  const planning = (as: Who = 'hana') => t.api(as).sprints.planning.query({ projectId: t.wg.project });
  const days = (sprints: { sprintId: string; version: number; startsOn: string; endsOn: string }[], as: Who = 'hana') => t.api(as).sprints.setDays.mutate({ projectId: t.wg.project, sprints });

  it('change with those after it that have to make room, and go back together, by the managers alone where they sit in a phase', async () => {
    const was = await planning();
    const five = was.sprint!;
    expect(was.days!.before).toMatchObject({ number: 4, endsOn: '2027-03-11' });
    expect(was.days!.later.map((s) => s.startsOn)).toEqual(['2027-03-28', '2027-04-11', '2027-04-25', '2027-05-09', '2027-05-23']);
    // Two weeks become three: what comes after it starts a week later, each for as long as before.
    const { weeks, later } = withNewDays({ startsOn: five.startsOn, endsOn: '2027-04-01' }, was.days!.later);
    expect(weeks).toBe(1);
    expect(later[0]).toMatchObject({ startsOn: '2027-04-04', endsOn: '2027-04-15' });
    const all = [{ sprintId: five.id, version: five.version, startsOn: five.startsOn, endsOn: '2027-04-01' }, ...later.map((s) => ({ sprintId: s.id, version: s.version, startsOn: s.startsOn, endsOn: s.endsOn }))];
    for (const who of ['lina', 'yousef'] as const) {
      await expect(days(all, who)).rejects.toSatisfy(refused);
      expect((await planning(who)).days).toBeNull();
    }
    // Without them it would share their days, and that is refused.
    await expect(days(all.slice(0, 1))).rejects.toSatisfy(named('sprintsOverlap'));
    const { versions } = await days(all);
    const now = await planning();
    expect([now.sprint!.startsOn, now.sprint!.endsOn]).toEqual(['2027-03-14', '2027-04-01']);
    expect(now.days!.later.map((s) => s.startsOn)).toEqual(later.map((s) => s.startsOn));
    // What was read before no longer holds.
    await expect(days(all)).rejects.toSatisfy(named('changedElsewhere'));
    const version = new Map(versions.map((v) => [v.sprintId, v.version]));
    await days([five, ...was.days!.later].map((s) => ({ sprintId: s.id, version: version.get(s.id)!, startsOn: s.startsOn, endsOn: s.endsOn })));
    const back = await planning();
    expect([back.sprint!.startsOn, back.sprint!.endsOn]).toEqual([five.startsOn, five.endsOn]);
    expect(back.days!.later.map((s) => [s.startsOn, s.endsOn])).toEqual(was.days!.later.map((s) => [s.startsOn, s.endsOn]));
  });

  it('never share a day with the sprint before, and never change once it has started', async () => {
    const { sprint, active } = await planning();
    await expect(days([{ sprintId: sprint!.id, version: sprint!.version, startsOn: '2027-03-11', endsOn: '2027-03-25' }])).rejects.toSatisfy(named('sprintsOverlap'));
    await expect(days([{ sprintId: active!.id, version: active!.version, startsOn: active!.startsOn, endsOn: '2027-03-12' }])).rejects.toSatisfy(named('sprintDatesFixed'));
  });
});

describe('closing Sprint 4 (journey F11, section 7.3)', () => {
  it('is refused before the sprint’s last day, and to those who do not run the sprints', async () => {
    const sheet = await t.api('yousef').sprints.closeSheet.query({ projectId: t.wg.project });
    expect(sheet.sheet.canClose).toBe(false);
    const choices = Object.fromEntries(sheet.unfinished.map((u) => [u.item.id, u.choice]));
    await expect(t.api('yousef').sprints.close.mutate({ projectId: t.wg.project, sprintId: sheet.sprint.id, version: sheet.sprint.version, next: sheet.next?.id ?? null, choices })).rejects.toSatisfy(named('notEnded'));
    t.day('2027-03-11');
    try {
      await expect(t.api('lina').sprints.close.mutate({ projectId: t.wg.project, sprintId: sheet.sprint.id, version: sheet.sprint.version, next: sheet.next?.id ?? null, choices })).rejects.toSatisfy(refused);
      await expect(t.api('omar').sprints.close.mutate({ projectId: t.wg.project, sprintId: sheet.sprint.id, version: sheet.sprint.version, next: sheet.next?.id ?? null, choices })).rejects.toSatisfy(refused);
      await expect(t.api('yousef').sprints.close.mutate({ projectId: t.wg.project, sprintId: sheet.sprint.id, version: sheet.sprint.version, next: sheet.next?.id ?? null, choices: {} })).rejects.toSatisfy(named('choicesDontMatch'));
    } finally {
      t.day('2027-03-10');
    }
  });

  it('lists a done item the product owner returned and the team finished again among those waiting for an answer', async () => {
    const pay = (await current('yousef')).items.find((i) => i.name === 'Pay on pick-up or online')!.id;
    await t.api('reem').backlog.accept.mutate({ projectId: t.wg.project, taskId: pay, outcome: 'returned', reason: 'The receipt does not show the pharmacy.' });
    const board = await t.api('yousef').sprints.board.query({ projectId: t.wg.project });
    const done = board.columns.find((c) => c.category === 'done')!;
    const item = board.columns.flatMap((c) => c.items).find((i) => i.id === pay)!;
    expect(item.status).toBe('in_progress');
    await t.api('yousef').sprints.moveItem.mutate({ projectId: t.wg.project, taskId: pay, version: item.version, columnId: done.id });
    const sheet = await t.api('yousef').sprints.closeSheet.query({ projectId: t.wg.project });
    expect(sheet.waiting.map((i) => i.name)).toContain('Pay on pick-up or online');
    expect(sheet.waiting).toEqual((await current('yousef')).waiting.map((w) => expect.objectContaining({ id: w.id })));
    // An item planned into the running sprint and taken out again before its close is not one it moved on.
    const page = await t.api('layla').backlog.page.query({ projectId: t.wg.project });
    const extra = page.groups.notInSprint.find((i) => i.name === 'Pay with a saved card') ?? page.groups.notInSprint[0]!;
    const sprint = (await current('yousef')).sprint!;
    let v = (await t.api('layla').backlog.item.query({ projectId: t.wg.project, taskId: extra.id })).item.version;
    await t.api('yousef').backlog.plan.mutate({ projectId: t.wg.project, taskId: extra.id, version: v, sprintId: sprint.id });
    v = (await t.api('layla').backlog.item.query({ projectId: t.wg.project, taskId: extra.id })).item.version;
    await t.api('yousef').backlog.plan.mutate({ projectId: t.wg.project, taskId: extra.id, version: v, sprintId: extra.sprint?.id ?? null });
    passingThrough = extra.name;
  });

  it('has the plan’s dates saved while Sprint 4 runs, for what moves to be measured against', async () => {
    await t.api('hana').plan.saveBaseline.mutate({ projectId: t.wg.project });
    const { tasks, people } = (await t.api('layla').plan.get.query({ projectId: t.wg.project }))!;
    const item = tasks.find((x) => x.name === 'Choose a branch for pick-up')!;
    expect(item).toMatchObject({ due: '2027-03-11', baseline: { finish: '2027-03-11' } });
    // Reem Khatib of the client takes it on with its owner, and reads the day first agreed for it.
    const reem = { personId: people.find((p) => p.name === 'Reem Khatib')!.id, allocation: 100 };
    await t.api('layla').plan.assignMany.mutate({ projectId: t.wg.project, tasks: [{ taskId: item.id, assignees: [...item.assignees, reem], expected: item.assignees }] });
    expect(await theirs(item.id)).toMatchObject({ due: '2027-03-11', agreed: true });
  });

  it('prepares each unfinished item for Sprint 5, lists the done items waiting for an answer, and closes with one change on 11 March', async () => {
    t.day('2027-03-11');
    const sheet = await t.api('yousef').sprints.closeSheet.query({ projectId: t.wg.project });
    expect(sheet.sheet).toMatchObject({ canClose: true, nextSprintId: t.wg.sprints[5] });
    // 19 points were planned and 2 came in after the start; what passed through it the day before is in none of the count.
    const count = { unit: 'points', done: 12, total: 21, added: 2, planned: 19 };
    expect([sheet.count, (await current('yousef')).count]).toEqual([count, count]);
    expect(sheet.next).toMatchObject({ number: 5 });
    expect(sheet.unfinished.map((u) => [u.item.name, u.choice])).toEqual([
      ['Choose a branch for pick-up', 'next'],
      ['Pharmacist approves or queries a refill', 'next'],
      ['Show each branch’s opening hours', 'next'],
    ]);
    expect(sheet.waiting).toHaveLength(4);
    // Yousef sends one item back to the backlog instead.
    const choices = Object.fromEntries(sheet.unfinished.map((u) => [u.item.id, u.item.name === 'Show each branch’s opening hours' ? 'backlog' : u.choice]));
    expect(burndownTitle('en', sheet.burndown, sheet.sprint.endsOn)).toBe('9 points left on the sprint’s last day.');
    await t.api('yousef').sprints.close.mutate({ projectId: t.wg.project, sprintId: sheet.sprint.id, version: sheet.sprint.version, next: sheet.next?.id ?? null, choices });

    const after = await current('yousef');
    expect(after.sprint).toBeNull();
    const closed = await t.api('yousef').sprints.one.query({ projectId: t.wg.project, number: 4 });
    expect(burndownTitle('en', closed.burndown!, closed.sprint.endsOn)).toBe('Sprint 4 closed with 12 of 21 points done.');
    expect(closed.burndown!.left.at(-1)).toEqual({ day: '2027-03-11', left: 9 });
    // One count on every page: the closing panel's, the sprint's own, the list of past sprints' and its review's.
    const review = await t.api('yousef').sprintReview.get.query({ projectId: t.wg.project, number: 4 });
    expect([closed.count, after.past[0]!.count]).toEqual([count, count]);
    expect([review.unit, review.figures]).toEqual(['points', expect.objectContaining({ done: 12, scope: 21, added: 2 })]);
    expect(after.past.map((s) => [s.number, s.count!.done, s.count!.total, s.count!.added])).toEqual([[4, 12, 21, 2], [3, 17, 20, 0], [2, 18, 18, 0], [1, 13, 16, 0]]);
    const page = await t.api('layla').backlog.page.query({ projectId: t.wg.project });
    expect(page.velocity).toMatchObject({ closed: 4, lastThree: [18, 17, 12] });
    expect(page.velocity.sprints.at(-1)).toMatchObject({ number: 4, planned: 19, done: 12 });
    const next = page.groups.current?.items ?? page.groups.next!.items;
    expect(next.filter((i) => i.carriedFrom === 4).map((i) => i.name)).toEqual(['Choose a branch for pick-up', 'Pharmacist approves or queries a refill']);
    expect(page.groups.notInSprint.find((i) => i.name === 'Show each branch’s opening hours')).toMatchObject({ carriedFrom: 4, sprint: null });
    // History: the close moved the unfinished items on the day of the close, marked as the close's.
    const rows = await t.owner.query("select count(*)::int as n from item_state where project_id = $1 and cause = 'close' and on_day = '2027-03-11'", [t.wg.project]);
    expect(rows.rows[0].n).toBe(3);
  });

  it('shows closed Sprint 4 as it stood at its close: its done items, and the items it moved on, never one taken out before', async () => {
    const closed = await t.api('lina').sprints.one.query({ projectId: t.wg.project, number: 4 });
    expect(closed.done.map((i) => i.name).sort()).toEqual(
      ['Pay on pick-up or online', 'Reorder a refill from the prescription history', 'See when a refill is ready', 'The refill list shows expired prescriptions'].sort(),
    );
    expect(closed.movedOn.map((i) => i.name).sort()).toEqual(['Choose a branch for pick-up', 'Pharmacist approves or queries a refill', 'Show each branch’s opening hours'].sort());
    expect(JSON.stringify(closed)).not.toContain(passingThrough);
  });

  it('takes an item Reem returns after the close out of Sprint 4 into the backlog, and Sprint 4 keeps what its close recorded', async () => {
    const before = await t.api('lina').sprints.one.query({ projectId: t.wg.project, number: 4 });
    const ready = before.done.find((i) => i.name === 'See when a refill is ready')!;
    await t.api('reem').backlog.accept.mutate({ projectId: t.wg.project, taskId: ready.id, outcome: 'returned', reason: 'The ready message does not name the branch.' });
    const page = await t.api('layla').backlog.page.query({ projectId: t.wg.project });
    expect(page.groups.notInSprint.find((i) => i.id === ready.id)).toMatchObject({ sprint: null, status: 'in_progress', answer: { outcome: 'returned' } });
    const after = await t.api('lina').sprints.one.query({ projectId: t.wg.project, number: 4 });
    expect(burndownTitle('en', after.burndown!, after.sprint.endsOn)).toBe('Sprint 4 closed with 12 of 21 points done.');
    expect(after.count).toEqual(before.count);
    expect(after.done.map((i) => i.name).sort()).toEqual(before.done.map((i) => i.name).sort());
    expect(after.done.find((i) => i.id === ready.id)).toMatchObject({ answer: { outcome: 'returned' } });
    expect((await t.api('layla').backlog.page.query({ projectId: t.wg.project })).velocity.sprints.at(-1)).toMatchObject({ number: 4, done: 12 });
    // The planning page offers it with the backlog, to plan again.
    expect((await t.api('yousef').sprints.planning.query({ projectId: t.wg.project })).backlog.map((i) => i.id)).toContain(ready.id);
  });

  it('starts Sprint 5 once Sprint 4 is closed, recording what was chosen', async () => {
    const plan = await t.api('yousef').sprints.planning.query({ projectId: t.wg.project });
    expect(plan.startOffered).toBe(true);
    await expect(t.api('lina').sprints.start.mutate({ projectId: t.wg.project, sprintId: plan.sprint!.id, version: plan.sprint!.version })).rejects.toSatisfy(refused);
    await t.api('yousef').sprints.start.mutate({ projectId: t.wg.project, sprintId: plan.sprint!.id, version: plan.sprint!.version });
    const s5 = await current('yousef');
    expect(s5.sprint).toMatchObject({ number: 5, startedOn: '2027-03-11' });
    expect(s5.burndown).toMatchObject({ case: 'running', start: 29 });
  });

  it('has an item carried over due on Sprint 5’s last day, so not late, while the plan still says how far it moved from its baseline (section 17.2)', async () => {
    t.day('2027-03-14');
    const lastDay = (await current('yousef')).sprint!.endsOn;
    expect(lastDay).toBe('2027-03-25');
    const plan = (await t.api('layla').plan.get.query({ projectId: t.wg.project }))!;
    const carried = plan.tasks.find((x) => x.name === 'Choose a branch for pick-up')!;
    expect(carried).toMatchObject({ due: lastDay, late: false, finish: lastDay, baseline: { finish: '2027-03-11' }, variance: { finishDays: 10 } });
    const { commitments } = await t.api('layla').commitments.list.query({ projectId: t.wg.project });
    expect(commitments.find((c) => c.taskId === carried.id)).toMatchObject({ due: lastDay, overdue: false, reasons: [] });
    // The client's own page is given no date for it: the new day is our plan's until somebody writes it as a deadline.
    expect(await theirs(carried.id)).toMatchObject({ due: null, agreed: false, overdue: false });
    // Work outside the sprints is held to the baseline as before.
    expect(plan.tasks.filter((x) => !x.summary && !x.sprintId && !x.deadline && x.baseline).every((x) => x.due === x.baseline!.finish)).toBe(true);
    t.day('2027-03-10');
  });
});

describe('cancelling a sprint', () => {
  it('is the project manager’s alone, with a reason, and sends its items back to the backlog', async () => {
    const s5 = (await current('layla')).sprint!;
    await expect(t.api('hana').sprints.cancel.mutate({ projectId: t.wg.project, sprintId: s5.id, version: s5.version, reason: 'The goal is no longer needed.' })).rejects.toSatisfy(refused);
    await expect(t.api('yousef').sprints.cancel.mutate({ projectId: t.wg.project, sprintId: s5.id, version: s5.version, reason: 'The goal is no longer needed.' })).rejects.toSatisfy(refused);
    await expect(t.api('layla').sprints.cancel.mutate({ projectId: t.wg.project, sprintId: s5.id, version: s5.version, reason: '   ' })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    await t.api('layla').sprints.cancel.mutate({ projectId: t.wg.project, sprintId: s5.id, version: s5.version, reason: 'Wadi Ghaim asked to pause payments until the bank agreement is signed.' });
    const after = await current('layla');
    expect(after.sprint).toBeNull();
    expect(after.past[0]).toMatchObject({ number: 5, state: 'cancelled', cancelReason: 'Wadi Ghaim asked to pause payments until the bank agreement is signed.' });
    const page = await t.api('layla').backlog.page.query({ projectId: t.wg.project });
    const back = page.groups.notInSprint.map((i) => i.name);
    for (const name of ['Choose a branch for pick-up', 'Pharmacist approves or queries a refill', 'Pay with a saved card', 'Order a refill for a family member', 'Pharmacist sees the refill history', 'Show a pick-up code at the counter']) {
      expect(back).toContain(name);
    }
    await expect(t.api('layla').sprints.cancel.mutate({ projectId: t.wg.project, sprintId: s5.id, version: s5.version + 1, reason: 'Again.' })).rejects.toSatisfy(named('notOpen'));
  });
});

describe('laying out sprints', () => {
  it('lengthens the phase that runs in sprints for the managers, and refuses “Add sprints until” on a Mixed project', async () => {
    const plan = await t.api('layla').plan.get.query({ projectId: t.wg.project });
    const build = plan.tasks.find((x) => x.id === t.wg.tasks.build)!;
    await expect(t.api('yousef').sprints.phase.mutate({ projectId: t.wg.project, taskId: build.id, version: build.version, plannedSprints: 11 })).rejects.toSatisfy(refused);
    await t.api('layla').sprints.phase.mutate({ projectId: t.wg.project, taskId: build.id, version: build.version, plannedSprints: 11 });
    const sprints = (await t.api('layla').backlog.page.query({ projectId: t.wg.project })).sprints;
    expect(sprints.at(-1)).toMatchObject({ number: 11, startsOn: '2027-06-06', endsOn: '2027-06-17' });
    await expect(t.api('layla').sprints.addUntil.mutate({ projectId: t.wg.project, until: '2027-08-01' })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
  });
});

describe('releases (section 8)', () => {
  it('reads a release’s page with its forecast and items by epic, for those who read the plan', async () => {
    const r1 = await t.api('lina').releases.get.query({ projectId: t.wg.project, number: 1 });
    expect(r1.release).toMatchObject({ number: 1, plannedOn: '2027-04-08', milestone: { name: 'First release accepted', due: '2027-04-29' } });
    expect(r1.groups.map((g) => g.epic?.name ?? null)).toEqual(['Refill ordering', 'Pharmacist review', 'Pick-up and payment']);
    expect(r1.can).toEqual({ edit: false, deliver: false });
    expect((await t.api('layla').releases.get.query({ projectId: t.wg.project, number: 1 })).can).toEqual({ edit: true, deliver: true });
    await expect(t.api('reem').releases.get.query({ projectId: t.wg.project, number: 1 })).rejects.toSatisfy(refused);
  });

  it('adds and changes releases for the managers, tied to a milestone at most once', async () => {
    await expect(t.api('yousef').releases.create.mutate({ projectId: t.wg.project, name: 'Pilot', milestoneId: null, plannedOn: null })).rejects.toSatisfy(refused);
    const r3 = await t.api('hana').releases.create.mutate({ projectId: t.wg.project, name: 'Pilot', milestoneId: null, plannedOn: '2027-07-01' });
    expect(r3.number).toBe(3);
    await expect(
      t.api('hana').releases.update.mutate({ projectId: t.wg.project, releaseId: r3.id, version: r3.version, name: 'Pilot', milestoneId: t.wg.tasks.firstRelease, plannedOn: null }),
    ).rejects.toSatisfy((e) => code(e) === 'CONFLICT' || code(e) === 'BAD_REQUEST');
    await expect(
      t.api('hana').releases.update.mutate({ projectId: t.wg.project, releaseId: r3.id, version: r3.version, name: 'Pilot', milestoneId: t.wg.tasks.train, plannedOn: null }),
    ).rejects.toSatisfy(named('notAMilestone'));
    const updated = await t.api('hana').releases.update.mutate({ projectId: t.wg.project, releaseId: r3.id, version: r3.version, name: 'Pilot in two branches', milestoneId: null, plannedOn: '2027-07-08' });
    expect(updated.version).toBeGreaterThan(r3.version);
  });

  it('marks Release 1 delivered as step 3a’s delivery of First release accepted, which Reem Khatib accepts in the app', async () => {
    const sheet = await t.api('layla').releases.deliverSheet.query({ projectId: t.wg.project, releaseId: t.wg.releases[1] });
    expect(sheet).toMatchObject({ owedToParty: 'Wadi Ghaim Pharmacies' });
    expect(sheet.left.notDone + sheet.left.waiting).toBeGreaterThan(0);
    const r1 = (await t.api('layla').releases.get.query({ projectId: t.wg.project, number: 1 })).release;
    await expect(t.api('hana').releases.deliver.mutate({ projectId: t.wg.project, releaseId: r1.id, version: r1.version, deliveredOn: '2027-03-10', reviewRuleId: null })).rejects.toSatisfy(refused);
    await expect(t.api('layla').releases.deliver.mutate({ projectId: t.wg.project, releaseId: r1.id, version: r1.version, deliveredOn: '2027-03-12', reviewRuleId: null })).rejects.toSatisfy(named('dateInFuture'));
    const delivered = await t.api('layla').releases.deliver.mutate({ projectId: t.wg.project, releaseId: r1.id, version: r1.version, deliveredOn: '2027-03-10', reviewRuleId: null });
    expect(delivered.acceptanceId).toBeTruthy();
    const page = await t.api('layla').releases.get.query({ projectId: t.wg.project, number: 1 });
    expect(page.forecast.case).toBe('delivered');
    // Its delivery is recorded on that milestone, so it stays with it: its name may still change.
    const change = { projectId: t.wg.project, releaseId: r1.id, version: page.release.version, plannedOn: page.release.plannedOn };
    await expect(t.api('hana').releases.update.mutate({ ...change, name: r1.name, milestoneId: null })).rejects.toSatisfy(named('alreadyDelivered'));
    // Nor is anything added to it.
    const other = (await t.owner.query('select id, version from plan_task where project_id = $1 and backlog_rank is not null and release_id is distinct from $2 limit 1', [t.wg.project, r1.id])).rows[0];
    await expect(t.api('layla').backlog.setRelease.mutate({ projectId: t.wg.project, taskId: other.id, version: other.version, releaseId: r1.id })).rejects.toSatisfy(named('alreadyDelivered'));
    await expect(t.api('layla').releases.deliver.mutate({ projectId: t.wg.project, releaseId: r1.id, version: page.release.version, deliveredOn: '2027-03-10', reviewRuleId: null })).rejects.toSatisfy(named('alreadyDelivered'));

    // Step 3a's acceptance: the project manager asks Wadi Ghaim to answer in the app, and Reem accepts.
    const acceptance = await t.api('layla').acceptance.forTask.query({ taskId: t.wg.tasks.firstRelease });
    await t.api('layla').acceptance.share.mutate({ id: acceptance.delivery!.id, version: acceptance.delivery!.version });
    const waiting = await t.api('reem').acceptance.waiting.query({ projectId: t.wg.project });
    expect(waiting.map((w) => w.taskName)).toEqual(['First release accepted']);
    await t.api('reem').acceptance.answer.mutate({ id: waiting[0]!.id, version: waiting[0]!.version, projectId: t.wg.project, accept: true, note: null });
    expect((await t.api('layla').acceptance.forTask.query({ taskId: t.wg.tasks.firstRelease })).delivery).toMatchObject({ status: 'accepted' });
  });
});
