/**
 * Qamar lab results app tells one story: every record carries the day it was played for, read on the
 * demo's 10 March 2027, so nothing it sent was approved after it was sent (docs/knowledge-and-archive.md
 * section 21.1).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { QLR_CLOSING } from '../scripts/qamar-lab';
import { playedQamarLab, type PlayedQlr } from './qamar-lab-setup';

let l: PlayedQlr;

beforeAll(async () => {
  l = await playedQamarLab();
}, 240_000);
afterAll(async () => {
  await l?.close();
});

describe('the lab project among a person’s projects', () => {
  it('stands after the running one, so a new device opens on the Qamar patient portal and not on a finished project', async () => {
    const codes = (await l.api('yousef').projects.list.query()).map((p) => p.code);
    expect(codes[0]).toBe('QPP');
    expect(codes).toContain(l.qlr.code);
  });
});

describe('the lab project’s documents', () => {
  it('were each approved on or before the day they were sent, on the days of the story', async () => {
    const hana = l.api('hana');
    const P = l.qlr.project;
    const approved: Record<string, [string | null, string | null]> = {};
    for (const key of ['pr1', 'pr2'] as const) {
      const d = await hana.outgoing.get.query({ projectId: P, id: l.qlr.outgoing[key] });
      approved[key] = [d.approvedOn ?? null, d.sentOn];
    }
    for (const key of ['cr1', 'cr2'] as const) {
      const d = (await hana.changes.get.query({ projectId: P, id: l.qlr.changes[key] })).document!;
      approved[key] = [d.approvedOn, d.sentOn];
    }
    const report = await hana.reports.get.query({ projectId: P, id: l.qlr.report, locale: 'en' });
    approved.report = [report.approvedOn ?? null, report.sentOn];
    expect(approved).toEqual({
      pr1: ['2026-03-15', '2026-03-15'],
      pr2: ['2026-11-10', '2026-11-10'],
      cr1: ['2026-06-01', '2026-06-02'],
      cr2: ['2026-10-19', '2026-10-20'],
      report: ['2026-11-26', '2026-11-26'],
    });
  });

  it('has a report on its own page alone, for who wrote it and for who reads it', async () => {
    const asked = { projectId: l.qlr.project, id: l.qlr.report };
    for (const who of ['hana', 'salma'] as const) await expect(l.api(who).outgoing.get.query(asked)).rejects.toMatchObject({ message: 'notFound' });
  });

  it('has its plans’ versions approved, and its link made, on their own days', async () => {
    const schedule = await l.api('hana').plans.get.query({ projectId: l.qlr.project, kind: 'schedule' });
    expect(schedule.versions.map((v) => [v.number, v.createdOn, v.approvedOn])).toEqual([
      [2, '2026-09-14', '2026-09-14'],
      [1, '2026-03-01', '2026-03-01'],
    ]);
    const links = (await l.owner.query<{ day: string }>(`select ((now() - created_at)::interval) as age, (date '2027-03-10' - extract(day from now() - created_at)::int)::text as day from report_link where project_id = $1`, [l.qlr.project])).rows;
    expect(links.map((r) => r.day)).toEqual(links.map(() => '2026-11-26'));
  });

  it('holds no stored time after the day the play stopped, and leaves the present and the future alone', async () => {
    const tables = (
      await l.owner.query<{ table: string; column: string }>(
        `select c.table_name as "table", c.column_name as "column" from information_schema.columns c
         join information_schema.columns p on p.table_schema = c.table_schema and p.table_name = c.table_name and p.column_name = 'project_id'
         where c.table_schema = 'public' and c.data_type = 'timestamp with time zone' and c.column_name in ('approved_at', 'sent_at', 'saved_at', 'accepted_at', 'answered_at', 'shared_at')`,
      )
    ).rows;
    for (const { table, column } of tables) {
      const late = (await l.owner.query(`select 1 from ${table} where project_id = $1 and ${column} > now() - make_interval(days => date '2027-03-10' - $2::date) + interval '1 minute'`, [l.qlr.project, QLR_CLOSING])).rows;
      expect(late, `${table}.${column}`).toEqual([]);
    }
  });
});
