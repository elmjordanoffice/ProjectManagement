/**
 * Gap checks on the server (docs/spaces-and-registers.md section 7, journey R2): what the checks find
 * in the confirmed registers of the HAND-WRITTEN database fixture (packages/db/test/registers-fixture.ts),
 * grouped as the screens show them; a dismissal needs a reason, is kept with a fingerprint, and comes
 * back showing its reason when the facts change; "Dismiss all" keeps one dismissal per entry; a date
 * passed cannot be dismissed; and only the managers see any of it.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { groupGaps } from '@almodeer/domain';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { FIXTURE, OBSERVER, addObserver, insertRegisterFixture } from '../../../packages/db/test/registers-fixture';
import { roleUrl } from '../../../packages/db/scripts/env';
import { planId } from '../../../packages/db/seed/plan';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { baseEnv, client as clientFor, code, signIn } from './helpers';

const TODAY = '2027-03-10';
const P = DEMO.project;
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;

const WHO = ['layla', 'hana', 'yousef', 'omar', 'salma', 'observer'] as const;
type Who = (typeof WHO)[number];
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who]);

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await addObserver(owner);
  await insertRegisterFixture(owner);
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY }), pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  for (const who of WHO) cookies[who] = await signIn(built.app, who === 'observer' ? OBSERVER.email : DEMO.users[who].email);
}, 90_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

const list = () => api('layla').gaps.list.query({ projectId: P });
const subjects = (items: { check: string; subject: string }[], check: string) => items.filter((i) => i.check === check).map((i) => i.subject);

describe('what the checks find', () => {
  it('reads the confirmed registers on the project’s date, every finding worded from what it names', async () => {
    const { today, open, dismissed } = await list();
    expect(today).toBe(TODAY);
    expect(dismissed).toEqual([]);
    expect(open.map((o) => [o.check, o.variant, o.params.title ?? o.params.name])).toEqual([
      ['assumption_unconfirmed', 'late', 'The client names its sponsor and single point of contact on time.'],
      ['assumption_unconfirmed', 'late', 'Test environments of the hospital information system are available when integration starts.'],
      ['assumption_unconfirmed', 'none', 'Annex A, once found, matches the scope in the agreement.'],
      ['entry_without_owner', 'dependency', 'The client’s written approval of the hosting company.'],
      ['party_not_reached', null, 'Bayan Hosting'],
      ['dependency_overdue', null, 'The interface specification of the hospital information system.'],
    ]);
    // The dismissal the fixture holds saw other facts: the check is open, and shows the earlier reason.
    expect(open.find((o) => o.subject === `entry:${FIXTURE.assumption('annex')}`)!.earlier).toMatchObject({ reason: 'Annex A is being chased through the open question to Qamar.', by: 'Layla Haddad' });
    // A draft raises nothing, and a date passed cannot be dismissed.
    expect(open.some((o) => o.subject === `entry:${FIXTURE.draftAssumption}`)).toBe(false);
    expect(open.find((o) => o.check === 'dependency_overdue')).toMatchObject({ dismissible: false, params: { date: '2027-01-25' } });
    // Grouped as Plan's home shows them: the three assumptions are one line.
    expect(groupGaps(open).map((g) => [g.key, g.items.length])).toEqual([
      ['assumption_unconfirmed', 3],
      ['entry_without_owner:dependency', 1],
      ['party_not_reached', 1],
      ['dependency_overdue', 1],
    ]);
  });

  it('gives the risks with no review date that Health gives, and asks whether an assumption held once its work is done', async () => {
    const layla = api('layla');
    const risks = [FIXTURE.risk('integration'), FIXTURE.risk('testing')];
    await owner.query('update register_entry set review_on = null where id = any($1)', [risks]);
    const undated = (await list()).open.filter((o) => o.check === 'entry_without_date').map((o) => o.subject).sort();
    expect(undated).toEqual(risks.map((id) => `entry:${id}`).sort());
    const ring = (await layla.status.health.query({ projectId: P })).rings.find((r) => r.domain === 'risk')!;
    const lacking = ring.checks.find((c) => c.key === 'risks_incomplete')!.items.filter((i) => i.lacks?.includes('review_date'));
    expect(lacking.map((i) => `entry:${i.id}`).sort()).toEqual(undated);
    await owner.query("update register_entry set review_on = '2027-03-15' where id = any($1)", [risks]);

    // The task that rests on the sponsor assumption is done, so nothing about it is late; the environments’ task is not.
    const rests = async (task: string, key: string) =>
      (
        await owner.query(
          `insert into record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by)
           values (app.uuidv7(), $1, $2, 'plan_task', $3, 'register_entry', $4, 'depends_on', (select id from app_user where email = $5)) returning id`,
          [DEMO.org, P, planId(task), FIXTURE.assumption(key), DEMO.users.layla.email],
        )
      ).rows[0].id as string;
    const links = [await rests('sponsor', 'sponsor'), await rests('his', 'environments')];
    const { entries } = await layla.registers.entries.query({ projectId: P, view: 'assumptions' });
    const read = (key: string) => {
      const e = entries.find((x) => x.id === FIXTURE.assumption(key))!;
      return { late: e.pastItsDate, asks: e.asksIfHeld, status: e.status };
    };
    expect(read('sponsor')).toEqual({ late: false, asks: true, status: 'open' });
    expect(read('environments')).toEqual({ late: true, asks: false, status: 'open' });
    expect(read('data')).toEqual({ late: false, asks: false, status: 'open' });
    const open = (await list()).open.filter((o) => o.check === 'assumption_unconfirmed');
    expect(open.map((o) => [o.subject, o.variant])).toEqual([
      [`entry:${FIXTURE.assumption('sponsor')}`, 'work_done'],
      [`entry:${FIXTURE.assumption('environments')}`, 'late'],
      [`entry:${FIXTURE.assumption('annex')}`, 'none'],
    ]);
    expect(groupGaps(open).map((g) => [g.key, g.items.length])).toEqual([
      ['assumption_unconfirmed:work_done', 1],
      ['assumption_unconfirmed', 2],
    ]);
    await owner.query('delete from record_link where id = any($1)', [links]);
  });

  it('shows the managers alone', async () => {
    expect((await api('hana').gaps.list.query({ projectId: P })).open.length).toBe(6);
    for (const who of ['yousef', 'omar', 'salma', 'observer'] as const) {
      await expect(api(who).gaps.list.query({ projectId: P })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
      await expect(api(who).gaps.dismiss.mutate({ projectId: P, items: [{ check: 'party_not_reached', key: 'x' }], reason: 'No.' })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    }
  });

  it('raises a check when a fact changes and clears it when it is fixed', async () => {
    const hosting = (await api('layla').registers.entries.query({ projectId: P, view: 'risks' })).entries.find((e) => e.id === FIXTURE.risk('integration'))!;
    const input = (owner: string | null) => ({
      title: hosting.title,
      description: hosting.description,
      ownerPersonId: owner,
      namedPersonIds: [],
      reviewOn: hosting.reviewOn,
      sharing: hosting.sharing,
    });
    const { version } = await api('layla').registers.correct.mutate({ entryId: hosting.id, version: hosting.version, entry: input(null), fields: hosting.fields, status: 'open', closedOn: null });
    expect(subjects((await list()).open, 'risk_without_owner')).toEqual([`entry:${hosting.id}`]);
    await api('layla').registers.correct.mutate({ entryId: hosting.id, version, entry: input(DEMO.people.sami), fields: hosting.fields, status: 'open', closedOn: null });
    expect(subjects((await list()).open, 'risk_without_owner')).toEqual([]);
  });
});

describe('dismissing', () => {
  it('needs a reason, holds while the facts are the same, and comes back with its reason when they change', async () => {
    const annex = (await list()).open.find((o) => o.subject === `entry:${FIXTURE.assumption('annex')}`)!;
    await expect(api('hana').gaps.dismiss.mutate({ projectId: P, items: [{ check: 'assumption_unconfirmed', key: annex.key }], reason: '  ' })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    const reason = 'Annex A is being chased through the open question to Qamar.';
    expect(await api('hana').gaps.dismiss.mutate({ projectId: P, items: [{ check: 'assumption_unconfirmed', key: annex.key }], reason })).toEqual({ dismissed: 1 });
    let now = await list();
    expect(now.open.some((o) => o.key === annex.key)).toBe(false);
    expect(now.dismissed.find((d) => d.key === annex.key)!.answer).toMatchObject({ reason, by: 'Hana Aziz' });
    // A verify-by date that has already passed: the facts the check saw changed, so it returns, showing the reason.
    await owner.query(`update register_entry set fields = jsonb_set(fields, '{confirmBy}', '"2027-03-05"') where id = $1`, [FIXTURE.assumption('annex')]);
    now = await list();
    expect(now.open.find((o) => o.key === annex.key)).toMatchObject({ variant: 'late', params: { date: '2027-03-05' }, earlier: { reason } });
    expect(now.dismissed.some((d) => d.key === annex.key)).toBe(false);
  });

  it('"Dismiss all" takes one reason and keeps one dismissal per entry left ticked, each with its own fingerprint', async () => {
    const group = (await list()).open.filter((o) => o.check === 'assumption_unconfirmed');
    expect(group).toHaveLength(3);
    const ticked = group.slice(0, 2);
    const reason = 'Both are being settled with the client this week.';
    expect(await api('layla').gaps.dismiss.mutate({ projectId: P, items: ticked.map((o) => ({ check: o.check as 'assumption_unconfirmed', key: o.key })), reason })).toEqual({ dismissed: 2 });
    const now = await list();
    expect(now.dismissed.filter((d) => d.answer.reason === reason).map((d) => d.key).sort()).toEqual(ticked.map((o) => o.key).sort());
    // The one left unticked stays open.
    expect(now.open.filter((o) => o.check === 'assumption_unconfirmed').map((o) => o.key)).toEqual([group[2]!.key]);
    const prints = (await owner.query('select fingerprint from gap_check_answer where project_id = $1 and reason = $2', [P, reason])).rows.map((r) => r.fingerprint);
    expect(new Set(prints).size).toBe(2);
  });

  it('cannot dismiss a date that has passed, and either manager reopens a dismissal', async () => {
    const overdue = (await list()).open.find((o) => o.check === 'dependency_overdue')!;
    expect(await api('layla').gaps.dismiss.mutate({ projectId: P, items: [{ check: 'entry_without_date', key: overdue.key }], reason: 'Not a gap.' })).toEqual({ dismissed: 0 });
    const party = (await list()).open.find((o) => o.check === 'party_not_reached')!;
    await api('layla').gaps.dismiss.mutate({ projectId: P, items: [{ check: 'party_not_reached', key: party.key }], reason: 'Bayan hears from us through the hosting calls.' });
    expect((await list()).dismissed.some((d) => d.key === party.key)).toBe(true);
    expect(await api('hana').gaps.reopen.mutate({ projectId: P, check: 'party_not_reached', key: party.key })).toEqual({ reopened: 1 });
    expect((await list()).open.some((o) => o.key === party.key)).toBe(true);
  });
});
