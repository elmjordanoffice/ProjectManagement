/**
 * Three finished step-by-step projects in the second test organisation, the one `isolation.test.ts`
 * uses (docs/foresight.md sections 5.6 and 14.2): hand-written fixture data, labelled as such, with codes
 * only (FPA, FPB, FPC: a project's code is letters only), never in the demo organisation. Each is in Closing with its key date's milestone
 * done, and finished 9, 17 and 31 working days after its first baseline's date, so the outside view of
 * that organisation reads "3 finished after their first baseline's date, by 9 to 31 working days".
 */
type Query = (text: string, params?: unknown[]) => Promise<unknown>;

/** The second test organisation and its project manager (packages/db/test/harness.ts `OTHER`). */
const ORG = '01a2309f-0000-7000-8000-000000000001';
const PM = '01a2309f-0000-7000-8000-000000000006';

export const FINISHED_PROJECTS = [
  { code: 'FPA', project: '01a2309f-0000-7000-8000-0000000004a1', key: '01a2309f-0000-7000-8000-0000000004b1', work: '01a2309f-0000-7000-8000-0000000004c1', planned: '2026-06-25', start: '2026-04-05', finished: '2026-07-08' },
  { code: 'FPB', project: '01a2309f-0000-7000-8000-0000000004a2', key: '01a2309f-0000-7000-8000-0000000004b2', work: '01a2309f-0000-7000-8000-0000000004c2', planned: '2026-08-27', start: '2026-06-07', finished: '2026-10-11' },
  { code: 'FPC', project: '01a2309f-0000-7000-8000-0000000004a3', key: '01a2309f-0000-7000-8000-0000000004b3', work: '01a2309f-0000-7000-8000-0000000004c3', planned: '2026-10-29', start: '2026-08-09', finished: '2026-11-23' },
] as const;

/** A step-by-step project under way in the same organisation, managed by its project manager, that the outside view is read from. */
export const CURRENT_PROJECT = { code: 'FPD', project: '01a2309f-0000-7000-8000-0000000004a4', party: '01a2309f-0000-7000-8000-0000000004d4' } as const;

/**
 * Inserts the three as the table owner, with their first baselines and the actual finish of each key
 * date. On the Sunday-to-Thursday week, each started 60 working days before its planned date and finished
 * 9, 31 and 17 working days after it.
 */
export async function insertFinishedProjects(q: Query): Promise<void> {
  const c = CURRENT_PROJECT;
  await q("insert into project (id, org_id, name, code, phase, starts_on, finishes_on) values ($1, $2, $3, $3, 'executing', '2027-01-03', '2027-09-30')", [c.project, ORG, c.code]);
  await q("insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, 'Other Co', 'internal')", [c.party, ORG, c.project]);
  await q("insert into project_member (id, org_id, project_id, user_id, role, party_id) values (app.uuidv7(), $1, $2, $3, 'manager', $4)", [ORG, c.project, PM, c.party]);
  for (const p of FINISHED_PROJECTS) {
    const { start, finished } = p;
    await q("insert into project (id, org_id, name, code, phase, starts_on, finishes_on, progress_kept_from) values ($1, $2, $3, $3, 'closing', $4, $5, $4)", [p.project, ORG, p.code, start, p.planned]);
    await q("insert into plan_task (id, org_id, project_id, position, name, duration, percent_complete, status, created_by) values ($1, $2, $3, 0, 'Work', 60, 100, 'done', $4)", [p.work, ORG, p.project, PM]);
    await q(
      "insert into plan_task (id, org_id, project_id, position, name, duration, deadline, percent_complete, status, created_by) values ($1, $2, $3, 1024, 'Handed over', 0, $4, 100, 'done', $5)",
      [p.key, ORG, p.project, p.planned, PM],
    );
    await q('update plan_task set actual_start_on = $2, actual_finish_on = $3 where id = $1', [p.work, start, finished]);
    await q('update plan_task set actual_start_on = $2, actual_finish_on = $2 where id = $1', [p.key, finished]);
    await q("insert into plan_baseline (id, org_id, project_id, saved_by, saved_at, tasks) values (app.uuidv7(), $1, $2, $3, $4::date - 7, $5)", [
      ORG,
      p.project,
      PM,
      start,
      { [p.work]: { start, finish: p.planned, duration: 60 }, [p.key]: { start: p.planned, finish: p.planned, duration: 0 } },
    ]);
  }
}
