/**
 * People prompts (docs/commitments.md section 8): who may have too much on, who has gone quiet,
 * who is worth a conversation. Private to the project manager who holds them: row-level security
 * lets no one else read, make or answer them, not even the co-manager or the organisation's owners
 * (migration 0006, tested in packages/db/test/commitments.test.ts). Prompts hold facts, never a
 * score; the app words them.
 */
import { sql, type Tx } from '@almodeer/db';
import { peopleSignals, type PeoplePromptKind, type PeopleSignal } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { orgProcedure, router } from '../trpc';
import { workload } from '../plan/workload';
import { loadCommitments } from '../commitments/load';

const projectInput = z.object({ projectId: z.uuid() });

async function isProjectManager(tx: Tx, projectId: string): Promise<boolean> {
  return (await tx.execute<{ ok: boolean }>(sql`select app.is_project_manager(${projectId}) as ok`)).rows[0]?.ok === true;
}

function plusDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** The signals the project shows now, judged by code on the plan, the check-ins and the workload. */
async function currentSignals(tx: Tx, projectId: string, userId: string, pinnedToday: string | undefined): Promise<PeopleSignal[]> {
  const data = await loadCommitments(tx, projectId, userId, pinnedToday);
  if (!data) return [];
  const { snapshot, calendar } = data;
  const load = workload(snapshot, calendar, { from: snapshot.today, weeks: 4 });
  return peopleSignals({
    today: snapshot.today,
    tenWorkingDaysAgo: calendar.addWorkdays(snapshot.today, -10),
    soon: plusDays(snapshot.today, 21),
    people: snapshot.people.map((p) => ({ id: p.id, hasAccount: p.hasAccount })),
    managerPersonId: snapshot.managerPersonId,
    commitments: data.commitments,
    checkins: data.checkins,
    workload: load.people.map((p) => ({
      personId: p.personId,
      weeks: p.cells.map((c, i) => ({ start: load.weeks[i]!.start, assignedDays: c.assignedDays, capacityDays: c.capacityDays, waitingDays: c.waitingDays, taskIds: c.taskIds })),
    })),
  });
}

export const peopleRouter = router({
  /**
   * Records a prompt for each signal the project shows now that the project manager has not had
   * before. Made in their own transaction, so the database's rule decides who may hold them.
   */
  refresh: orgProcedure.input(projectInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      if (!(await isProjectManager(tx, input.projectId))) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      let created = 0;
      for (const s of await currentSignals(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY)) {
        const rows = await tx.execute(
          sql`insert into people_prompt (id, org_id, project_id, owner_user_id, person_id, kind, signal_key, facts)
              values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, app.user_id(), ${s.personId}, ${s.kind}, ${s.signalKey}, ${JSON.stringify(s.facts)}::jsonb)
              on conflict (owner_user_id, person_id, kind, signal_key) do nothing returning id`,
        );
        created += rows.rows.length;
      }
      return { created };
    }),
  ),

  /**
   * The project manager's open prompts whose signal still holds, read from the table. For anyone
   * else the answer is that there is nothing to see. Each is shown with the facts as they are now:
   * the signal can hold while its numbers change, as when a task moves and an overloaded week has
   * fewer days on it. The stored facts stay as the record of what first raised it.
   */
  prompts: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      if (!(await isProjectManager(tx, input.projectId))) return { visible: false as const, prompts: [] };
      const holding = new Map((await currentSignals(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY)).map((s) => [`${s.personId}|${s.kind}|${s.signalKey}`, s.facts]));
      const rows = (
        await tx.execute<{ id: string; person_id: string; kind: PeoplePromptKind; signal_key: string; created_at: Date }>(
          sql`select id, person_id, kind, signal_key, created_at from people_prompt
              where project_id = ${input.projectId} and status = 'open' order by created_at, id`,
        )
      ).rows;
      return {
        visible: true as const,
        prompts: rows.flatMap((r) => {
          const facts = holding.get(`${r.person_id}|${r.kind}|${r.signal_key}`);
          return facts ? [{ id: r.id, personId: r.person_id, kind: r.kind, facts, createdAt: new Date(r.created_at) }] : [];
        }),
      };
    }),
  ),

  /** "We talked" or "Not now". Either way the prompt does not return for the same signal. */
  answer: orgProcedure
    .input(z.object({ promptId: z.uuid(), answer: z.enum(['talked', 'not_now']) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const rows = (
          await tx.execute(
            sql`update people_prompt set status = ${input.answer}, answered_at = now(), updated_at = now() where id = ${input.promptId} and status = 'open' returning id`,
          )
        ).rows;
        if (!rows[0]) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        return { ok: true as const };
      }),
    ),
});
