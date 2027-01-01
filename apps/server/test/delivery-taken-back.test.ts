/**
 * What was recorded last of a delivery, taken back (docs/living-plans.md section 6.1), through the routes, with the day pinned to
 * Wednesday 10 March 2027. "Solution design accepted", owed to the client, is delivered, sent back by them in the app and delivered
 * again by mistake: the Undo puts back the round before as it stood, and every page goes back to telling of that one. What the client
 * told us never goes by one press. "Since you last looked" says a release is accepted only where the answer accepted it.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { code, message } from './helpers';
import { playedToday, type Person, type PlayedToday } from './today-all-setup';

const NAME = 'Solution design accepted';
const DEFECTS = 'Section 5 names no owner for the interface.';

let p: PlayedToday;
let P: string;
let taskId: string;
let reviewRuleId: string;
/** What recording its delivery offers before any rule of the contract was confirmed. */
let beforeRules: Awaited<ReturnType<ReturnType<PlayedToday['api']>['acceptance']['forTask']['query']>>;
const delivery = async (who: Person = 'layla') => (await p.api(who).acceptance.forTask.query({ taskId })).delivery;
/** Its row, but for its version and the moment it was last written. */
const row = async () => (await p.owner.query("select to_jsonb(a) - 'version' - 'updated_at' as row from acceptance a where a.task_id = $1", [taskId])).rows[0]?.row as Record<string, unknown> | undefined;
const why = (reason: string) => (e: unknown) => message(e) === reason;
const refused = (e: unknown) => code(e) === 'FORBIDDEN' || code(e) === 'NOT_FOUND';

/** What each page says of it: the plan, One Today, the client's own page and what is new to them, the status. */
async function everyPage() {
  await p.api('layla').today.prepare.mutate({ projectIds: [P], language: 'en' });
  const plan = await p.api('layla').plan.get.query({ projectId: P });
  const task = plan.tasks.find((t) => t.id === taskId)!;
  const theirs = (await p.api('salma').commitments.party.query({ projectId: P })).commitments.find((c) => c.taskId === taskId)!;
  const status = (await p.api('layla').status.read.query({ projectId: P }))!;
  const project = await p.api('layla').acceptance.forProject.query({ projectId: P });
  return {
    plan: { late: task.late, delivered: task.delivered ?? null },
    today: JSON.stringify((await p.api('layla').today.project.query({ projectId: P })).atRisk).includes(NAME),
    client: theirs.delivered ?? null,
    waiting: (await p.api('salma').acceptance.waiting.query({ projectId: P })).map((a) => [a.taskName, a.round, a.deliveredOn]),
    since: (await p.api('salma').since.list.query({ projectId: P, space: 'today' })).lines.filter((l) => l.kind === 'delivery').length,
    status: [status.status, status.reasons.map((r) => r.key)],
    deliveries: project.deliveries.filter((d) => d.task.id === taskId).map((d) => [d.round, d.status, d.deliveredOn, d.shared]),
  };
}

beforeAll(async () => {
  p = await playedToday();
  P = p.ids.qpp;
  taskId = (await p.api('layla').plan.get.query({ projectId: P })).tasks.find((t) => t.name === NAME)!.id;
  beforeRules = await p.api('layla').acceptance.forTask.query({ taskId });
  // Clause 7.1's review: the client answers within 10 working days.
  reviewRuleId = (
    await p.api('layla').dates.save.mutate({
      projectId: P,
      rule: {
        mode: 'on_event', label: 'Review each deliverable', owedBy: 'client', source: 'manager', factId: null, anchor: null,
        offset: { n: 10, unit: 'working_days', direction: 'after' }, every: null, firstOn: null, untilOn: null, event: 'delivery',
        onSilence: 'nothing', silenceFactId: null, remindDays: 5,
      },
    })
  ).id;
  // Their first look starts the client's list, so that what comes after it is listed.
  await p.api('salma').since.list.query({ projectId: P, space: 'today' });
}, 900_000);
afterAll(async () => p?.close());

describe('recording a delivery before the contract’s review was confirmed', () => {
  it('offers the rule that clause 7.1 gives, and the share of the fee that the contract ties to the milestone', async () => {
    const { rules, presetRuleId, unconfirmed, paymentTerms, presetPayId } = beforeRules;
    expect([rules, presetRuleId]).toEqual([[], null]);
    expect(unconfirmed.map(({ clause, offset }) => [clause, offset])).toEqual([['7.1', { n: 10, unit: 'working_days', direction: 'after' }]]);
    expect(paymentTerms.find((t) => t.fact.id === presetPayId)?.fact.label).toBe('Acceptance of the solution design document');
    // One that was confirmed by hand is there to choose, so nothing waits.
    expect(await p.api('layla').acceptance.forTask.query({ taskId })).toMatchObject({ presetRuleId: reviewRuleId, unconfirmed: [] });
  });
});

describe('a delivery made again by mistake', () => {
  let first: Record<string, unknown>;
  let sentBack: Awaited<ReturnType<typeof everyPage>>;

  it('is taken back while nobody has answered it: the round before stands as it stood, with the client’s own words', async () => {
    const layla = p.api('layla');
    const given = await layla.acceptance.deliver.mutate({ taskId, deliveredOn: '2027-03-05', reviewRuleId, payFactId: null });
    const asked = await layla.acceptance.share.mutate({ id: given.id, version: given.version });
    await p.api('salma').acceptance.answer.mutate({ id: given.id, version: asked.version, projectId: P, accept: false, note: DEFECTS });
    first = (await row())!;
    expect(first).toMatchObject({ round: 1, status: 'defects', delivered_on: '2027-03-05', review_rule_id: reviewRuleId, defects_on: '2027-03-10', defects_note: DEFECTS });
    for (const field of ['review_due', 'shared_at', 'shared_by', 'answered_by', 'answered_at']) expect(first[field], field).not.toBeNull();
    sentBack = await everyPage();
    expect(sentBack).toMatchObject({ plan: { late: true, delivered: null }, client: null, waiting: [], deliveries: [[1, 'defects', '2027-03-05', true]] });

    const before = (await delivery())!;
    const again = await layla.acceptance.deliverAgain.mutate({ id: given.id, version: before.version, deliveredOn: '2027-03-10' });
    expect(await delivery()).toMatchObject({ round: 2, status: 'delivered', deliveredOn: '2027-03-10', shared: false, defectsNote: null, actions: { takeBack: 'delivery', remove: false } });
    expect(await everyPage()).toMatchObject({ plan: { late: false, delivered: { on: '2027-03-10' } }, deliveries: [[2, 'delivered', '2027-03-10', false]] });

    // The co-manager may, as they may record one; a version that has moved on is refused, and so is everyone else.
    await expect(p.api('hana').acceptance.takeBack.mutate({ id: given.id, version: before.version, what: 'delivery' })).rejects.toSatisfy(why('changedElsewhere'));
    for (const who of ['yousef', 'omar', 'salma', 'rami', 'noura'] as const) {
      await expect(p.api(who).acceptance.takeBack.mutate({ id: given.id, version: again.version, what: 'delivery' }), who).rejects.toSatisfy(refused);
    }
    const back = await p.api('hana').acceptance.takeBack.mutate({ id: given.id, version: again.version, what: 'delivery' });
    expect(back.version).toBe(again.version + 1);
    expect(await row()).toEqual(first);
    expect(await everyPage()).toEqual(sentBack);
  });

  it('is taken back once, and the answer the client gave stays', async () => {
    const layla = p.api('layla');
    const d = (await delivery())!;
    expect(d).toMatchObject({ round: 1, status: 'defects', defectsNote: DEFECTS, actions: { takeBack: null, remove: false, deliverAgain: true } });
    await expect(layla.acceptance.takeBack.mutate({ id: d.id, version: d.version, what: 'delivery' })).rejects.toSatisfy(why('alreadyAnswered'));
    await expect(layla.acceptance.takeBack.mutate({ id: d.id, version: d.version, what: 'answer' })).rejects.toSatisfy(why('noLongerValid'));
    await expect(layla.acceptance.remove.mutate({ id: d.id, version: d.version })).rejects.toSatisfy(why('alreadyAnswered'));
    expect(await row()).toEqual(first);
  });

  it('stays once the client was asked about it, and once they have answered it', async () => {
    const layla = p.api('layla');
    const d = (await delivery())!;
    const again = await layla.acceptance.deliverAgain.mutate({ id: d.id, version: d.version, deliveredOn: '2027-03-10' });
    const { version } = await layla.acceptance.share.mutate({ id: d.id, version: again.version });
    expect(await everyPage()).toMatchObject({ waiting: [[NAME, 2, '2027-03-10']], since: 1 });
    expect((await delivery())!.actions).toMatchObject({ takeBack: null, remove: false });
    await expect(layla.acceptance.takeBack.mutate({ id: d.id, version, what: 'delivery' })).rejects.toSatisfy(why('noLongerValid'));
    await expect(layla.acceptance.remove.mutate({ id: d.id, version })).rejects.toSatisfy(why('alreadyAnswered'));
    const answered = await p.api('salma').acceptance.answer.mutate({ id: d.id, version, projectId: P, accept: true, note: null });
    await expect(layla.acceptance.takeBack.mutate({ id: d.id, version: answered.version, what: 'delivery' })).rejects.toSatisfy(why('alreadyAnswered'));
    expect(await delivery()).toMatchObject({ round: 2, status: 'accepted', actions: { takeBack: null, remove: false } });
  });
});

describe('an answer a manager recorded by mistake', () => {
  it('is taken back, so the delivery waits for one again, and may then be removed', async () => {
    const layla = p.api('layla');
    const other = (await layla.plan.get.query({ projectId: P })).tasks.find((t) => t.name === 'Integration complete')!.id;
    const read = async () => (await layla.acceptance.forTask.query({ taskId: other })).delivery;
    const given = await layla.acceptance.deliver.mutate({ taskId: other, deliveredOn: '2027-03-08', reviewRuleId: null, payFactId: null });
    await p.api('hana').acceptance.record.mutate({ id: given.id, version: given.version, answer: { kind: 'defects', on: '2027-03-09', note: 'For another milestone.' } });
    const d = (await read())!;
    expect(d.actions).toMatchObject({ takeBack: 'answer', remove: false, deliverAgain: true });
    await expect(layla.acceptance.takeBack.mutate({ id: d.id, version: given.version, what: 'answer' })).rejects.toSatisfy(why('changedElsewhere'));
    const { version } = await p.api('hana').acceptance.takeBack.mutate({ id: d.id, version: d.version, what: 'answer' });
    expect(await read()).toMatchObject({ version, round: 1, status: 'delivered', deliveredOn: '2027-03-08', defectsOn: null, defectsNote: null, actions: { takeBack: null, remove: true, record: true } });
    await layla.acceptance.remove.mutate({ id: d.id, version });
    expect(await read()).toBeNull();
  });
});

describe('“Since you last looked” of a release', () => {
  it('says it was accepted once the client accepts it, and not of an answer that asked for changes', async () => {
    const layla = p.api('layla');
    const wgr = p.ids.wgr;
    const milestone = (await layla.plan.get.query({ projectId: wgr })).tasks.find((t) => t.name === 'First release accepted')!.id;
    await layla.since.list.query({ projectId: wgr, space: 'today' });
    const accepted = async () => (await layla.since.list.query({ projectId: wgr, space: 'today' })).lines.filter((l) => l.kind === 'release_accepted').length;
    const given = await layla.acceptance.deliver.mutate({ taskId: milestone, deliveredOn: '2027-03-08', reviewRuleId: null, payFactId: null });
    const sentBack = await layla.acceptance.record.mutate({ id: given.id, version: given.version, answer: { kind: 'defects', on: '2027-03-09', note: null } });
    expect(await accepted()).toBe(0);
    const { version } = await layla.acceptance.takeBack.mutate({ id: given.id, version: sentBack.version, what: 'answer' });
    expect(await accepted()).toBe(0);
    await layla.acceptance.record.mutate({ id: given.id, version, answer: { kind: 'accepted', on: '2027-03-09', evidence: 'email', note: null } });
    expect(await accepted()).toBe(1);
  });
});
