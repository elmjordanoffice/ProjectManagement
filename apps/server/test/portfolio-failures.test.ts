/**
 * The portfolio as the review of Phase 5 found it wanting (docs/closure-and-portfolio.md sections 6.2 to 6.4;
 * finding 6, and finding 4's done day), on the demo as `pnpm db:seed` leaves it on Wednesday 10 March 2027:
 * - a project whose credits exceed its costs keeps its budget's totals, signed, and nothing fails;
 * - one project whose figures cannot be worked out shows that row as such, in both languages, while the rest of
 *   the page, its own page and the export still work;
 * - the day a key milestone was done is the progress history's, else its acceptance's, never its planned finish.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readXlsx } from '@almodeer/documents';
import { playedPortfolio, type PlayedPortfolio } from './portfolio-setup';

let p: PlayedPortfolio;

beforeAll(async () => {
  p = await playedPortfolio();
}, 600_000);

afterAll(async () => {
  await p?.close();
});

describe('a credit larger than the costs (review finding 6)', () => {
  it('keeps the spend below nought on the project’s page, and the portfolio reads', async () => {
    const line = (await p.owner.query('select id from budget_line where project_id = $1 limit 1', [p.ids.qpp])).rows[0] as { id: string };
    const manager = (await p.owner.query("select user_id from project_member where project_id = $1 and role = 'manager' limit 1", [p.ids.qpp])).rows[0].user_id as string;
    const org = (await p.owner.query('select org_id from project where id = $1', [p.ids.qpp])).rows[0].org_id as string;
    await p.owner.query(
      "insert into cost_entry (id, org_id, project_id, line_id, amount_minor, incurred_on, description, created_by) values (gen_random_uuid(), $1, $2, $3, -100000000, '2027-03-01', 'Credit note from the vendor', $4)",
      [org, p.ids.qpp, line.id, manager],
    );
    try {
      const { rows } = await p.api('noura').portfolio.list.query();
      expect(rows.map((r) => [r.code, r.figuresFailed])).toEqual([['QPP', false], ['QLR', false], ['WGR', false]]);
      const qpp = await p.api('noura').portfolio.project.query({ projectId: p.ids.qpp });
      expect(Number(qpp.budget!.spentMinor)).toBeLessThan(0);
    } finally {
      await p.owner.query('delete from cost_entry where project_id = $1 and amount_minor = -100000000', [p.ids.qpp]);
    }
  });
});

describe('one project whose figures cannot be worked out (review finding 6)', () => {
  it('shows that row as such, and the rest of the list, its own page and the export still work', async () => {
    // Recording the figures fails for Wadi Ghaim refill app alone, as any fault would.
    await p.owner.query(`create function test_refuse_figures() returns trigger language plpgsql as $$ begin raise exception 'figures refused for the test'; end $$`);
    await p.owner.query(`create trigger test_refuse_figures before insert or update on portfolio_figures for each row when (new.project_id = '${p.ids.wgr}') execute function test_refuse_figures()`);
    await p.owner.query('delete from portfolio_figures where project_id = $1', [p.ids.wgr]);
    // Written past the audit trail, so the project's row says something changed, as every write through the app does.
    const touch = () => p.owner.query('update project set version = version + 1 where id = $1', [p.ids.wgr]);
    await touch();
    try {
      const { rows } = await p.api('noura').portfolio.list.query();
      expect(rows.map((r) => [r.code, r.figuresFailed, r.counts === null])).toEqual([['QPP', false, false], ['QLR', false, false], ['WGR', true, true]]);
      // The status still reads, since it is the status pipeline's, not the figures'.
      expect(rows.find((r) => r.code === 'WGR')!.status).toBe('on_track');
      const page = await p.api('noura').portfolio.project.query({ projectId: p.ids.wgr });
      expect([page.row.figuresFailed, page.row.counts]).toEqual([true, null]);
      for (const language of ['en', 'ar'] as const) {
        const { url } = await p.api('noura').portfolio.exportLink.mutate({ format: 'xlsx', language });
        const res = await p.built.app.fetch(new Request(`http://localhost:8787${url}`));
        expect([language, res.status]).toEqual([language, 200]);
        const read = readXlsx(new Uint8Array(await res.arrayBuffer()));
        if (!read.ok) throw new Error('unreadable');
        const text = read.sheets[0]!.rows.map((r) => r.map((c) => (c.value === null ? '' : typeof c.value === 'object' ? c.value.date : String(c.value))));
        const wgr = text.find((r) => r[1] === 'WGR')!;
        expect(wgr).toContain(language === 'en' ? 'Figures could not be worked out' : 'تعذّر حساب الأرقام');
      }
    } finally {
      await p.owner.query('drop trigger test_refuse_figures on portfolio_figures');
      await p.owner.query('drop function test_refuse_figures()');
      await touch();
    }
    const { rows } = await p.api('noura').portfolio.list.query();
    expect(rows.find((r) => r.code === 'WGR')!.figuresFailed).toBe(false);
  });
});

describe('the day a key milestone was done (review findings 4 and 6)', () => {
  it('is its delivery’s day where the progress history has none, and none at all rather than its planned finish', async () => {
    const goLive = (await p.owner.query("select id, actual_finish_on::text as done from plan_task where project_id = $1 and name = 'Go-live'", [p.ids.qlr])).rows[0] as { id: string; done: string };
    const accepted = (await p.owner.query('select accepted_on::text as on, delivered_on::text as delivered from acceptance where task_id = $1', [goLive.id])).rows[0] as { on: string; delivered: string };
    await p.owner.query('update plan_task set actual_finish_on = null where id = $1', [goLive.id]);
    try {
      let qlr = (await p.api('noura').portfolio.list.query()).rows.find((r) => r.code === 'QLR')!;
      expect([qlr.doneOn, qlr.figuresFailed]).toEqual([accepted.delivered, false]);
      // With no day recorded by today either, no day is made up: neither the planned finish nor any other.
      await p.owner.query('alter table acceptance disable trigger user');
      await p.owner.query("update acceptance set accepted_on = '2099-01-01', delivered_on = '2099-01-01' where task_id = $1", [goLive.id]);
      // Written past the audit trail, with its triggers off: the project's row says something changed.
      await p.owner.query('update project set version = version + 1 where id = $1', [p.ids.qlr]);
      qlr = (await p.api('noura').portfolio.list.query()).rows.find((r) => r.code === 'QLR')!;
      expect([qlr.doneOn, qlr.figuresFailed]).toEqual([null, false]);
    } finally {
      await p.owner.query('update acceptance set accepted_on = $2, delivered_on = $3 where task_id = $1', [goLive.id, accepted.on, accepted.delivered]);
      await p.owner.query('alter table acceptance enable trigger user');
      await p.owner.query('update plan_task set actual_finish_on = $2 where id = $1', [goLive.id, goLive.done]);
    }
  });
});
