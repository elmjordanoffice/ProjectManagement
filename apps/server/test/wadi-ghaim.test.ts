/**
 * Wadi Ghaim refill app as its fixture plays it through the routes (docs/delivery-and-agile.md sections
 * 22.2 and 22.4): the figures this step's screens show, computed again from the rows the routes wrote,
 * with the code that ships. The sprints' dates on the project's calendar from Sunday 17 January 2027;
 * Sprint 4's burndown, 9 points left with 2 working days to go; done per sprint, 13, 18 and 17 points;
 * Release 1's 60 of 96 points, likely done by 22 April 2027 at the pace so far, and Release 2's 3 June 2027.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { burndownTitle, releaseLeftText, releaseName, releaseTitle, velocityTitle } from '@almodeer/i18n';
import { playedWadiGhaim, type Played } from './wadi-ghaim-setup';

let t: Played;

beforeAll(async () => {
  t = await playedWadiGhaim();
}, 180_000);

afterAll(async () => {
  await t?.close();
});

describe('the fixture as played to 10 March 2027', () => {
  it('lays ten two-week sprints across Build from Sunday 17 January 2027, the first three closed and the fourth running', async () => {
    const current = await t.api('layla').sprints.current.query({ projectId: t.wg.project });
    expect(current.sprint).toMatchObject({ number: 4, startsOn: '2027-02-28', endsOn: '2027-03-11', state: 'active', goal: 'Reorder in one tap and know when a refill is ready.' });
    expect(current.next).toMatchObject({ number: 5, startsOn: '2027-03-14', endsOn: '2027-03-25', state: 'planned' });
    expect(current.past.map((s) => [s.number, s.startsOn, s.endsOn, s.closedOn])).toEqual([
      [3, '2027-02-14', '2027-02-25', '2027-02-25'],
      [2, '2027-01-31', '2027-02-11', '2027-02-11'],
      [1, '2027-01-17', '2027-01-28', '2027-01-28'],
    ]);
    const sprints = (await t.api('layla').backlog.page.query({ projectId: t.wg.project })).sprints;
    expect(sprints.at(-1)).toMatchObject({ number: 10, startsOn: '2027-05-23', endsOn: '2027-06-03' });
  });

  it('draws Sprint 4’s burndown from the items’ history: 9 points left with 2 working days to go', async () => {
    const b = (await t.api('yousef').sprints.current.query({ projectId: t.wg.project })).burndown!;
    expect(b).toMatchObject({ case: 'running', unit: 'points', start: 19, now: 9, daysToGo: 2, ideal: 3.8, addedTotal: 2 });
    expect(b.left).toEqual([
      { day: '2027-02-28', left: 19 },
      { day: '2027-03-01', left: 19 },
      { day: '2027-03-02', left: 14 },
      { day: '2027-03-03', left: 16 },
      { day: '2027-03-04', left: 13 },
      { day: '2027-03-07', left: 13 },
      { day: '2027-03-08', left: 9 },
      { day: '2027-03-09', left: 9 },
    ]);
    expect(b.added).toEqual([{ day: '2027-03-03', amount: 2 }]);
    expect(burndownTitle('en', b, '2027-03-11')).toBe('9 points left with 2 working days to go.');
    // A straight line from the start would leave 3.8 by now.
    expect(b.ideal).toBe(3.8);
    expect(burndownTitle('ar', b, '2027-03-11')).toBe('المتبقي 9 نقاط، وأمام الدورة يوما عمل.');
  });

  it('records what each sprint planned and finished: 13, 18 and 17 points, 16 on average', async () => {
    const v = (await t.api('layla').backlog.page.query({ projectId: t.wg.project })).velocity;
    expect(v).toMatchObject({ case: 'measured', unit: 'points', closed: 3, lastThree: [13, 18, 17], average: 16 });
    expect(v.sprints.map((s) => [s.number, s.planned, s.done])).toEqual([
      [1, 16, 13],
      [2, 18, 18],
      [3, 20, 17],
    ]);
    expect(velocityTitle('en', v)).toBe('The last three sprints finished 13, 18 and 17 points: 16 on average.');
  });

  it('forecasts Release 1 for 22 April 2027 and Release 2 for 3 June 2027', async () => {
    const page = await t.api('layla').backlog.page.query({ projectId: t.wg.project });
    const [r1, r2] = page.releases;
    expect(r1!.forecast).toMatchObject({ case: 'forecast', unit: 'points', scope: 96, done: 60, left: 36, leftWithBefore: 36, perSprint: 16, sprintsNeeded: 3, likely: '2027-04-22', plannedOn: '2027-04-08' });
    expect(r2!.forecast).toMatchObject({ case: 'forecast', unit: 'points', scope: 60, done: 0, leftWithBefore: 96, sprintsNeeded: 6, likely: '2027-06-03', plannedOn: '2027-06-03' });
    expect(r1!.milestone).toMatchObject({ name: 'First release accepted', due: '2027-04-29', source: 'Clause 3.2', owedToParty: 'Wadi Ghaim Pharmacies' });
    const words = { ...r1!.forecast, name: releaseName('en', 1) };
    expect(releaseTitle('en', words, r1!.milestone!.due)).toBe('Release 1 is likely done by 22 April 2027 at the pace so far, before its due date, 29 April 2027.');
    expect(page.bars.map((b) => [b.release.number, b.done, b.scope, b.likely, b.afterDue])).toEqual([
      [1, 60, 96, '2027-04-22', false],
      [2, 0, 60, '2027-06-03', false],
    ]);
  });

  it('holds Sprint 4’s seven items as section 22.2 sets them, the four done waiting for Reem Khatib’s answer', async () => {
    const current = await t.api('yousef').sprints.current.query({ projectId: t.wg.project });
    const byName = new Map(current.items.map((i) => [i.name, i]));
    expect(current.items).toHaveLength(7);
    expect(byName.get('Choose a branch for pick-up')).toMatchObject({ status: 'in_progress', estimate: 3, owners: ['Tariq Habib'], carriedFrom: 3 });
    expect(byName.get('The refill list shows expired prescriptions')).toMatchObject({ kind: 'bug', status: 'done', estimate: 2, owners: ['Lina Farouk'], addedAfterStart: true, addedOn: '2027-03-03' });
    expect(byName.get('Pay on pick-up or online')!.addedOn).toBeNull();
    expect(byName.get('Pay on pick-up or online')).toMatchObject({ criteria: [], status: 'done' });
    expect(current.waiting.map((i) => i.name).sort()).toEqual(
      ['Pay on pick-up or online', 'Reorder a refill from the prescription history', 'See when a refill is ready', 'The refill list shows expired prescriptions'].sort(),
    );
    expect(current.added.map((i) => i.name)).toEqual(['The refill list shows expired prescriptions']);
    const board = await t.api('yousef').sprints.board.query({ projectId: t.wg.project });
    expect(board.columns.map((c) => [c.preset, c.count, c.limit, c.state])).toEqual([
      ['to_do', 0, null, 'none'],
      ['in_progress', 2, null, 'none'],
      ['in_review', 1, 3, 'under'],
      ['done', 4, null, 'none'],
    ]);
    // The client's product owner answers in their own backlog; what she says in the review is recorded by those who manage the project.
    const productOwner = expect.objectContaining({ name: 'Reem Khatib' });
    expect(board.acceptance).toEqual({ productOwner, can: null });
    expect((await t.api('layla').sprints.board.query({ projectId: t.wg.project })).acceptance).toEqual({ productOwner, can: 'record' });
  });

  it('counts Release 1’s items not finished apart from those waiting for the product owner: 9 and 4, never 13', async () => {
    const page = await t.api('layla').releases.get.query({ projectId: t.wg.project, number: 1 });
    expect(page.left).toEqual({ notDone: 9, waiting: 4 });
    expect((await t.api('layla').backlog.page.query({ projectId: t.wg.project })).releases[0]!.left).toEqual({ notDone: 9, waiting: 4 });
    expect(await t.api('layla').releases.deliverSheet.query({ projectId: t.wg.project, releaseId: page.release.id })).toMatchObject({ left: { notDone: 9, waiting: 4 } });
    expect(releaseLeftText('en', page.left)).toBe('9 items are not finished and 4 wait for the product owner.');
  });

  it('says in planning what may come over from the sprint that runs: 3 items, 9 points', async () => {
    const planning = await t.api('layla').sprints.planning.query({ projectId: t.wg.project });
    expect(planning.comingOver).toEqual({ from: 4, items: 3, unit: 'points', amount: 9 });
  });

  it('keeps the backlog’s order, Release 1 shared with Wadi Ghaim Pharmacies, and the build pipeline in no release and unshared', async () => {
    const page = await t.api('layla').backlog.page.query({ projectId: t.wg.project });
    expect(page.sentence).toMatchObject({ case: 'open', open: 20, total: 37 });
    expect(page.groups.current!.items.map((i) => i.name)).toEqual(['Choose a branch for pick-up', 'Pharmacist approves or queries a refill', 'Show each branch’s opening hours']);
    expect(page.groups.next!.items).toEqual([]);
    expect(page.groups.notInSprint.map((i) => i.name).slice(0, 2)).toEqual(['Pay with a saved card', 'Order a refill for a family member']);
    const pipeline = page.groups.notInSprint.find((i) => i.name === 'Set up the build pipeline')!;
    expect(pipeline).toMatchObject({ kind: 'task', release: null, sharedWith: [] });
    expect(page.groups.notInSprint.find((i) => i.name === 'Pay with a saved card')!.sharedWith).toEqual(['Wadi Ghaim Pharmacies']);
    expect(page.epics.map((e) => [e.name, e.done, e.scope, e.release?.number, e.wholeInRelease])).toEqual([
      ['Refill ordering', 30, 41, 1, true],
      ['Pharmacist review', 20, 30, 1, true],
      ['Pick-up and payment', 10, 25, 1, true],
      ['Branch tools', 0, 60, 2, true],
    ]);
    expect(page.releases.map((r) => r.forecast.likely)).toEqual(['2027-04-22', '2027-06-03']);
  });

  it('gives an epic on the Schedule the share its backlog has, with its items in no sprint counted and said (decision E48)', async () => {
    const plan = await t.api('layla').plan.get.query({ projectId: t.wg.project });
    const epics = plan.tasks.filter((x) => x.kind === 'epic').map((x) => [x.name, x.status, Math.round(x.percentComplete), x.notInSprint]);
    // The backlog says 30 of 41, 20 of 30 and 10 of 25 points; the eight items of Refill ordering that are in sprints are all done.
    expect(epics).toEqual([
      ['Refill ordering', 'in_progress', Math.round((100 * 30) / 41), 2],
      ['Pharmacist review', 'in_progress', Math.round((100 * 20) / 30), 1],
      ['Pick-up and payment', 'in_progress', Math.round((100 * 10) / 25), 3],
    ]);
    const page = await t.api('layla').backlog.page.query({ projectId: t.wg.project });
    // Its count has the items in no sprint among them, which have no row: with those left out, Refill ordering read as done at 73%.
    const counted = (id: string) => {
      const { holds } = plan.tasks.find((x) => x.id === id)!;
      const rows = plan.tasks.filter((x) => x.parentId === id);
      return [rows.filter((x) => x.status === 'done').length + holds!.out.done, rows.length + holds!.out.all, holds!.by];
    };
    const ofEpics = page.epics.filter((e) => e.done > 0);
    expect(ofEpics.map((e) => counted(e.id))).toEqual(ofEpics.map((e) => [e.items.filter((i) => i.status === 'done').length, e.items.length, e.unit]));
    expect(counted(plan.tasks.find((x) => x.name === 'Refill ordering')!.id)).toEqual([8, 10, 'points']);
    // And the phase counts everything in the backlog, as its percent does.
    const build = plan.tasks.find((x) => x.inSprints)!;
    const work = [page.groups.current, page.groups.next].flatMap((g) => g?.items ?? []).concat(page.groups.notInSprint, page.groups.done);
    const shown = plan.tasks.filter((x) => !x.summary && (x.parentId === build.id || plan.tasks.find((p) => p.id === x.parentId)?.parentId === build.id));
    expect(shown.length + build.holds!.out.all).toBe(work.length);
    expect(shown.filter((x) => x.status === 'done').length + build.holds!.out.done).toBe(page.groups.done.length);
    expect(epics.map(([name, , percent]) => [name, percent])).toEqual(page.epics.filter((e) => e.done > 0).map((e) => [e.name, Math.round((100 * e.done) / e.scope)]));
  });

  it('has Reem Khatib’s acceptance of every item done in Sprints 1 to 3', async () => {
    const page = await t.api('layla').backlog.page.query({ projectId: t.wg.project });
    const accepted = page.groups.done.filter((i) => i.answer?.outcome === 'accepted');
    expect(accepted).toHaveLength(13);
    expect(accepted.every((i) => i.answer!.productOwner === 'Reem Khatib' && i.answer!.evidence === 'in_app' && i.answer!.recordedBy === null)).toBe(true);
    expect(page.groups.done.filter((i) => !i.answer).map((i) => i.name).sort()).toEqual(
      ['Pay on pick-up or online', 'Reorder a refill from the prescription history', 'See when a refill is ready', 'The refill list shows expired prescriptions'].sort(),
    );
  });
});
