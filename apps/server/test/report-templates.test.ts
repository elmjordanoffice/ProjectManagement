/**
 * An organisation's report template retired while reports are scheduled with it (docs/reports-and-sponsor.md section 12.6;
 * docs/architecture.md section 4.2). Maha Qasim, the admin, replaces a template and then removes the one that took its place,
 * while two rows of the communication plan are scheduled with it and a draft waits: the rows and the draft follow what took its
 * place, or Almodeer's own layout; the draft is approved, the next reports are prepared, and so is one approved with it and
 * reopened. What a manager's opening prepares holds one item failing apart from the others: the payment request, the other
 * report and the slip decision are kept. The contract is read with the HAND-WRITTEN end-to-end answers, never model output.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { FIXTURE, insertRegisterFixture } from '../../../packages/db/test/registers-fixture';
import { planId } from '../../../packages/db/seed/plan';
import { roleUrl } from '../../../packages/db/scripts/env';
import { TEST_DB } from '../../../packages/db/test/harness';
import { baseEnv, message, signIn } from './helpers';
import { confirmContract, instalment, P, readAndConfirm, startLiving, stopLiving, type Living } from './living-setup';

const FILE = new Uint8Array(readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../e2e/fixtures/templates/sarab-report.docx')));
const ROWS = { report: FIXTURE.message('report'), steering: FIXTURE.message('steering') };

let l: Living;
let maha = '';
const rules = { report: '', steering: '' };

/** Maha uploads the Word template, in place of another when one is named, and has its id. */
async function upload(replaces?: string): Promise<string> {
  const form = new FormData();
  form.append('file', new File([FILE], 'sarab-report.docx'));
  form.append('language', 'en');
  if (replaces) form.append('replaces', replaces);
  const res = await l.built.app.fetch(new Request('http://localhost:8787/api/organisation/templates', { method: 'POST', body: form, headers: { cookie: maha, 'x-almodeer-org': DEMO.org, origin: baseEnv.APP_ORIGIN } }));
  expect(res.status).toBe(201);
  return ((await res.json()) as { id: string }).id;
}

async function remove(id: string): Promise<void> {
  const { version } = (await l.api('maha').organisation.settings.query()).templates.find((t) => t.id === id)!;
  await l.api('maha').organisation.removeTemplate.mutate({ id, version });
}

/** Schedules a row of the communication plan with a template. */
async function schedule(row: 'report' | 'steering', templateId: string | null) {
  const days = (await l.api('layla').reports.rules.query({ projectId: P })).rules.find((r) => r.itemId === ROWS[row]);
  const { ruleId } = await l.api('layla').reports.schedule.mutate({
    itemId: ROWS[row], version: days?.version ?? null, kind: row === 'report' ? 'client_progress' : 'steering_pack', audiencePartyId: DEMO.partyClient, language: 'en', templateId,
    every: row === 'report' ? { n: 2, unit: 'weeks' } : { n: 1, unit: 'months' }, firstOn: row === 'report' ? '2027-03-11' : '2027-04-07', remindDays: 5,
  });
  rules[row] = ruleId;
}

/** The template each row is scheduled with, as "Schedule this row" is given it. */
async function scheduledWith() {
  const { rules: all } = await l.api('layla').reports.rules.query({ projectId: P });
  return Object.fromEntries((['report', 'steering'] as const).map((row) => [row, all.find((r) => r.itemId === ROWS[row])!.templateId]));
}

/** The worker's sweep and what it queues, on a day. */
async function sweep(day: string) {
  l.setToday(day);
  await l.built.worker.sweepReports();
  await l.built.worker.drain();
}

const reportOn = async (row: 'report' | 'steering', on: string) =>
  (await l.owner.query<{ id: string; status: string; template: string | null }>('select o.id, o.status::text as status, r.template_id as template from outgoing o join report r on r.outgoing_id = o.id where o.rule_id = $1 and o.occurs_on = $2', [rules[row], on])).rows[0];

async function approve(id: string): Promise<number> {
  const page = await l.api('layla').reports.get.query({ projectId: P, id, locale: 'en' });
  if (page.view !== 'manager') throw new Error('Expected the managers’ page');
  return (await l.api('layla').reports.approve.mutate({ id, version: page.version, includeOnPurpose: true })).version;
}

beforeAll(async () => {
  l = await startLiving();
  await insertRegisterFixture(l.owner);
  l.setToday('2027-03-01');
  await readAndConfirm(l);
  maha = await signIn(l.built.app, DEMO.users.maha.email);
  for (const id of Object.values(ROWS)) {
    const { version, what, frequency, owner, sharing } = (await l.api('layla').communication.items.query({ projectId: P })).items.find((i) => i.id === id)!;
    await l.api('layla').communication.update.mutate({
      id, version, item: { what, audiencePartyId: DEMO.partyClient, audienceGroup: null, purpose: null, frequency, channel: null, ownerPersonId: owner?.id ?? null, namedPersonIds: [], kind: 'report', language: 'en', obligationFactId: null, sharing },
    });
  }
}, 180_000);

afterAll(() => stopLiving(l));

describe('a template retired while reports are scheduled with it', { timeout: 120_000 }, () => {
  let first = '';
  let second = '';

  it('gives what is scheduled with it and the draft that waits to the one that takes its place, and the draft is approved', async () => {
    first = await upload();
    await schedule('report', first);
    await schedule('steering', first);
    await sweep('2027-03-08');
    const draft = (await reportOn('report', '2027-03-11'))!;
    expect(draft).toMatchObject({ status: 'draft', template: first });

    second = await upload(first);
    expect(await scheduledWith()).toEqual({ report: second, steering: second });
    expect(await reportOn('report', '2027-03-11')).toMatchObject({ status: 'draft', template: second });
    await approve(draft.id);
    await sweep('2027-03-22');
    expect(await reportOn('report', '2027-03-25')).toMatchObject({ status: 'draft', template: second });
  });

  it('leaves them Almodeer’s own layout when it is removed: the draft is approved, the next report is prepared, and one approved with it is reopened and approved again', async () => {
    await remove(second);
    expect(await scheduledWith()).toEqual({ report: null, steering: null });
    const waiting = (await reportOn('report', '2027-03-25'))!;
    expect(waiting).toMatchObject({ status: 'draft', template: null });
    await approve(waiting.id);
    await sweep('2027-04-02');
    expect([await reportOn('report', '2027-04-08'), await reportOn('steering', '2027-04-07')]).toMatchObject([{ status: 'draft', template: null }, { status: 'draft', template: null }]);
    const jobs = (await l.owner.query("select status::text as status, last_error from job where kind = 'prepare_report'")).rows;
    expect(jobs).toEqual(jobs.map(() => ({ status: 'done', last_error: null })));

    // The 11 March report was approved with the second one, and keeps what it was approved with until it is reopened.
    const { id } = (await reportOn('report', '2027-03-11'))!;
    expect(await reportOn('report', '2027-03-11')).toMatchObject({ status: 'approved', template: second });
    const { version } = (await l.owner.query('select version from outgoing where id = $1', [id])).rows[0];
    await l.api('layla').reports.reopen.mutate({ id, version });
    expect(await reportOn('report', '2027-03-11')).toMatchObject({ status: 'draft', template: null });
    await approve(id);
  });

  it('gives a report reopened after its template was replaced the one in its place now, and a row never the retired one again', async () => {
    const old = await upload();
    await schedule('report', old);
    await sweep('2027-04-19');
    const { id } = (await reportOn('report', '2027-04-22'))!;
    const version = await approve(id);
    const now = await upload(await upload(old));
    expect(await reportOn('report', '2027-04-22')).toMatchObject({ status: 'approved', template: old });
    await l.api('layla').reports.reopen.mutate({ id, version });
    expect(await reportOn('report', '2027-04-22')).toMatchObject({ status: 'draft', template: now });
    expect((await scheduledWith()).report).toBe(now);
    await expect(schedule('report', old)).rejects.toSatisfy((e) => message(e) === 'templateRetired');
    await remove(now);
  });
});

describe('a row scheduled with a template at the moment it is removed', { timeout: 120_000 }, () => {
  it('waits for the removal and is refused, so no row is left with the retired one', async () => {
    const going = await upload();
    const removing = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
    await removing.connect();
    try {
      await removing.query('begin');
      await removing.query("update report_template set status = 'retired' where id = $1", [going]);
      const said = schedule('report', going).then(() => 'scheduled', message);
      for (let i = 0; i < 200 && !(await removing.query('select 1 from pg_locks where not granted')).rows.length; i++) await new Promise((resolve) => setTimeout(resolve, 25));
      await removing.query('commit');
      expect(await said).toBe('templateRetired');
    } finally {
      await removing.end();
    }
    expect((await scheduledWith()).report).toBeNull();
  });
});

describe('what a manager’s opening prepares', { timeout: 120_000 }, () => {
  it('keeps the payment request, the other report and the slip decision when one report can’t be prepared, and prepares that one when it can', async () => {
    // The client accepted a milestone in the app, which owes a payment request, and Yousef says that the next one will miss.
    await confirmContract(l);
    const delivered = await l.api('hana').acceptance.deliver.mutate({ taskId: planId('m2'), deliveredOn: '2027-04-19', reviewRuleId: null, payFactId: (await instalment(l, 'Acceptance of the solution design document')).id });
    const { version } = await l.api('layla').acceptance.share.mutate({ id: delivered.id, version: delivered.version });
    await l.api('salma').acceptance.answer.mutate({ projectId: P, id: delivered.id, version, accept: true, note: null });
    await l.api('yousef').commitments.checkIn.mutate({ projectId: P, taskId: planId('m3'), personId: DEMO.people.yousef, confidence: 'will_miss' });
    l.setToday('2027-05-03');
    await l.owner.query(`create function app.refused_in_a_test() returns trigger language plpgsql as $$ begin raise exception 'refused in a test'; end $$;
      create trigger refused_in_a_test before insert on report for each row when (new.communication_item_id = '${ROWS.report}') execute function app.refused_in_a_test()`);
    try {
      expect(await l.api('layla').dates.prepare.mutate({ projectId: P })).toMatchObject({ composed: 1, reports: 1, slips: 1 });
    } finally {
      await l.owner.query('drop trigger refused_in_a_test on report; drop function app.refused_in_a_test()');
    }
    expect([await reportOn('report', '2027-05-06'), await reportOn('steering', '2027-05-07')]).toMatchObject([undefined, { status: 'draft' }]);
    expect(await l.api('layla').dates.prepare.mutate({ projectId: P })).toMatchObject({ composed: 0, reports: 1, slips: 0 });
  });

  it('is prepared without its template where a row still holds one that was retired', async () => {
    const template = await upload();
    await remove(template);
    // No route leaves a row so any more; a copy from before did.
    await l.owner.query('alter table communication_item disable trigger communication_item_template');
    try {
      await l.owner.query('update communication_item set template_id = $1 where id = $2', [template, ROWS.report]);
    } finally {
      await l.owner.query('alter table communication_item enable trigger communication_item_template');
    }
    l.setToday('2027-05-17');
    expect(await l.api('layla').dates.prepare.mutate({ projectId: P })).toMatchObject({ reports: 1 });
    expect(await reportOn('report', '2027-05-20')).toMatchObject({ status: 'draft', template: null });
    expect((await scheduledWith()).report).toBeNull();
  });
});
