/**
 * Benefits after go-live at the database (migration 0109; docs/closure-and-portfolio.md sections 5, 8 and
 * 10.3; decisions E118 to E124), by direct SQL as the app role, signed in as each role of the demo
 * project: how a benefit is measured, set by the managers alone and kept by every other write; values,
 * imports and verdicts read as their benefit is read, and written only through the definer functions, by
 * the benefit's owner (the sponsor among them, E123) and the managers; the rules of a value and a
 * verdict; and, on an archived project, values, imports and verdicts still written while the benefit,
 * its measure and every other record stay read-only, `benefit_value`, `benefit_import` and
 * `benefit_verdict` being the only exemptions this step adds. And, for Phase 5's join (E130; journey
 * U2), `app.portfolio_benefits` counts each state by the rules of packages/domain/src/benefits.ts: the
 * two are held equal on every state a benefit can be in.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BENEFIT_STATES, MEASURE_FIELDS, benefitState, measureOf, measureReady, stateCounts, type BenefitStateKey, type BenefitValue, type BenefitVerdict } from '@almodeer/domain';
import { roleUrl } from '../scripts/env';
import { planId } from '../seed/plan';
import { Conn, DEMO, TEST_DB, U, prepareTestDatabase, type Query } from './harness';
import { FIXTURE, OBSERVER, addObserver, insertRegisterFixture } from './registers-fixture';
import { TEAM_BENEFIT, insertTeamBenefit } from './benefits-fixture';

let app: Conn;
let owner: Conn;

const ORG = DEMO.org;
const P = DEMO.project;
const TODAY = '2027-03-10';
/** Omar Saleh, the sponsor, owns B1 and B2; Yousef Karim, a team member, owns B3. */
const B1 = FIXTURE.benefit(1);
const B2 = FIXTURE.benefit(2);
const B3 = TEAM_BENEFIT;
const SHA = 'b'.repeat(64);

beforeAll(async () => {
  await prepareTestDatabase();
  const c = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await c.connect();
  try {
    await addObserver(c);
    await insertRegisterFixture(c);
    await insertTeamBenefit(c);
  } finally {
    await c.end();
  }
  app = await Conn.open('app');
  owner = await Conn.open('owner');
  // B1 and B3 measured each month from 1 January 2027, higher is better; B2 from go-live, which is not done.
  await app.commitAs(U.layla.id, ORG, async (q) => {
    await today(q);
    for (const [id, target] of [[B1, 60], [B3, 400]] as const) {
      await q('select app.set_benefit_measure($1, $2, $3)', [
        id,
        await version(q, id),
        { unit: '%', better: 'up', decimals: 0, targetValue: target, measureFrom: { date: '2027-01-01' }, every: 'month', valuesFrom: 'The portal’s monthly report' },
      ]);
    }
    await q('select app.set_benefit_measure($1, $2, $3)', [B2, await version(q, B2), { unit: 'requests', better: 'up', decimals: 1, every: 'month' }]);
  });
}, 60_000);

afterAll(async () => {
  await app?.close();
  await owner?.close();
});

const today = (q: Query, day = TODAY) => q("select set_config('app.today', $1, true)", [day]);
const version = async (q: Query, id: string) => (await q('select version from register_entry where id = $1', [id]))[0]!.version as number;
const count = async (q: Query, text: string, params?: unknown[]) => Number((await q(text, params))[0]!.n);

/** Runs a statement in a savepoint and gives the error's message, or 'ok'. */
async function attempt(q: Query, text: string, params?: unknown[]): Promise<string> {
  await q('savepoint attempt');
  try {
    await q(text, params);
    await q('release savepoint attempt');
    return 'ok';
  } catch (e) {
    await q('rollback to savepoint attempt');
    return (e as Error).message;
  }
}

const record = (q: Query, id: string, forDate: string, value: number | string, extra: { kind?: string; replaces?: string | null; reason?: string | null; from?: string | null } = {}) =>
  attempt(q, 'select app.record_benefit_value($1, $2, $3, $4, $5, null, null, $6, $7)', [id, extra.kind ?? 'value', forDate, value, extra.from ?? null, extra.replaces ?? null, extra.reason ?? null]);
/** The import of February's value, as the owner reads it. */
const anImport = async () => (await owner.as(null, null, (q) => q('select id from benefit_import where project_id = $1 limit 1', [P])))[0]!.id as string;
const verdict = (q: Query, id: string, v: string, reason: string | null = null) => attempt(q, 'select app.record_benefit_verdict($1, $2, $3)', [id, v, reason]);

/** Every role of the demo organisation that is not a manager of the demo project. */
const READERS = {
  sponsor: U.omar,
  team: U.yousef,
  client: U.salma,
  vendor: U.rami,
  observer: { id: OBSERVER.id, name: OBSERVER.name },
  owner: U.faris,
  admin: U.maha,
  portfolioLead: U.noura,
};

describe('how a benefit is measured', () => {
  it('is set by the managers alone, each field with who set it and on which of the project’s days', async () => {
    await app.as(U.hana.id, ORG, async (q) => {
      await today(q, '2027-03-12');
      await q('select app.set_benefit_measure($1, $2, $3)', [B1, await version(q, B1), { valuesFrom: 'The portal’s analytics export' }]);
      const f = (await q('select fields from register_entry where id = $1', [B1]))[0]!.fields as Record<string, unknown>;
      expect(f.valuesFrom).toBe('The portal’s analytics export');
      expect(f.measureSet).toMatchObject({ unit: { on: TODAY, by: U.layla.id }, valuesFrom: { on: '2027-03-12', by: U.hana.id } });
      // A null clears a field and who set it.
      await q('select app.set_benefit_measure($1, $2, $3)', [B1, await version(q, B1), { valuesFrom: null }]);
      const g = (await q('select fields from register_entry where id = $1', [B1]))[0]!.fields as Record<string, unknown>;
      expect(['valuesFrom' in g, 'valuesFrom' in (g.measureSet as object)]).toEqual([false, false]);
    });
    for (const [role, who] of Object.entries(READERS)) {
      await app.as(who.id, ORG, async (q) => {
        await today(q);
        expect([role, await attempt(q, 'select app.set_benefit_measure($1, 1, $2)', [B1, { unit: 'x' }])]).toEqual([role, 'entry not found']);
      });
    }
  });

  it('refuses a field out of its shape, a milestone that is not one, and an old version', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      await today(q);
      const v = await version(q, B1);
      expect(await attempt(q, 'select app.set_benefit_measure($1, $2, $3)', [B1, v, { decimals: 3 }])).toBe('invalidMeasure');
      expect(await attempt(q, 'select app.set_benefit_measure($1, $2, $3)', [B1, v, { every: 'week' }])).toBe('invalidMeasure');
      expect(await attempt(q, 'select app.set_benefit_measure($1, $2, $3)', [B1, v, { colour: 'red' }])).toBe('invalidMeasure');
      expect(await attempt(q, 'select app.set_benefit_measure($1, $2, $3)', [B1, v, { measureFrom: { milestone: planId('ux') } }])).toBe('notAMilestone');
      expect(await attempt(q, 'select app.set_benefit_measure($1, $2, $3)', [B1, v - 1, { unit: 'x' }])).toBe('version_conflict');
      expect(await attempt(q, 'select app.set_benefit_measure($1, $2, $3)', [B1, v, { measureFrom: { milestone: planId('m6') } }])).toBe('ok');
    });
  });

  it('is kept by every other write: a manager’s correction keeps it, and a row the app role adds carries none', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      await today(q);
      await q("update register_entry set fields = jsonb_build_object('measure', 'Changed words.', 'startingValue', null, 'target', null, 'targetDate', null, 'unit', 'drafted') where id = $1", [B1]);
      const f = (await q('select fields from register_entry where id = $1', [B1]))[0]!.fields as Record<string, unknown>;
      expect([f.measure, f.unit, f.every, f.targetValue]).toEqual(['Changed words.', '%', 'month', 60]);
      const added = (
        await q(
          `insert into register_entry (id, org_id, project_id, kind, title, status, raised_on, fields, state, origin, created_by)
           values (app.uuidv7(), $1, $2, 'benefit', 'Drafted with a measure.', 'planned', $3, $4, 'draft', 'deputy', $5) returning fields`,
          [ORG, P, TODAY, { measure: '1,500 calls.', startingValue: null, target: null, targetDate: null, unit: 'calls', targetValue: 1500, every: 'month' }, U.layla.id],
        )
      )[0]!.fields as Record<string, unknown>;
      expect(MEASURE_FIELDS.filter((k) => k in added)).toEqual([]);
    });
    // The database's own check holds each field to its shape, whoever writes, even under the measure's own grant.
    await owner.as(null, null, async (q) => {
      await q('insert into benefit_measure_grant (txid) values (txid_current())');
      expect(await attempt(q, `update register_entry set fields = fields || '{"decimals": 5}' where id = $1`, [B1])).toMatch(/register_entry_benefit_measure_5b/);
      expect(await attempt(q, `update register_entry set fields = fields || '{"measureFrom": {"date": "2027-02-30"}}' where id = $1`, [B1])).toMatch(/register_entry_benefit_measure_5b|date/);
    });
  });
});

describe('who reads values, imports and verdicts', () => {
  it('reads them as the benefit is read: the managers and the sponsor all, a team member those they own, no guest, observer or leader', async () => {
    await app.commitAs(U.layla.id, ORG, async (q) => {
      await today(q);
      expect(await record(q, B1, '2027-01-31', 40)).toBe('ok');
      expect(await record(q, B3, '2027-01-31', 200)).toBe('ok');
      expect(await verdict(q, B3, 'stopped', 'Counted another way now.')).toBe('ok');
      expect(await verdict(q, B3, 'measuring')).toBe('ok');
      const imported = await q("select app.apply_benefit_import($1, $2, $3, 'values.xlsx', 1, $4, null) as id", [P, `${ORG}/${SHA}`, SHA, JSON.stringify([{ benefit: B1, for: '2027-02-28', value: 45 }])]);
      expect(imported[0]!.id).toBeTruthy();
    });
    const seen = async (who: string) =>
      app.as(who, ORG, async (q) => ({
        values: (await q('select benefit_id from benefit_value order by benefit_id')).map((r) => r.benefit_id),
        verdicts: await count(q, 'select count(*) as n from benefit_verdict'),
        imports: await count(q, 'select count(*) as n from benefit_import'),
        states: (await q('select benefit_id from app.benefit_states($1)', [P])).map((r) => r.benefit_id),
      }));
    for (const who of [U.layla, U.hana]) expect(await seen(who.id)).toEqual({ values: [B1, B1, B3].sort(), verdicts: 2, imports: 1, states: expect.arrayContaining([B1, B2, B3]) });
    // A benefit that names no start measures from the key date's milestone, go-live, not done yet; one measured from a date names none.
    const starts = await app.as(U.omar.id, ORG, async (q) => (await today(q), await q('select benefit_id, started_on::text, start_milestone_id from app.benefit_states($1)', [P])));
    expect(starts.find((r) => r.benefit_id === B2)).toEqual({ benefit_id: B2, started_on: null, start_milestone_id: planId('m6') });
    expect(starts.find((r) => r.benefit_id === B1)).toEqual({ benefit_id: B1, started_on: '2027-01-01', start_milestone_id: null });
    expect(await seen(U.omar.id)).toEqual({ values: [B1, B1, B3].sort(), verdicts: 2, imports: 0, states: expect.arrayContaining([B1, B2, B3]) });
    expect(await seen(U.yousef.id)).toEqual({ values: [B3], verdicts: 2, imports: 0, states: [B3] });
    for (const who of [U.salma, U.rami, OBSERVER, U.faris, U.maha, U.noura]) {
      expect([who.name, await seen(who.id)]).toEqual([who.name, { values: [], verdicts: 0, imports: 0, states: [] }]);
    }
  });

  it('refuses every direct insert, update and delete as the app role, the managers’ included', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      expect(await attempt(q, `insert into benefit_value (id, org_id, project_id, benefit_id, kind, for_on, value, source, recorded_on, recorded_by)
        values (app.uuidv7(), $1, $2, $3, 'value', '2027-02-28', 1, 'typed', $4, $5)`, [ORG, P, B1, TODAY, U.layla.id])).toMatch(/permission denied/);
      expect(await attempt(q, 'update benefit_value set value = 99')).toMatch(/permission denied/);
      expect(await attempt(q, 'delete from benefit_value')).toMatch(/permission denied/);
      expect(await attempt(q, "update benefit_verdict set reason = 'x'")).toMatch(/permission denied/);
      expect(await attempt(q, 'delete from benefit_verdict')).toMatch(/permission denied/);
      expect(await attempt(q, 'update benefit_import set rows_kept = 0')).toMatch(/permission denied/);
      expect(await attempt(q, 'delete from benefit_import')).toMatch(/permission denied/);
    });
  });
});

describe('who records', () => {
  it('the sponsor records the values and verdicts of the benefits they own and no other (E123); the team member theirs; the managers all', async () => {
    await app.as(U.omar.id, ORG, async (q) => {
      await today(q);
      expect(await record(q, B1, '2026-12-31', 30, { kind: 'starting' })).toBe('ok');
      expect(await verdict(q, B1, 'stopped', 'The portal’s report changed.')).toBe('ok');
      expect(await record(q, B3, '2027-02-28', 210)).toBe('notOwner');
      expect(await verdict(q, B3, 'stopped', 'x')).toBe('notOwner');
      expect(await attempt(q, 'select app.set_benefit_measure($1, $2, $3)', [B1, await version(q, B1), { unit: 'x' }])).toBe('entry not found');
      expect(await count(q, 'select count(*) as n from benefit_import')).toBe(0);
      expect(await attempt(q, 'select app.undo_benefit_import($1)', [await anImport()])).toBe('notFound');
    });
    await app.as(U.yousef.id, ORG, async (q) => {
      await today(q);
      expect(await record(q, B3, '2027-02-28', 210)).toBe('ok');
      expect(await record(q, B1, '2026-12-31', 30, { kind: 'starting' })).toBe('entry not found');
      expect(await verdict(q, B1, 'stopped', 'x')).toBe('entry not found');
    });
    await app.as(U.hana.id, ORG, async (q) => {
      await today(q);
      expect(await record(q, B3, '2027-02-28', 205)).toBe('ok');
    });
    for (const who of [U.salma, U.rami, OBSERVER, U.faris, U.maha, U.noura]) {
      await app.as(who.id, ORG, async (q) => {
        await today(q);
        expect([who.name, await record(q, B1, '2027-02-28', 1, { replaces: null })]).toEqual([who.name, 'entry not found']);
        expect([who.name, await verdict(q, B1, 'stopped', 'x')]).toEqual([who.name, 'entry not found']);
        expect([who.name, await attempt(q, "select app.apply_benefit_import($1, $2, $3, 'v.xlsx', 1, $4, null)", [P, `${ORG}/${SHA}`, SHA, JSON.stringify([{ benefit: B1, for: '2027-02-28', value: 1 }])])]).toEqual([who.name, 'notAllowed']);
      });
    }
    await app.as(U.omar.id, ORG, async (q) => {
      expect(await attempt(q, "select app.apply_benefit_import($1, $2, $3, 'v.xlsx', 1, $4, null)", [P, `${ORG}/${SHA}`, SHA, JSON.stringify([{ benefit: B1, for: '2027-02-28', value: 1 }])])).toBe('notAllowed');
    });
  });
});

describe('a value', () => {
  it('is for a period that has ended, on the period’s last day, from when measuring starts, held to the benefit’s decimals', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      await today(q);
      expect(await record(q, B1, '2027-03-31', 50)).toBe('periodNotEnded');
      expect(await record(q, B1, '2027-02-27', 50)).toBe('notPeriodEnd');
      expect(await record(q, B1, '2026-12-31', 50)).toBe('beforeStart');
      expect(await record(q, B1, '2027-01-31', 50, { kind: 'starting' })).toBe('startingAfterStart');
      expect(await record(q, B1, '2027-02-28', 50.5)).toBe('tooPrecise');
      expect(await record(q, B2, '2027-02-28', 5)).toBe('notMeasuringYet');
      expect(await record(q, B2, '2026-12-31', 3.5, { kind: 'starting' })).toBe('ok');
      expect(await record(q, B2, '2027-01-31', 3.55, { kind: 'starting', replaces: null })).toBe('tooPrecise');
    });
  });

  it('is corrected, never recorded twice: the correction names the value it replaces with a reason, and both stay', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      await today(q);
      expect(await record(q, B1, '2027-01-31', 41)).toBe('periodHasValue');
      const held = (await q("select id from benefit_value where benefit_id = $1 and for_on = '2027-01-31'", [B1]))[0]!.id as string;
      expect(await record(q, B1, '2027-01-31', 41, { replaces: held })).toBe('reasonRequired');
      expect(await record(q, B1, '2027-01-31', 41, { replaces: held, reason: 'The report was revised.', from: 'Revised January report' })).toBe('ok');
      expect(await record(q, B1, '2027-01-31', 42, { replaces: held, reason: 'Again.' })).toBe('periodHasValue');
      const rows = await q("select value::text as v, replaces_id, reason, from_words, recorded_on::text as on from benefit_value where benefit_id = $1 and for_on = '2027-01-31' order by recorded_at", [B1]);
      expect(rows).toEqual([
        { v: '40.00', replaces_id: null, reason: null, from_words: null, on: TODAY },
        { v: '41.00', replaces_id: held, reason: 'The report was revised.', from_words: 'Revised January report', on: TODAY },
      ]);
    });
  });
});

describe('an import', () => {
  it('is applied as one change and undone as one change: its values withdrawn, kept in the history, once; the same rows can then be imported again', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      await today(q);
      const rows = JSON.stringify([{ benefit: B3, for: '2027-02-28', value: 220, fromWords: 'The clinics’ counts' }]);
      const id = (await q("select app.apply_benefit_import($1, $2, $3, 'v.xlsx', 2, $4, null) as id", [P, `${ORG}/${SHA}`, SHA, rows]))[0]!.id as string;
      expect(await count(q, 'select count(*) as n from benefit_value where import_id = $1 and withdrawn_at is null', [id])).toBe(1);
      expect((await q('select app.undo_benefit_import($1) as n', [id]))[0]!.n).toBe(1);
      expect(await attempt(q, 'select app.undo_benefit_import($1)', [id])).toBe('alreadyUndone');
      expect(await q('select withdrawn_on::text as on, withdrawn_by from benefit_value where import_id = $1', [id])).toEqual([{ on: TODAY, withdrawn_by: U.layla.id }]);
      expect(await attempt(q, "select app.apply_benefit_import($1, $2, $3, 'v.xlsx', 2, $4, null)", [P, `${ORG}/${SHA}`, SHA, rows])).toBe('ok');
      expect(await count(q, "select count(*) as n from benefit_value where benefit_id = $1 and for_on = '2027-02-28' and withdrawn_at is null", [B3])).toBe(1);
      // A row for a period that holds a value names it and carries the import's one reason.
      const held = (await q("select id from benefit_value where benefit_id = $1 and for_on = '2027-02-28' and withdrawn_at is null", [B3]))[0]!.id as string;
      const fix = JSON.stringify([{ benefit: B3, for: '2027-02-28', value: 225, replaces: held }]);
      expect(await attempt(q, "select app.apply_benefit_import($1, $2, $3, 'v.xlsx', 1, $4, null)", [P, `${ORG}/${SHA}`, SHA, fix])).toBe('reasonRequired');
      expect(await attempt(q, "select app.apply_benefit_import($1, $2, $3, 'v.xlsx', 1, $4, 'Recounted.')", [P, `${ORG}/${SHA}`, SHA, fix])).toBe('ok');
      expect(await attempt(q, "select app.apply_benefit_import($1, $2, $3, 'v.xlsx', 1, '[]', null)", [P, `${ORG}/${SHA}`, SHA])).toBe('nothingToImport');
    });
  });
});

describe('a verdict', () => {
  it('realised only once met, not realised and stopping with a reason, measuring again only after one of them', async () => {
    await app.as(U.layla.id, ORG, async (q) => {
      await today(q);
      expect(await verdict(q, B1, 'realised')).toBe('notMet');
      expect(await verdict(q, B1, 'not_realised')).toBe('reasonRequired');
      expect(await verdict(q, B1, 'stopped', '  ')).toBe('reasonRequired');
      expect(await verdict(q, B1, 'measuring')).toBe('verdictNotOffered');
      const feb = (await q("select id from benefit_value where benefit_id = $1 and for_on = '2027-02-28'", [B1]))[0]!.id as string;
      expect(await record(q, B1, '2027-02-28', 61, { replaces: feb, reason: 'The report was revised.' })).toBe('ok');
      expect(await verdict(q, B1, 'realised')).toBe('ok');
      expect(await verdict(q, B1, 'stopped', 'x')).toBe('verdictNotOffered');
      const facts = (await q('select facts from benefit_verdict where benefit_id = $1 order by at desc limit 1', [B1]))[0]!.facts;
      expect(facts).toMatchObject({ for: '2027-02-28', value: '61.00', target: '60' });
      expect(await verdict(q, B1, 'measuring')).toBe('ok');
    });
  });
});

describe('benefits across the organisation hold the domain’s rules (E130; U2)', () => {
  /**
   * The demo project's benefits by state, worked out twice: by packages/domain from what the project's
   * manager reads (the facts `readBenefits` gives the server), and by `app.portfolio_benefits` as the
   * portfolio lead counts them, on the project's day (`app.today`, set as the server pins it).
   */
  async function bothWays(q: Query, day: string): Promise<{ domain: { key: BenefitStateKey; count: number }[]; database: { key: string; count: number }[] }> {
    await q("select set_config('app.user_id', $1, true)", [U.layla.id]);
    const entries = await q("select id, fields from register_entry where project_id = $1 and kind = 'benefit' and state = 'confirmed'", [P]);
    const states = new Map(
      (await q('select benefit_id, started_on::text as started_on, benefit_values, verdict from app.benefit_states($1)', [P])).map((r) => [r.benefit_id as string, r]),
    );
    const keys = entries.map((e) => {
      const fields = e.fields as Record<string, unknown>;
      const s = states.get(e.id as string)!;
      const measure = measureOf(fields);
      return benefitState(
        {
          measure,
          targetDate: typeof fields.targetDate === 'string' ? fields.targetDate : null,
          startedOn: measureReady(measure) ? (s.started_on as string | null) : null,
          values: s.benefit_values as BenefitValue[],
          verdict: s.verdict as BenefitVerdict | null,
        },
        day,
      ).key;
    });
    await q("select set_config('app.user_id', $1, true)", [U.noura.id]);
    const database = (await q('select state, benefits from app.portfolio_benefits() where project_id = $1', [P])).map((r) => ({ key: r.state as string, count: r.benefits as number }));
    await q("select set_config('app.user_id', $1, true)", [U.layla.id]);
    return { domain: stateCounts(keys), database };
  }

  it('gives the same count of every state on every fixture, a correction, an import undone, a target date and each verdict included', async () => {
    const seen = new Set<string>();
    await app.as(U.layla.id, ORG, async (q) => {
      let day = TODAY;
      const check = async (label: string) => {
        const { domain, database } = await bothWays(q, day);
        expect([label, database]).toEqual([label, domain]);
        for (const c of domain) seen.add(c.key);
      };
      // As committed: B1 two values since January, B3 one, B2 measured from go-live, not done.
      await today(q);
      await check('as committed');
      // B2 measured from a date that has come, with no value since; B1's February value corrected, and an import of B3's undone.
      await q('select app.set_benefit_measure($1, $2, $3)', [B2, await version(q, B2), { measureFrom: { date: '2027-02-01' } }]);
      const feb = (await q("select id from benefit_value where benefit_id = $1 and for_on = '2027-02-28'", [B1]))[0]!.id as string;
      expect(await record(q, B1, '2027-02-28', 44, { replaces: feb, reason: 'Revised.' })).toBe('ok');
      const undone = (await q("select app.apply_benefit_import($1, $2, $3, 'v.xlsx', 1, $4, null) as id", [P, `${ORG}/${SHA}`, SHA, JSON.stringify([{ benefit: B3, for: '2027-02-28', value: 205 }])]))[0]!.id;
      await q('select app.undo_benefit_import($1)', [undone]);
      await check('a correction and an import undone');
      // On 2 April: B1's third value short of its target, B3's second.
      day = '2027-04-02';
      await today(q, day);
      expect(await record(q, B1, '2027-03-31', 50)).toBe('ok');
      expect(await record(q, B3, '2027-02-28', 210)).toBe('ok');
      await check('short');
      // B3's target date passes with nothing recorded for its month: it waits for that value.
      await q("update register_entry set fields = fields || '{\"targetDate\": \"2027-04-01\"}' where id = $1", [B3]);
      await check('awaited');
      // B1's passes with the value of its own month short of the target.
      await q("update register_entry set fields = fields || '{\"targetDate\": \"2027-03-31\"}' where id = $1", [B1]);
      await check('missed');
      // B1 meets its target with a correction, and is realised; B3 is not realised; B2 stopped.
      const mar = (await q("select id from benefit_value where benefit_id = $1 and for_on = '2027-03-31'", [B1]))[0]!.id as string;
      expect(await record(q, B1, '2027-03-31', 61, { replaces: mar, reason: 'Revised.' })).toBe('ok');
      await check('met');
      expect(await verdict(q, B1, 'realised')).toBe('ok');
      expect(await verdict(q, B3, 'not_realised', 'Printing moved to the patients’ app.')).toBe('ok');
      expect(await verdict(q, B2, 'stopped', 'No longer reported.')).toBe('ok');
      await check('verdicts');
      // Measuring again hands each back to its values.
      expect(await verdict(q, B3, 'measuring')).toBe('ok');
      await check('measuring again');
      // How often cleared: not measured yet, whatever its values.
      expect(await verdict(q, B2, 'measuring')).toBe('ok');
      await q('select app.set_benefit_measure($1, $2, $3)', [B2, await version(q, B2), { every: null }]);
      await check('not measured yet');
    });
    expect([...BENEFIT_STATES].filter((k) => !seen.has(k))).toEqual([]);
  });
});

describe('on an archived project (E122)', () => {
  it('values, imports and verdicts are still written, by the owner and the managers, while the benefit, its measure and every other record stay read-only', async () => {
    await owner.commitAs(null, null, (q) => q("update project set phase = 'closing' where id = $1", [P]));
    await app.commitAs(U.layla.id, ORG, (q) => q("select app.archive_project($1, 'Closed for the test.', '{\"items_open\": 2}'::jsonb)", [P]));
    await app.as(U.omar.id, ORG, async (q) => {
      await today(q, '2027-04-02');
      expect(await record(q, B1, '2027-03-31', 47)).toBe('ok');
      expect(await verdict(q, B1, 'not_realised', 'The portal was withdrawn.')).toBe('ok');
    });
    await app.as(U.layla.id, ORG, async (q) => {
      await today(q, '2027-04-02');
      expect(await verdict(q, B3, 'stopped', 'Counted another way now.')).toBe('ok');
      const id = (await q("select app.apply_benefit_import($1, $2, $3, 'v.xlsx', 1, $4, null) as id", [P, `${ORG}/${SHA}`, SHA, JSON.stringify([{ benefit: B3, for: '2027-03-31', value: 230 }])]))[0]!.id;
      expect(await attempt(q, 'select app.undo_benefit_import($1)', [id])).toBe('ok');
      expect(await attempt(q, 'select app.set_benefit_measure($1, $2, $3)', [B1, await version(q, B1), { unit: 'x' }])).toBe('projectArchived');
      expect(await attempt(q, "update register_entry set title = 'Changed.' where id = $1", [B1])).toBe('projectArchived');
    });
    for (const who of [U.layla, U.hana, U.omar, U.yousef]) {
      await app.as(who.id, ORG, async (q) => {
        expect([who.name, await attempt(q, "update register_entry set note = 'x' where id = $1", [B3])]).toEqual([who.name, expect.stringMatching(/projectArchived|permission denied|^ok$/)]);
        const changed = await count(q, "select count(*) as n from register_entry where id = $1 and note = 'x'", [B3]);
        expect([who.name, changed]).toEqual([who.name, 0]);
      });
    }
    await owner.as(null, null, async (q) => {
      const exempt = (await q("select table_name from archive_guard_exemption where table_name like 'benefit%' order by 1")).map((r) => r.table_name);
      expect(exempt).toEqual(['benefit_import', 'benefit_value', 'benefit_verdict']);
      // Every other table of this step's that holds a project's id carries the guard: register_entry, which holds the measure.
      expect(await count(q, "select count(*) as n from pg_trigger where tgname = 'register_entry_archived'")).toBe(1);
    });
  });
});
