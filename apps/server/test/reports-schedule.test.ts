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
import { DEMO } from '@almodeer/db';
import { FIXTURE, insertRegisterFixture } from '../../../packages/db/test/registers-fixture';
import { message } from './helpers';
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
