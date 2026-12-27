/**
 * The rehearsal room (docs/foresight.md section 7): Plan → Rehearsal room, for the project's managers
 * alone (section 10). "Rehearse the project" keeps code's signs at once and, with Deputy on, asks Deputy
 * to join them into ways; each way and each sign is answered "Make it a risk", "Try it in What if…",
 * "We have this covered" or "Not likely here"; "Rehearse again" makes a new rehearsal and the earlier
 * ones stay, read-only, with their answers. Today offers it once in Starting up and once in Planning
 * (section 7.5).
 */
import { TRPCError } from '@trpc/server';
import { sql, type Tx } from '@almodeer/db';
import { SIGN_OPTIONS, signTry, tryChangeFor, wayTry, type RehearsalSign, type SignKey, type TryChange } from '@almodeer/domain';
import { signSentence, wayText, type Locale } from '@almodeer/i18n';
import { z } from 'zod';
import { requireManager } from '../access';
import { projectToday } from '../commitments/load';
import { orgProcedure, router } from '../trpc';
import { contractFor, currentSigns } from '../rehearsal/load';
import { queueRehearsal } from '../rehearsal/jobs';

const projectInput = z.object({ projectId: z.uuid() });
const ANSWERS = ['risk', 'tried', 'covered', 'not_likely'] as const;
type Answer = (typeof ANSWERS)[number];

type RehearsalRow = {
  id: string;
  held_on: string;
  held_by: string | null;
  stage: 'initiating' | 'planning' | 'executing' | 'closing';
  deputy: boolean;
  ways_state: 'off' | 'waiting' | 'done' | 'failed';
  kept: number | null;
  dropped: number | null;
  hand_written: boolean;
};
type SignRow = { id: string; ref: string; key: SignKey; facts: RehearsalSign['facts']; sources: RehearsalSign['sources'] };
type WayRow = { id: string; position: number; title: string; how: string; changes: { text: string; moves: string; refs: string[]; tryChange: TryChange | null }[]; signs: string[] };
type AnswerRow = { way_id: string | null; sign_id: string | null; answer: Answer; reason: string | null; risk_id: string | null; scenario_id: string | null; name: string | null; answered_on: string; may_take_back: boolean };

/** Whether the caller manages the project; everyone else is refused the room. */
async function manages(tx: Tx, projectId: string): Promise<boolean> {
  return (await tx.execute<{ m: boolean }>(sql`select app.manages_project(${projectId}) as m`)).rows[0]?.m ?? false;
}

/** The record a sign is about, so a sign that held at the last rehearsal and no longer holds can be named. */
const identity = (s: Pick<RehearsalSign, 'key' | 'facts' | 'sources'>) => `${s.key}:${s.facts.taskIds?.[0] ?? s.facts.entryIds?.[0] ?? s.sources[0]?.id ?? ''}`;

async function answersOf(tx: Tx, rehearsalId: string, today: string) {
  const rows = (
    await tx.execute<AnswerRow>(
      sql`select a.way_id, a.sign_id, a.answer, a.reason, a.risk_id, a.scenario_id, u.name, a.answered_on::text,
                 app.may_take_back_rehearsal_answer(a.id, ${today}::date) as may_take_back
          from rehearsal_answer a left join app_user u on u.id = a.answered_by where a.rehearsal_id = ${rehearsalId}`,
    )
  ).rows;
  const view = (a: AnswerRow) => ({ answer: a.answer, reason: a.reason, riskId: a.risk_id, scenarioId: a.scenario_id, by: a.name, on: a.answered_on, mayTakeBack: a.may_take_back });
  return {
    byWay: new Map(rows.filter((a) => a.way_id).map((a) => [a.way_id!, view(a)])),
    bySign: new Map(rows.filter((a) => a.sign_id).map((a) => [a.sign_id!, view(a)])),
  };
}

async function signsOf(tx: Tx, rehearsalId: string): Promise<SignRow[]> {
  return (await tx.execute<SignRow>(sql`select id, ref, key, facts, sources from rehearsal_sign where rehearsal_id = ${rehearsalId} order by position`)).rows;
}

/** One rehearsal as the managers read it: its signs in code's order, each with its fixed things to change; its ways in code's order, with the page of scenarios by its one name (`wayText`); every answer. */
async function rehearsalView(tx: Tx, projectId: string, r: RehearsalRow, previous: RehearsalRow | null, latest: boolean, today: string) {
  const signs = await signsOf(tx, r.id);
  const ways = (await tx.execute<WayRow>(sql`select id, position, title, how, changes, signs from rehearsal_way where rehearsal_id = ${r.id} order by position`)).rows;
  const answers = await answersOf(tx, r.id, today);
  const held = new Set(signs.map(identity));
  const before = previous ? (await signsOf(tx, previous.id)).filter((s) => !held.has(identity(s))) : [];
  return {
    id: r.id,
    heldOn: r.held_on,
    heldBy: r.held_by,
    stage: r.stage,
    deputy: r.deputy,
    waysState: r.ways_state,
    kept: r.kept,
    dropped: r.dropped,
    handWritten: r.hand_written,
    readOnly: !latest,
    signs: signs.map((s) => {
      const sign: RehearsalSign = { key: s.key, facts: s.facts, sources: s.sources };
      return {
        id: s.id,
        ref: s.ref,
        key: s.key,
        facts: s.facts,
        sources: s.sources,
        options: SIGN_OPTIONS[s.key].map((o) => ({ key: o.key, tryChange: o.tries ? tryChangeFor(sign, o.tries) : null })),
        tryChange: signTry(sign),
        answer: answers.bySign.get(s.id) ?? null,
      };
    }),
    ways: ways.map((w) => ({
      id: w.id,
      position: w.position,
      title: wayText(w.title),
      how: wayText(w.how),
      signs: w.signs,
      changes: w.changes.map((c) => ({ ...c, text: wayText(c.text), moves: wayText(c.moves) })),
      // A dependency the way rests on arrives as late as the lesson it also rests on says it did before (section 7.4).
      tryChange: wayTry(
        w.changes.find((c) => c.tryChange)?.tryChange ?? null,
        signs.filter((s) => w.signs.includes(s.ref)).map((s) => ({ key: s.key, facts: s.facts, sources: s.sources })),
      ),
      answer: answers.byWay.get(w.id) ?? null,
    })),
    /** Signs that held at the rehearsal before this one and no longer hold. */
    noLonger: before.map((s) => ({ ref: s.ref, key: s.key, facts: s.facts })),
    projectId,
  };
}

const rehearsalColumns = sql`r.id, r.held_on::text, u.name as held_by, r.stage::text as stage, r.deputy, r.ways_state, r.kept, r.dropped, r.hand_written`;

export const rehearsalRouter = router({
  /** The rehearsals of a project, newest first, with how many of each one's ways or signs are answered. Managers only. */
  list: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const rows = (
        await tx.execute<RehearsalRow & { signs: number; ways: number; answered: number }>(
          sql`select ${rehearsalColumns},
                     (select count(*)::int from rehearsal_sign s where s.rehearsal_id = r.id) as signs,
                     (select count(*)::int from rehearsal_way w where w.rehearsal_id = r.id) as ways,
                     (select count(*)::int from rehearsal_answer a where a.rehearsal_id = r.id) as answered
              from rehearsal r left join app_user u on u.id = r.held_by where r.project_id = ${input.projectId} order by r.id desc`,
        )
      ).rows;
      return rows.map((r) => ({ id: r.id, heldOn: r.held_on, heldBy: r.held_by, signs: r.signs, ways: r.ways, answered: r.answered }));
    }),
  ),

  /**
   * The rehearsal room: the rehearsal asked for, or the latest, with the earlier ones listed; before the
   * first, whether Deputy is on. Refused to anyone who does not manage the project.
   */
  get: orgProcedure.input(projectInput.extend({ rehearsalId: z.uuid().nullable().default(null) })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const [{ rows: all }, phase, started, contract, tasks] = await Promise.all([
        tx.execute<RehearsalRow>(
          sql`select ${rehearsalColumns} from rehearsal r left join app_user u on u.id = r.held_by where r.project_id = ${input.projectId} order by r.id desc`,
        ),
        tx.execute<{ phase: RehearsalRow['stage'] }>(sql`select phase::text as phase from project where id = ${input.projectId}`),
        tx.execute<{ yes: boolean }>(sql`select app.work_started(${input.projectId}) as yes`),
        // What a rehearsal reads, so the room says what it lacks before the first one (docs/foresight.md section 7.1).
        contractFor(tx, input.projectId),
        tx.execute<{ any: boolean }>(sql`select exists (select 1 from plan_task where project_id = ${input.projectId}) as any`),
      ]);
      const at = input.rehearsalId ? all.findIndex((r) => r.id === input.rehearsalId) : 0;
      if (input.rehearsalId && at < 0) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const shown = all[at] ?? null;
      return {
        deputyOn: ctx.ai().available,
        stage: phase.rows[0]!.phase,
        /** Past kickoff: the room is about the rest of the project. */
        underWay: started.rows[0]!.yes,
        reads: { contract, schedule: tasks.rows[0]!.any },
        rehearsal: shown ? await rehearsalView(tx, input.projectId, shown, all[at + 1] ?? null, at === 0, (await projectToday(tx, input.projectId, ctx.config.ALMODEER_TODAY))!) : null,
        earlier: all.slice(1).map((r) => ({ id: r.id, heldOn: r.held_on, heldBy: r.held_by })),
      };
    }),
  ),

  /** "Rehearse the project" and "Rehearse again": code's signs now, kept as a new rehearsal; with Deputy on, its ways are asked for. */
  start: orgProcedure.input(projectInput.extend({ language: z.enum(['en', 'ar']) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const found = await currentSigns(tx, input.projectId, ctx.userId!, ctx.config.ALMODEER_TODAY);
      if (!found) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const deputy = ctx.ai().available;
      const id = (
        await tx.execute<{ id: string }>(
          sql`select app.start_rehearsal(${input.projectId}, ${found.today}::date, ${deputy}, ${input.language}::locale, ${JSON.stringify(found.signs)}::jsonb) as id`,
        )
      ).rows[0]!.id;
      if (deputy && found.signs.length > 0) await queueRehearsal(tx, ctx.orgId!, id);
      return { id };
    }),
  ),

  /**
   * An answer to a way or a sign of the latest rehearsal, kept with who and when. "Make it a risk" makes
   * a draft risk titled as the way, or as the sign reads in the language asked; "Try it in What if…"
   * keeps the scenario saved there, when there is one; the last two need a reason.
   */
  answer: orgProcedure
    .input(
      z.object({
        itemId: z.uuid(),
        answer: z.enum(ANSWERS),
        reason: z.string().trim().min(1).max(500).nullable().default(null),
        scenarioId: z.uuid().nullable().default(null),
        language: z.enum(['en', 'ar']),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        if ((input.answer === 'covered' || input.answer === 'not_likely') && !input.reason) throw new TRPCError({ code: 'BAD_REQUEST', message: 'reasonNeeded' });
        const item = (
          await tx.execute<{ project_id: string; title: string | null; key: SignKey | null; facts: RehearsalSign['facts'] | null }>(
            sql`select w.project_id, w.title, null as key, null as facts from rehearsal_way w where w.id = ${input.itemId}
                union all select s.project_id, null, s.key, s.facts from rehearsal_sign s where s.id = ${input.itemId}`,
          )
        ).rows[0];
        if (!item) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        await requireManager(tx, item.project_id);
        const title = item.title === null ? signSentence(input.language as Locale, { key: item.key!, facts: item.facts! }, { forReader: true }).replace(/[\u2066-\u2069]/g, '').slice(0, 300) : wayText(item.title);
        const today = await projectToday(tx, item.project_id, ctx.config.ALMODEER_TODAY);
        try {
          await tx.execute(
            sql`select app.answer_rehearsal(${input.itemId}, ${input.answer}, ${input.reason}, ${input.answer === 'risk' ? title : null}, ${input.scenarioId}, ${today}::date)`,
          );
        } catch (error) {
          const found = error as { message?: string; cause?: { message?: string } };
          if (/read-only/.test(`${found.message ?? ''} ${found.cause?.message ?? ''}`)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'readOnly' });
          throw error;
        }
        const made = (await tx.execute<{ risk_id: string | null }>(sql`select risk_id from rehearsal_answer where way_id = ${input.itemId} or sign_id = ${input.itemId}`)).rows[0];
        return { riskId: made?.risk_id ?? null };
      }),
    ),

  /**
   * Takes an answer back on the day it was given, by whoever gave it, while nothing stands on it: what it replaced
   * comes back, and the draft risk it made is set aside (app.take_back_rehearsal_answer).
   */
  takeBackAnswer: orgProcedure.input(z.object({ itemId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const item = (
        await tx.execute<{ project_id: string }>(
          sql`select project_id from rehearsal_way where id = ${input.itemId} union all select project_id from rehearsal_sign where id = ${input.itemId}`,
        )
      ).rows[0];
      if (!item) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      await requireManager(tx, item.project_id);
      const today = await projectToday(tx, item.project_id, ctx.config.ALMODEER_TODAY);
      await tx.execute(sql`select app.take_back_rehearsal_answer(${input.itemId}, ${today}::date)`);
    }),
  ),

  /**
   * Today's offer (section 7.5): to the managers, once in Starting up and once in Planning, before any
   * task has started, until a rehearsal is held or the offer dismissed.
   */
  offer: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      if (ctx.orgRole === 'guest' || !(await manages(tx, input.projectId))) return { offered: false };
      const row = (
        await tx.execute<{ offered: boolean }>(
          sql`select p.phase in ('initiating', 'planning')
                     and not app.work_started(p.id)
                     and not app.rehearsal_held(p.id)
                     and not exists (select 1 from rehearsal r where r.project_id = p.id and r.stage = p.phase)
                     and not exists (select 1 from rehearsal_dismissal d where d.project_id = p.id and d.stage = p.phase) as offered
              from project p where p.id = ${input.projectId}`,
        )
      ).rows[0];
      return { offered: row?.offered ?? false };
    }),
  ),

  /** "Not now" on Today's offer: not offered again in this stage. */
  dismissOffer: orgProcedure.input(projectInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      await tx.execute(
        sql`insert into rehearsal_dismissal (id, org_id, project_id, stage, dismissed_by)
            select app.uuidv7(), p.org_id, p.id, p.phase, app.user_id() from project p
            where p.id = ${input.projectId} and p.phase in ('initiating', 'planning')
            on conflict (project_id, stage) do nothing`,
      );
      return { ok: true as const };
    }),
  ),

  /** Undo of "Not now", for whoever pressed it: offered again in this stage. */
  offerAgain: orgProcedure.input(projectInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const { rowCount } = await tx.execute(
        sql`delete from rehearsal_dismissal d using project p
            where p.id = ${input.projectId} and d.project_id = p.id and d.stage = p.phase and d.dismissed_by = app.user_id()`,
      );
      if (!rowCount) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      return { ok: true as const };
    }),
  ),
});
