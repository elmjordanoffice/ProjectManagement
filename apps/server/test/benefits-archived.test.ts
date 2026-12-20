/**
 * Benefits after archiving (docs/closure-and-portfolio.md gate item 20, section 5.8; decision E122): QLR
 * as its fixtures play it, archived on 2 April 2027 as section 10 of docs/knowledge-and-archive.md does.
 * Omar Saleh then records B1's March value and Hana Aziz a verdict, through the routes; the database
 * holds both, while every other table holding QLR's data still refuses every write, the table owner's
 * included, and the benefit's measure stays as it was. Hana's Today reads the one value due to her.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { archivedDueLine } from '@almodeer/i18n';
import { playBenefits, type BenefitIds } from '../scripts/benefits';
import { code, message } from './helpers';
import { playedQamarLab, type PlayedQlr } from './qamar-lab-setup';

let p: PlayedQlr;
let ids: BenefitIds;

beforeAll(async () => {
  p = await playedQamarLab();
  ids = await playBenefits({ app: p.built.app, env: p.env });
  p.day('2027-04-02');
  await p.api('hana').archive.archive.mutate({ projectId: ids.project, note: 'CR-2’s signed copy is on its way from Qamar.' });
}, 240_000);
afterAll(async () => p?.close());

/** Runs a statement as the table owner in a savepoint, and gives the database's refusal or 'ok'. */
async function asOwner(text: string, params: unknown[]): Promise<string> {
  await p.owner.query('begin');
  try {
    await p.owner.query(text, params);
    return 'ok';
  } catch (e) {
    return (e as Error).message;
  } finally {
    await p.owner.query('rollback');
  }
}

describe('benefits after archiving (gate item 20)', () => {
  it('Omar records B1’s March value and Hana a verdict on the archived QLR; both are written', async () => {
    expect((await p.api('hana').projects.get.query({ projectId: ids.project })).archived).toBeTruthy();
    await p.api('omar').benefits.recordValue.mutate({ id: ids.benefits.B1, kind: 'value', for: '2027-03-31', value: '2100', fromWords: 'Qamar’s call centre report for March 2027' });
    await p.api('hana').benefits.verdict.mutate({ id: ids.benefits.B1, verdict: 'stopped', reason: 'Qamar no longer sends the call centre report.' });
    const values = await p.owner.query("select value::text, recorded_on::text, recorded_by from benefit_value where benefit_id = $1 and for_on = '2027-03-31'", [ids.benefits.B1]);
    expect(values.rows).toEqual([{ value: '2100.00', recorded_on: '2027-04-02', recorded_by: expect.any(String) }]);
    const verdicts = await p.owner.query("select verdict, on_day::text from benefit_verdict where benefit_id = $1 order by at desc limit 1", [ids.benefits.B1]);
    expect(verdicts.rows).toEqual([{ verdict: 'stopped', on_day: '2027-04-02' }]);
    // An import, and its undoing, are written too; the benefit's measure is not.
    const b3 = await p.api('hana').benefits.get.query({ id: ids.benefits.B3 });
    expect(code(await p.api('hana').benefits.setMeasure.mutate({ id: ids.benefits.B3, version: b3.benefit.version, change: { unit: 'prints' } }).catch((e) => e))).toBe('BAD_REQUEST');
    expect(message(await p.api('hana').benefits.setMeasure.mutate({ id: ids.benefits.B3, version: b3.benefit.version, change: { unit: 'prints' } }).catch((e) => e))).toBe('projectArchived');
  });

  it('every other table holding QLR’s data still refuses every write, the table owner’s included; the benefits’ three tables are the only exemptions this step adds', async () => {
    const tables = (
      await p.owner.query(
        `select c.table_name as t from information_schema.columns c join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name
         where c.table_schema = 'public' and c.column_name = 'project_id' and tb.table_type = 'BASE TABLE' order by 1`,
      )
    ).rows.map((r) => r.t as string);
    const exempt = new Set((await p.owner.query('select table_name from archive_guard_exemption')).rows.map((r) => r.table_name as string));
    expect([...exempt].filter((t) => t.startsWith('benefit_')).sort()).toEqual(['benefit_import', 'benefit_value', 'benefit_verdict']);
    let tried = 0;
    for (const table of tables.filter((t) => !exempt.has(t))) {
      const n = Number((await p.owner.query(`select count(*) as n from ${table} where project_id = $1`, [ids.project])).rows[0].n);
      if (n === 0) continue;
      tried++;
      // Refused by the guard, or first by a table's own rule that its rows are only ever added.
      const refused = (m: string) => m === 'projectArchived' || / rows are only added$/.test(m);
      expect([table, refused(await asOwner(`update ${table} set project_id = project_id where project_id = $1`, [ids.project]))]).toEqual([table, true]);
      expect([table, refused(await asOwner(`delete from ${table} where project_id = $1`, [ids.project]))]).toEqual([table, true]);
    }
    expect(tried).toBeGreaterThanOrEqual(20);
    // As the app role, a manager's write to the benefit itself is refused as every write is.
    const entry = (await p.api('hana').registers.entry.query({ entryId: ids.benefits.B3 })).entry;
    const refused = await p.api('hana').registers.setStatus.mutate({ entryId: entry.id, version: entry.version, status: null, reviewed: true, reviewOn: null, note: 'Checked.' }).catch((e) => e);
    expect(message(refused)).toBe('projectArchived');
  });

  it('Hana’s Today reads the one value due to her, B3’s March value, and nothing else', async () => {
    const due = await p.api('hana').benefits.due.query({ projectId: ids.project });
    expect(due.archivedOn).toBe('2027-04-02');
    expect(due.lines.map((l) => [l.label, l.period])).toEqual([['B3', '2027-03-31']]);
    expect(archivedDueLine('en', due.archivedOn!, due.lines.length)).toBe('This project was archived on 2 April 2027. 1 benefit value is due.');
    // Omar recorded B1's: nothing is due to him. Salma's access ended with archiving.
    expect((await p.api('omar').benefits.due.query({ projectId: ids.project })).lines).toEqual([]);
    expect((await p.api('salma').benefits.list.query({ projectId: ids.project })).benefits).toEqual([]);
  });
});
