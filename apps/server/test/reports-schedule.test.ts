/**
 * Reports prepared on schedule (docs/reports-and-sponsor.md section 1, item 6; section 12.9; decision
 * E27). Layla confirms the clause 6.2 rule as in step 3a, every two weeks from Thursday 11 March 2027,
 * with the date pinned to Monday 1 March 2027, and schedules the communication plan's progress report
 * row on it. The pinned date then moves to 1, 8, 15, 22 and 29 March and 1 April 2027; at each step the
 * worker's report sweep runs and the job queue drains, as the worker does, and nobody opens the
 * project. Each date is prepared exactly once, at the step its reminder has started; opening the
 * project as well prepares nothing more; nothing is marked sent before Layla approves it; the 25 March
 * report, never sent, is late in readiness from 26 March; memory finds the 11 March report once it is
 * marked sent. A rule whose confirming manager has left the project is skipped and shown to the
 * managers. The contract is read with the HAND-WRITTEN end-to-end answers, never model output.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, DEMO } from '@almodeer/db';
import { FIXTURE, insertRegisterFixture } from '../../../packages/db/test/registers-fixture';
import { planId } from '../../../packages/db/seed/plan';
import { projectsTouched } from '../src/status/afterChange';
import { code, message } from './helpers';
import { confirmProposed, fact, P, readAndConfirm, startLiving, stopLiving, type Living } from './living-setup';

let l: Living;
let ruleId = '';

const STEPS = ['2027-03-01', '2027-03-08', '2027-03-15', '2027-03-22', '2027-03-29', '2027-04-01'] as const;
/** The step at which each date must first be prepared. */
const PREPARED_AT: Record<string, string> = { '2027-03-11': '2027-03-08', '2027-03-25': '2027-03-22', '2027-04-08': '2027-04-01' };

/** The reports prepared for the rule, by date, with how many there are of each. */
async function preparedDates(): Promise<Record<string, number>> {
  const rows = (await l.owner.query<{ on: string; n: string }>('select occurs_on::text as on, count(*) as n from outgoing where rule_id = $1 group by occurs_on order by occurs_on', [ruleId])).rows;
  return Object.fromEntries(rows.map((r) => [r.on, Number(r.n)]));
}

async function reportOn(on: string): Promise<{ id: string; version: number; status: string; title: string }> {
  return (await l.owner.query('select id, version, status::text as status, title from outgoing where rule_id = $1 and occurs_on = $2', [ruleId, on])).rows[0];
}

/** "Reports going out on schedule", as readiness shows it on a day. */
async function reportsOnTime(on: string) {
  l.setToday(on);
  const readiness = await l.api('layla').readiness.get.query({ projectId: P });
  if (!readiness.visible) throw new Error('Readiness is not visible');
  return readiness.lists.find((x) => x.stage === 'executing')!.items.find((i) => i.key === 'reportsOnTime')!;
}

beforeAll(async () => {
  l = await startLiving();
  await insertRegisterFixture(l.owner);
  l.setToday('2027-03-01');
  await readAndConfirm(l);
  // Clause 6.2's written progress report, every two weeks from Thursday 11 March 2027, confirmed on 1 March.
  const obligation = await fact(l, 'obligation', 'written progress report');
  await confirmProposed(l, 'layla', obligation.id, { firstOn: '2027-03-11' });
  // The communication plan's row answers that obligation, so scheduling it makes the two one rule.
  const [item] = (await l.api('layla').communication.items.query({ projectId: P })).items.filter((i) => i.id === FIXTURE.message('report'));
  await l.api('layla').communication.update.mutate({
    id: item!.id,
    version: item!.version,
    item: {
      what: item!.what,
      audiencePartyId: DEMO.partyClient,
      audienceGroup: null,
      purpose: null,
      frequency: item!.frequency,
      channel: null,
      ownerPersonId: item!.owner?.id ?? null,
      namedPersonIds: [],
      kind: 'report',
      language: 'en',
      obligationFactId: obligation.id,
      sharing: item!.sharing,
    },
  });
  const scheduled = await l.api('layla').reports.schedule.mutate({
    itemId: FIXTURE.message('report'),
    version: null,
    kind: 'client_progress',
    audiencePartyId: DEMO.partyClient,
    language: 'en',
    templateId: null,
    every: { n: 2, unit: 'weeks' },
    firstOn: '2027-03-11',
    remindDays: 5,
  });
  ruleId = scheduled.ruleId;
  expect(scheduled.queued).toBe(0);
}, 180_000);

afterAll(() => stopLiving(l));

describe('the days of a report that two managers set at once', () => {
  it('are never written over by somebody who read the row before: they are told, and nothing of theirs is kept', async () => {
    const days = { itemId: FIXTURE.message('report'), kind: 'client_progress', audiencePartyId: DEMO.partyClient, language: 'en', templateId: null, firstOn: '2027-03-11' } as const;
    const row = async () => (await l.owner.query('select version, every_n, remind_days, status::text as status from due_rule where id = $1', [ruleId])).rows[0] as { version: number; every_n: number; remind_days: number; status: string };
    const asHana = (version: number | null) => l.api('hana').reports.schedule.mutate({ ...days, version, every: { n: 4, unit: 'weeks' }, remindDays: 9 });
    const before = await row();
    // Hana opened the row while it had no days yet, and Layla has set them since.
    await expect(asHana(null)).rejects.toSatisfy((e) => message(e) === 'changedElsewhere');
    // She read them, and Layla then changed them.
    await l.api('layla').reports.schedule.mutate({ ...days, version: before.version, every: { n: 2, unit: 'weeks' }, remindDays: 4 });
    await expect(asHana(before.version)).rejects.toSatisfy((e) => message(e) === 'changedElsewhere');
    const kept = await row();
    expect(kept).toMatchObject({ every_n: 2, remind_days: 4, status: 'active' });
    // Over the days as they stand now, a change is taken.
    await l.api('layla').reports.schedule.mutate({ ...days, version: kept.version, every: { n: 2, unit: 'weeks' }, remindDays: 5 });
    expect(await row()).toMatchObject({ every_n: 2, remind_days: 5 });
  });
});

describe('the sweep prepares each date once, without anyone opening the project (section 1, item 6)', { timeout: 120_000 }, () => {
  it('kept the rule Layla confirmed in step 3a as the row’s one rule', async () => {
    const rules = (await l.owner.query("select id, kind::text as kind, communication_item_id from due_rule where project_id = $1 and fact_fact_label ilike '%written progress report%'", [P])).rows;
    expect(rules).toEqual([{ id: ruleId, kind: 'report', communication_item_id: FIXTURE.message('report') }]);
  });

  it('prepares the 11 March report at the 8 March step, the 25 March one at the 22 March step and the 8 April one at the 1 April step, each exactly once', async () => {
    for (const step of STEPS) {
      l.setToday(step);
      await l.built.worker.sweepReports();
      await l.built.worker.drain();
      const dates = await preparedDates();
      const expected = Object.fromEntries(Object.entries(PREPARED_AT).filter(([, at]) => at <= step).map(([on]) => [on, 1]));
      expect(dates, step).toEqual(expected);
      if (step === '2027-03-08') {
        // Nothing leaves before Layla approves it: marking the draft sent is refused.
        const draft = await reportOn('2027-03-11');
        expect(draft.status).toBe('draft');
        await l.owner.query('begin');
        await l.owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.layla.id, DEMO.org]);
        await expect(
          l.owner.query("select app.mark_outgoing_sent($1, $2, '2027-03-08', '{}'::project_role[], null, null, $3)", [draft.id, draft.version, JSON.stringify([{ name: 'Salma Rahman', party: 'Qamar Health Cluster' }])]),
        ).rejects.toThrow(/notApproved/);
        await l.owner.query('rollback');
        // Memory finds no draft report.
        const before = (await l.api('layla').search.find.query({ projectId: P, query: 'Client progress report' })).hits;
        expect(before.some((h) => h.kind === 'document' && h.id === draft.id)).toBe(false);
        // Layla approves it and marks it sent from her own mail; memory then finds it.
        const page = await l.api('layla').reports.get.query({ projectId: P, id: draft.id, locale: 'en' });
        if (page.view !== 'manager') throw new Error('Expected the managers’ page');
        const approved = await l.api('layla').reports.approve.mutate({ id: draft.id, version: page.version, includeOnPurpose: true });
        await l.owner.query('begin');
        await l.owner.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.layla.id, DEMO.org]);
        await l.owner.query("select app.mark_outgoing_sent($1, $2, '2027-03-08', '{}'::project_role[], null, null, $3)", [
          draft.id,
          approved.version,
          JSON.stringify([{ name: 'Salma Rahman', party: 'Qamar Health Cluster' }, { name: 'Khalid Mansour', party: 'Qamar Health Cluster' }]),
        ]);
        await l.owner.query('commit');
        const after = (await l.api('layla').search.find.query({ projectId: P, query: 'Client progress report' })).hits;
        expect(after.find((h) => h.kind === 'document' && h.id === draft.id)).toMatchObject({ sent: true, report: true });
      }
    }
    // One prepare_report job ran for each date, as the confirming manager.
    const jobs = (await l.owner.query("select payload->>'on' as on, status::text as status, requested_by from job where kind = 'prepare_report' and subject_id = $1 order by 1", [ruleId])).rows;
    expect(jobs).toEqual(Object.keys(PREPARED_AT).map((on) => ({ on, status: 'done', requested_by: DEMO.users.layla.id })));
  });

  it('prepares nothing more when the project is opened as well', async () => {
    l.setToday('2027-04-01');
    const opened = await l.api('layla').dates.prepare.mutate({ projectId: P });
    expect(opened.reports).toBe(0);
    await l.built.worker.sweepReports();
    await l.built.worker.drain();
    expect(await preparedDates()).toEqual({ '2027-03-11': 1, '2027-03-25': 1, '2027-04-08': 1 });
  });

  it('shows the 25 March report, never marked sent, as late in readiness from 26 March', async () => {
    expect(await reportsOnTime('2027-03-25')).toMatchObject({ status: 'ready', reason: 'reports_on_time', count: 1 });
    expect(await reportsOnTime('2027-03-26')).toMatchObject({ status: 'missing', reason: 'reports_unsent', count: 1 });
    // Everyone who sees readiness reads the same count.
    const omar = await l.api('omar').readiness.get.query({ projectId: P });
    if (!omar.visible) throw new Error('Readiness is not visible');
    expect(omar.lists.find((x) => x.stage === 'executing')!.items.find((i) => i.key === 'reportsOnTime')).toMatchObject({ status: 'missing', reason: 'reports_unsent', count: 1 });
    const list = await l.api('layla').reports.list.query({ projectId: P, view: 'drafts' });
    expect(list.reports.find((r) => r.occursOn === '2027-03-25')).toMatchObject({ late: true, status: 'draft' });
  });
});

describe('a rule whose confirming manager has left (section 12.9)', { timeout: 120_000 }, () => {
  it('is skipped by the sweep, shown to the managers, and prepared by the catch-up when the project is opened', async () => {
    l.setToday('2027-04-01');
    // Hana schedules the steering committee's row, then stops managing the project.
    const steering = (await l.api('hana').communication.items.query({ projectId: P })).items.find((i) => i.id === FIXTURE.message('steering'))!;
    await l.api('hana').communication.update.mutate({
      id: steering.id,
      version: steering.version,
      item: { what: steering.what, audiencePartyId: DEMO.partyClient, audienceGroup: null, purpose: null, frequency: steering.frequency, channel: null, ownerPersonId: steering.owner?.id ?? null, namedPersonIds: [], kind: 'report', language: 'en', obligationFactId: null, sharing: steering.sharing },
    });
    const { ruleId: hanaRule } = await l.api('hana').reports.schedule.mutate({
      itemId: steering.id,
      version: null,
      kind: 'steering_pack',
      audiencePartyId: DEMO.partyClient,
      language: 'both',
      templateId: null,
      every: { n: 1, unit: 'months' },
      firstOn: '2027-04-28',
      remindDays: 5,
    });
    await l.owner.query("update project_member set role = 'team' where project_id = $1 and user_id = $2", [P, DEMO.users.hana.id]);
    l.setToday('2027-04-25');
    await l.built.worker.sweepReports();
    await l.built.worker.drain();
    expect((await l.owner.query('select count(*)::int as n from outgoing where rule_id = $1', [hanaRule])).rows[0].n).toBe(0);
    const scheduled = await l.api('layla').reports.list.query({ projectId: P, view: 'scheduled' });
    expect(scheduled.rules.find((r) => r.id === hanaRule)).toMatchObject({ skipped: true, kind: 'steering_pack', next: '2027-04-28' });
    // Hana, no longer a manager, cannot reach the list; Layla opening the project prepares it as the catch-up.
    await expect(l.api('hana').reports.list.query({ projectId: P, view: 'scheduled' })).rejects.toSatisfy((e) => message(e) === 'notAllowed');
    const opened = await l.api('layla').dates.prepare.mutate({ projectId: P });
    expect(opened.reports).toBe(1);
    const pack = (await l.owner.query('select o.occurs_on::text as on, o.language::text as language, r.audience::text as audience, o.to_party_id from outgoing o join report r on r.outgoing_id = o.id where o.rule_id = $1', [hanaRule])).rows;
    expect(pack).toEqual([{ on: '2027-04-28', language: 'both', audience: 'client', to_party_id: DEMO.partyClient }]);
  });
});

describe('the status after a change to its evidence (section 9.5, item 4)', { timeout: 120_000 }, () => {
  it('finds the project of every route that changes the evidence, and of none of a report’s own routes', async () => {
    const db = createDb(l.pools.app);
    const who = { userId: DEMO.users.layla.id, orgId: DEMO.org };
    const first = async (table: string) => (await l.owner.query(`select id from ${table} where project_id = $1 order by id limit 1`, [P])).rows[0]!.id as string;
    const report = (await l.owner.query("select id from outgoing where project_id = $1 and kind = 'report' order by id limit 1", [P])).rows[0]!.id as string;
    // A charter drafted by hand: approving a plan document can save the Schedule's baseline.
    const charter = (await l.owner.query("insert into plan_document (id, org_id, project_id, kind, created_by) values (app.uuidv7(), $1, $2, 'charter', $3) returning id", [DEMO.org, P, DEMO.users.layla.id])).rows[0]!.id as string;
    await l.owner.query("insert into plan_version (id, org_id, project_id, document_id, number, content, summary, status, created_by) values (app.uuidv7(), $1, $2, $3, 1, $4, '{}', 'draft', $5)", [
      DEMO.org, P, charter, { language: 'en', sections: {} }, DEMO.users.layla.id,
    ]);
    const changes: [string, unknown][] = [
      ['reports.schedule', { itemId: FIXTURE.message('report') }],
      ['reports.confirmAgain', { id: ruleId, version: 1 }],
      ['reports.stopSchedule', { id: ruleId, version: 1 }],
      ['reading.review', { action: 'confirm', itemId: await first('contract_item'), version: 1 }],
      ['reading.setFinding', { findingId: await first('finding'), version: 1, status: 'resolved' }],
      ['plans.approve', { versionId: await first('plan_version'), rowVersion: 1 }],
    ];
    for (const [path, input] of changes) expect([path, await projectsTouched(db, who, path, input)]).toEqual([path, [P]]);
    for (const [path, input] of [
      ['reports.editFigure', { id: report, version: 1, key: 'status.word', value: null }],
      ['reports.approve', { id: report, version: 1, includeOnPurpose: true }],
      ['plans.editSection', { versionId: await first('plan_version'), rowVersion: 1 }],
    ] as [string, unknown][]) {
      expect([path, await projectsTouched(db, who, path, input)]).toEqual([path, []]);
    }
  });

  it('records the status when a report rule whose dates went by unsent is stopped, before anyone reads it', async () => {
    l.setToday('2027-04-25');
    const latest = async () => (await l.owner.query<{ reasons: { key: string; ids?: string[] }[] }>('select reasons from status_snapshot where project_id = $1 order by computed_at desc, id desc limit 1', [P])).rows[0]!.reasons;
    // The 25 March and 8 April reports went by unsent: our duty is missed.
    await l.api('layla').status.read.query({ projectId: P });
    expect((await latest()).find((r) => r.key === 'duty_missed')?.ids).toContain(ruleId);
    const rule = (await l.owner.query('select version from due_rule where id = $1', [ruleId])).rows[0]!.version as number;
    await l.api('layla').reports.stopSchedule.mutate({ id: ruleId, version: rule });
    // Nobody has read the status since; the change recorded it.
    expect((await latest()).find((r) => r.key === 'duty_missed')?.ids ?? []).not.toContain(ruleId);
    // Whoever still has its days open doesn't start them again unseen.
    await expect(
      l.api('layla').reports.schedule.mutate({ itemId: FIXTURE.message('report'), version: rule, kind: 'client_progress', audiencePartyId: DEMO.partyClient, language: 'en', templateId: null, every: { n: 2, unit: 'weeks' }, firstOn: '2027-03-11', remindDays: 5 }),
    ).rejects.toSatisfy((e) => message(e) === 'changedElsewhere');
  });

  it('counts a row’s days on when they are set again after a stop, so that whoever read the earlier ones is told of these', async () => {
    const versionOf = async (id: string) => (await l.owner.query('select version from due_rule where id = $1', [id])).rows[0]!.version as number;
    const days = { itemId: FIXTURE.message('report'), kind: 'client_progress', audiencePartyId: DEMO.partyClient, language: 'en', templateId: null, firstOn: '2027-05-13', remindDays: 5 } as const;
    const stopped = await versionOf(ruleId);
    const setAt = (version: number | null, weeks: number) => l.api('layla').reports.schedule.mutate({ ...days, version, every: { n: weeks, unit: 'weeks' } });
    const { ruleId: set } = await setAt(null, 4);
    expect(set).not.toBe(ruleId);
    const now = await versionOf(set);
    expect(now).toBeGreaterThan(stopped);
    // From a window that read the days before the stop nothing goes over the new ones unseen; from one that has read these it does.
    await expect(setAt(stopped - 1, 2)).rejects.toSatisfy((e) => message(e) === 'changedElsewhere');
    expect(await setAt(now, 2)).toMatchObject({ ruleId: set });
    await l.api('layla').reports.stopSchedule.mutate({ id: set, version: await versionOf(set) });
  });

  it('records the status again when deleted tasks are put back, though no one reads the trash they come from', async () => {
    const missed = async () => (await l.owner.query<{ reasons: { key: string; ids?: string[] }[] }>('select reasons from status_snapshot where project_id = $1 order by computed_at desc, id desc limit 1', [P])).rows[0]!.reasons.find((r) => r.key === 'contract_date_missed')?.ids ?? [];
    // Solution design accepted was due on 7 March 2027 and is not done or accepted.
    expect(await missed()).toContain(planId('m2'));
    const version = (await l.owner.query('select version from plan_task where id = $1', [planId('m2')])).rows[0]!.version as number;
    const { trashId } = await l.api('layla').plan.deleteTasks.mutate({ projectId: P, tasks: [{ taskId: planId('m2'), version }] });
    expect(await missed()).not.toContain(planId('m2'));
    await l.api('layla').plan.restoreTasks.mutate({ trashId });
    expect(await missed()).toContain(planId('m2'));
  });
});

describe('a report made by hand (section 12.9)', { timeout: 120_000 }, () => {
  const DAY = '2027-05-13';
  const layla = () => l.api('layla');
  const reports = () => layla().reports.list.query({ projectId: P, view: 'scheduled' });
  const waiting = async () => (await layla().reports.list.query({ projectId: P, view: 'drafts' })).reports;
  const send = async (id: string, sentOn = '2027-05-14') => {
    const page = await layla().reports.get.query({ projectId: P, id, locale: 'en' });
    if (page.view !== 'manager') throw new Error('Expected the managers’ page');
    const { version } = await layla().reports.approve.mutate({ id, version: page.version, includeOnPurpose: true });
    await layla().reportDelivery.markSent.mutate({ id, version, sentOn, share: [], recipients: [{ personId: DEMO.people.salma }] });
  };
  let set = '';

  beforeAll(async () => {
    // The reports that the days set before prepared are put away, and the row has days of its own again.
    for (const r of await waiting()) await layla().reports.cancel.mutate({ id: r.id, version: (await l.owner.query('select version from outgoing where id = $1', [r.id])).rows[0]!.version as number });
    l.setToday('2027-05-01');
    for (const rule of (await reports()).rules) await layla().reports.stopSchedule.mutate({ id: rule.id, version: rule.version });
    set = (await layla().reports.schedule.mutate({ itemId: FIXTURE.message('report'), version: null, kind: 'client_progress', audiencePartyId: DEMO.partyClient, language: 'en', templateId: null, every: { n: 2, unit: 'weeks' }, firstOn: '2027-04-29', remindDays: 5 })).ruleId;
  });

  it('stands on the day its rule had set for one, which needs no other, and answers it once it is sent', async () => {
    l.setToday('2027-05-14');
    expect((await reports()).rules.find((r) => r.id === set)).toMatchObject({ late: [DAY] });
    const { id } = await layla().reports.now.mutate({ projectId: P, kind: 'client_progress', language: 'en' });
    expect((await waiting()).find((r) => r.id === id)).toMatchObject({ ruleId: set, occursOn: DAY, late: true, period: { to: '2027-05-14' } });
    expect((await reports()).counts).toMatchObject({ late: 1 });
    // Nothing else is prepared for that day, by the worker or as the project is opened.
    await l.built.worker.sweepReports();
    await l.built.worker.drain();
    expect((await layla().dates.prepare.mutate({ projectId: P })).reports).toBe(0);
    await send(id);
    expect(await reports()).toMatchObject({ counts: { late: 0 }, rules: expect.arrayContaining([expect.objectContaining({ id: set, late: [] })]) });
    expect(await reportsOnTime('2027-05-14')).toMatchObject({ status: 'ready' });
  });

  it('answers the day though its rule had prepared one, which still waits and isn’t late, and no day before or after those it covers', async () => {
    const NEXT = '2027-05-27';
    l.setToday(NEXT);
    await l.built.worker.sweepReports();
    await l.built.worker.drain();
    l.setToday('2027-06-11');
    const own = (await waiting()).find((r) => r.ruleId === set && r.occursOn === NEXT)!;
    expect(own).toMatchObject({ late: true });
    const { id } = await layla().reports.create.mutate({ projectId: P, kind: 'client_progress', language: 'en' });
    // It is set to run to 9 June: 27 May is in it, and 10 June is not.
    const { version } = await layla().reports.get.query({ projectId: P, id, locale: 'en' }) as { version: number };
    await layla().reports.setUp.mutate({ id, version, period: { from: '2027-05-15', to: '2027-06-09' } });
    await send(id, '2027-06-11');
    expect((await waiting()).find((r) => r.id === own.id)).toMatchObject({ late: false, status: 'draft' });
    expect(await layla().reports.get.query({ projectId: P, id: own.id, locale: 'en' })).toMatchObject({ late: false });
    expect((await reports()).rules.find((r) => r.id === set)).toMatchObject({ late: ['2027-06-10'] });
  });

  describe('"Prepare it now" beside a day that is owed (section 12.2)', { timeout: 120_000 }, () => {
    const [EARLY, GIVEN, AWAY] = ['2027-06-24', '2027-07-08', '2027-07-22'] as const;
    const press = (on: string, ruleId = set) => layla().reports.prepare.mutate({ projectId: P, ruleId, on });
    const rule = async (id = set) => (await reports()).rules.find((r) => r.id === id)!;
    /** All that the plan itself prepares on a day: the worker's sweep, and opening the project. */
    const prepared = async (on: string) => {
      l.setToday(on);
      await l.built.worker.sweepReports();
      await l.built.worker.drain();
      await layla().dates.prepare.mutate({ projectId: P });
      return (await waiting()).filter((r) => r.ruleId === set);
    };

    it('makes the report of that day, long before the rule would, and the rule makes no other', async () => {
      l.setToday('2027-06-14');
      expect(await rule()).toMatchObject({ next: EARLY, nextReportId: null });
      const [{ id }, twice] = await Promise.all([press(EARLY), press(EARLY)]);
      expect(twice).toEqual({ id });
      expect((await waiting()).find((r) => r.id === id)).toMatchObject({ kind: 'client_progress', audience: 'client', ruleId: set, occursOn: EARLY, date: EARLY, late: false, period: { to: '2027-06-14' } });
      expect((await prepared('2027-06-21')).filter((r) => r.occursOn === EARLY).map((r) => r.id)).toEqual([id]);
      // Pressed from a page that was read before, it opens the same one, brought up to today.
      expect(await press(EARLY)).toEqual({ id });
      expect(await layla().reports.get.query({ projectId: P, id, locale: 'en' })).toMatchObject({ composedOn: '2027-06-21', date: EARLY, period: { to: '2027-06-21' } });
    });

    it('owes nothing more for a day once its report was given, also before that day', async () => {
      const { id } = await press(GIVEN);
      await send(id, '2027-06-21');
      const now = await rule();
      expect(now).toMatchObject({ next: EARLY });
      await send((await waiting()).find((r) => r.occursOn === EARLY)!.id, '2027-06-21');
      expect(await rule()).toMatchObject({ next: AWAY, nextPutAway: false });
      await expect(press(GIVEN)).rejects.toSatisfy((e) => message(e) === 'notOwed');
      await expect(press('2027-07-09')).rejects.toSatisfy((e) => message(e) === 'notOwed');
    });

    it('makes another for a day whose own was put away, which the plan doesn’t', async () => {
      const first = await press(AWAY);
      await layla().reports.cancel.mutate({ id: first.id, version: (await l.owner.query('select version from outgoing where id = $1', [first.id])).rows[0]!.version as number });
      expect(await rule()).toMatchObject({ next: AWAY, nextReportId: null, nextPutAway: true });
      expect((await prepared('2027-07-19')).filter((r) => r.occursOn === AWAY)).toEqual([]);
      const { id } = await press(AWAY);
      expect(id).not.toBe(first.id);
      expect((await waiting()).find((r) => r.id === id)).toMatchObject({ ruleId: set, occursOn: AWAY, period: { to: '2027-07-19' } });
      expect(await rule()).toMatchObject({ nextReportId: id, nextPutAway: false });
      expect(await press(AWAY)).toEqual({ id });
      await send(id, '2027-07-19');
      expect(await rule()).toMatchObject({ next: '2027-08-05' });
    });

    it('is for the readers that the plan names, and one of a milestone is that day’s too', async () => {
      const days = async (kind: 'steering_pack' | 'milestone_closure') => {
        const { version } = await rule();
        await layla().reports.schedule.mutate({ itemId: FIXTURE.message('report'), version, kind, audiencePartyId: DEMO.partyClient, language: 'ar', templateId: null, every: { n: 2, unit: 'weeks' }, firstOn: '2027-08-05', remindDays: 5 });
        return (await rule()).next!;
      };
      const on = await days('steering_pack');
      expect(await rule()).toMatchObject({ audience: 'client', party: 'Qamar Health Cluster' });
      const pack = await press(on);
      // By itself the steering pack is the sponsor's. Here the client's people get it.
      expect((await waiting()).find((r) => r.id === pack.id)).toMatchObject({ kind: 'steering_pack', audience: 'client', party: 'Qamar Health Cluster', occursOn: on });
      expect((await layla().reports.get.query({ projectId: P, id: pack.id, locale: 'en' })) as object).toMatchObject({ papers: [{ language: 'ar' }] });
      await send(pack.id, '2027-07-19');
      const next = await days('milestone_closure');
      // That one is the sponsor's, though the row names the client, and the page says so.
      expect(await rule()).toMatchObject({ audience: 'sponsor', party: null });
      const make = (kind: 'milestone_closure' | 'monthly') => layla().reports.create.mutate({ projectId: P, kind, language: 'en', owed: { ruleId: set, on: next } });
      await expect(make('monthly')).rejects.toSatisfy((e) => message(e) === 'notOwed');
      const { id } = await make('milestone_closure');
      expect((await waiting()).find((r) => r.id === id)).toMatchObject({ kind: 'milestone_closure', audience: 'sponsor', ruleId: set, occursOn: next });
    });

    it('is the managers’ to press', async () => {
      await expect(l.api('yousef').reports.prepare.mutate({ projectId: P, ruleId: set, on: '2027-08-19' })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    });
  });

  describe('the days that a report tells of (section 12.2)', { timeout: 120_000 }, () => {
    const [FIRST, SECOND, THIRD, FOURTH] = ['2027-08-12', '2027-08-26', '2027-09-09', '2027-09-23'] as const;
    const press = async (on: string) => (await layla().reports.prepare.mutate({ projectId: P, ruleId: set, on })).id;
    const paper = async (id: string) => {
      const page = await layla().reports.get.query({ projectId: P, id, locale: 'en' });
      if (page.view !== 'manager') throw new Error('Expected the managers’ page');
      return page;
    };
    /** What a report says of the milestone that is reached between the first two. */
    const reached = async (id: string) => (await paper(id)).papers[0]!.parts.flatMap((p) => ('rows' in p ? p.rows : [])).find((r) => r.id === planId('m3'))?.state?.text ?? null;
    const reach = async (status: 'done' | 'not_started') => {
      const { version } = (await l.owner.query<{ version: number }>('select version from plan_task where id = $1', [planId('m3')])).rows[0]!;
      await layla().tasks.updateProgress.mutate({ taskId: planId('m3'), version, status });
    };

    beforeAll(async () => {
      l.setToday('2027-07-28');
      for (const r of await waiting()) await layla().reports.cancel.mutate({ id: r.id, version: (await l.owner.query('select version from outgoing where id = $1', [r.id])).rows[0]!.version as number });
      for (const rule of (await reports()).rules) await layla().reports.stopSchedule.mutate({ id: rule.id, version: rule.version });
      set = (await layla().reports.schedule.mutate({ itemId: FIXTURE.message('report'), version: null, kind: 'client_progress', audiencePartyId: DEMO.partyClient, language: 'en', templateId: null, every: { n: 2, unit: 'weeks' }, firstOn: FIRST, remindDays: 5 })).ruleId;
    });

    it('end on the day its facts are of: given ahead of its day, it leaves what comes after to the next one', async () => {
      const first = await press(FIRST);
      expect(await paper(first)).toMatchObject({ title: 'Client progress report, 12 August 2027', occursOn: FIRST, date: FIRST, composedOn: '2027-07-28', period: { to: '2027-07-28' } });
      await send(first, '2027-07-28');
      const given = await paper(first);
      // Between that day and the one it was for.
      l.setToday('2027-08-05');
      await reach('done');
      l.setToday('2027-08-23');
      await l.built.worker.sweepReports();
      await l.built.worker.drain();
      const second = (await waiting()).find((r) => r.ruleId === set && r.occursOn === SECOND)!;
      expect(second.period).toEqual({ from: '2027-07-29', to: '2027-08-23' });
      expect(await reached(second.id)).toMatch(/^Done/);
      expect(await paper(first)).toMatchObject({ period: given.period, papers: given.papers });
      expect(await reached(first)).toBe('Not done yet');
    });

    it('go on with its facts while it is a draft, up to its own day, and stay once it was given', async () => {
      const id = (await waiting()).find((r) => r.occursOn === SECOND)!.id;
      l.setToday(SECOND);
      expect(await press(SECOND)).toBe(id);
      expect(await paper(id)).toMatchObject({ title: 'Client progress report, 26 August 2027', composedOn: SECOND, period: { from: '2027-07-29', to: SECOND } });
      // A day later it still ends on its own.
      l.setToday('2027-08-27');
      await layla().reports.composeAgain.mutate({ id, version: (await paper(id)).version });
      expect(await paper(id)).toMatchObject({ composedOn: '2027-08-27', period: { from: '2027-07-29', to: SECOND } });
      await send(id, '2027-08-27');
      l.setToday('2027-08-28');
      expect((await paper(id)).period).toEqual({ from: '2027-07-29', to: SECOND });
      expect((await paper(await press(THIRD))).period).toEqual({ from: '2027-08-27', to: '2027-08-28' });
    });

    it('begin again after one that is given while it waits, unless somebody chose its first day', async () => {
      l.setToday('2027-08-30');
      const [third, fourth] = [await press(THIRD), await press(FOURTH)];
      // Nobody was given the third yet, so the fourth tells of its days as well.
      expect((await paper(fourth)).period).toEqual({ from: '2027-08-27', to: '2027-08-30' });
      await send(third, '2027-08-30');
      expect((await paper(fourth)).period).toEqual({ from: '2027-08-30', to: '2027-08-30' });
      l.setToday('2027-09-02');
      expect(await press(FOURTH)).toBe(fourth);
      expect((await paper(fourth)).period).toEqual({ from: '2027-08-31', to: '2027-09-02' });
      const choose = async (from: string) => layla().reports.setUp.mutate({ id: fourth, version: (await paper(fourth)).version, period: { from, to: '2027-09-02' } });
      await choose('2027-08-04');
      l.setToday('2027-09-03');
      await press(FOURTH);
      expect((await paper(fourth)).period).toEqual({ from: '2027-08-04', to: '2027-09-03' });
      // The day it would begin on by itself is no choice any more.
      await layla().reports.setUp.mutate({ id: fourth, version: (await paper(fourth)).version, period: { from: '2027-08-31', to: '2027-09-03' } });
      const { id } = await layla().reports.create.mutate({ projectId: P, kind: 'client_progress', language: 'en' });
      await send(id, '2027-09-03');
      expect((await paper(fourth)).period).toEqual({ from: '2027-09-03', to: '2027-09-03' });
    });

    it('leave no gap after one that was given ahead of its day while a period still ran to that day, and that one stays as it was given', async () => {
      const id = await press(FOURTH);
      await send(id, '2027-09-03');
      for (const on of ['disable', 'enable'] as const) {
        await l.owner.query(`alter table outgoing ${on} trigger user`);
        if (on === 'disable') await l.owner.query(`update outgoing set period_to = $2::date, content = jsonb_set(content, '{period,to}', to_jsonb($2::date::text)) where id = $1`, [id, FOURTH]);
      }
      l.setToday('2027-09-27');
      const { id: next } = await layla().reports.create.mutate({ projectId: P, kind: 'client_progress', language: 'en' });
      expect((await paper(next)).period).toEqual({ from: '2027-09-04', to: '2027-09-27' });
      expect((await paper(id)).period.to).toBe(FOURTH);
      await layla().reports.cancel.mutate({ id: next, version: (await paper(next)).version });
    });

    it('run from the project’s start for a milestone or the whole project, and the sponsor’s one page says what changed since the last', async () => {
      const made = async (kind: 'milestone_closure' | 'sponsor_summary') => (await layla().reports.create.mutate({ projectId: P, kind, language: 'en' })).id;
      const given = async (id: string) => {
        const { version } = await layla().reports.approve.mutate({ id, version: (await paper(id)).version, includeOnPurpose: true });
        await layla().reportDelivery.markSent.mutate({ id, version, sentOn: '2027-09-27', share: [], recipients: [(await layla().reportDelivery.sendOptions.query({ id })).recipients[0]!.pick] });
      };
      const [closure, page] = [await made('milestone_closure'), await made('sponsor_summary')];
      const changed = async (id: string) => (await paper(id)).papers[0]!.parts.find((p) => p.blocks.includes('changed_since')) ?? null;
      expect(await changed(page)).toBeNull();
      await given(closure);
      await given(page);
      await reach('not_started');
      l.setToday('2027-09-30');
      await reach('done');
      l.setToday('2027-10-04');
      expect((await paper(await made('milestone_closure'))).period).toEqual({ from: (await paper(closure)).period.from, to: '2027-10-04' });
      const next = await made('sponsor_summary');
      expect((await paper(next)).period).toEqual({ from: '2027-10-04', to: '2027-10-04' });
      expect(await changed(next)).toMatchObject({ kind: 'rows', rows: [{ id: planId('m3') }] });
      await reach('not_started');
    });
  });
});
