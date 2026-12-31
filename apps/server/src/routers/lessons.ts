/**
 * Lessons across the organisation (docs/knowledge-and-archive.md sections 13 and 14; migration 0088):
 * Knowledge → Lessons, the organisation's copy of each lesson a manager shared, read by every member
 * and never by a guest; who may learn from a lesson; and lessons of other projects offered to a
 * project's managers where they fit, with why, and their answers. Which lessons fit is worked out here
 * with packages/domain/src/lessons.ts from the candidates `app.lesson_offers` gives the managers and
 * this project's own records, read as the caller; an answer is recorded with the score and why this
 * code computed, never with what the app sent.
 */
import {
  approachOf,
  currencyDigits,
  CostOrSavingSchema,
  ENTRY_LIMITS,
  lessonFit,
  lessonTouches,
  LESSON_SCOPES,
  type ApproachChoice,
  type Cadence,
  type CostOrSaving,
  type DeliveryApproach,
  type FitReason,
  type MatchLesson,
  type MatchProject,
  type MatchRecord,
  type OfferAnswer,
} from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import type { KnowledgeStage } from '@almodeer/i18n';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated, requireManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { currentFacts, todayOf } from '../living/load';
import { todayIn } from '../plan/snapshot';
import { entryView, myPerson, peopleOf, readEntries } from '../registers/load';

const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });
const projectInput = z.object({ projectId: z.uuid() });

/** Knowledge is the organisation's: every member reads it, never a guest (section 3.3). */
export function requireMember(orgRole: string): void {
  if (orgRole === 'guest') throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
}

type OrgLessonRow = {
  id: string;
  project_id: string;
  project_name: string;
  project_code: string;
  clients: string[];
  approach: DeliveryApproach;
  approach_chosen: boolean;
  cadence: Cadence | null;
  title: string;
  what_happened: string | null;
  learned: string | null;
  next_time: string | null;
  cost_or_saving: unknown;
  tags: string[];
  recorded_on: string;
  stage: KnowledgeStage | null;
};

/** The organisation's copy of a lesson as the app shows it: never its owner, the people named in it, its sources or its links. */
function orgLesson(r: OrgLessonRow) {
  const cost = CostOrSavingSchema.safeParse(r.cost_or_saving);
  const costOrSaving: CostOrSaving | null = cost.success ? cost.data : null;
  return {
    id: r.id,
    projectId: r.project_id,
    projectName: r.project_name,
    projectCode: r.project_code,
    clients: r.clients,
    approach: approachOf({ approach: r.approach, chosenAt: r.approach_chosen ? 'chosen' : null, cadence: r.cadence }).choice,
    title: r.title,
    whatHappened: r.what_happened,
    learned: r.learned,
    nextTime: r.next_time,
    costOrSaving,
    digits: costOrSaving ? currencyDigits(costOrSaving.currency) : 2,
    tags: r.tags,
    recordedOn: r.recorded_on,
    stage: r.stage,
  };
}
export type OrgLesson = ReturnType<typeof orgLesson>;

async function orgLessons(tx: Tx, words: string | null, filters: Record<string, string>): Promise<OrgLesson[]> {
  return (
    await tx.execute<OrgLessonRow>(
      sql`select id, project_id, project_name, project_code, clients, approach, approach_chosen, cadence, title, what_happened, learned, next_time,
                 cost_or_saving, tags, recorded_on::text, stage::text as stage
          from app.org_lessons(${words}, ${JSON.stringify(filters)}::jsonb)`,
    )
  ).rows.map(orgLesson);
}

const ENTRY_ORDER: Record<string, number> = { risk: 0, issue: 1, assumption: 2, dependency: 3, lesson: 4, benefit: 5 };

/** This project as its managers read it: its clients, how its work runs, and its confirmed records that lessons are matched against. */
async function matchProject(tx: Tx, projectId: string): Promise<MatchProject> {
  const [found, parties, records, facts, work] = await Promise.all([
    tx.execute<{ approach: DeliveryApproach; chosen: boolean; cadence: Cadence | null }>(
      sql`select p.approach, p.approach_chosen_at is not null as chosen, (select s.cadence from agile_setup s where s.project_id = p.id) as cadence
          from project p where p.id = ${projectId}`,
    ),
    tx.execute<{ name: string }>(sql`select name from party where project_id = ${projectId} and kind = 'client' order by name`),
    tx.execute<{ kind: MatchRecord['kind']; title: string }>(
      sql`select kind::text as kind, title from register_entry where project_id = ${projectId} and state = 'confirmed' order by kind, number`,
    ),
    currentFacts(tx, projectId),
    tx.execute<{ name: string }>(sql`select name from plan_task where project_id = ${projectId} order by position`),
  ]);
  const project = found.rows[0]!;
  const entries = [...records.rows].sort((a, b) => ENTRY_ORDER[a.kind]! - ENTRY_ORDER[b.kind]!);
  const deliverables = facts.filter((f) => f.kind === 'deliverable').map((f) => ({ kind: 'deliverable' as const, title: f.link.label }));
  const tasks = work.rows.map((t) => ({ kind: 'task' as const, title: t.name }));
  return {
    clients: parties.rows.map((r) => r.name),
    approach: approachOf({ approach: project.approach, chosenAt: project.chosen ? 'chosen' : null, cadence: project.cadence }).choice,
    records: [...entries, ...deliverables, ...tasks],
  };
}

type Candidate = {
  id: string;
  project_id: string;
  project_name: string;
  project_code: string;
  clients: string[];
  title: string;
  what_happened: string | null;
  learned: string | null;
  next_time: string | null;
  tags: string[];
  recorded_on: string;
  answer: OfferAnswer | null;
  risk_id: string | null;
};

async function candidates(tx: Tx, projectId: string): Promise<Candidate[]> {
  return (
    await tx.execute<Candidate>(
      sql`select id, project_id, project_name, project_code, clients, title, what_happened, learned, next_time, tags, recorded_on::text, answer, risk_id
          from app.lesson_offers(${projectId})`,
    )
  ).rows;
}

const asMatch = (c: Candidate): MatchLesson => ({ id: c.id, title: c.title, tags: c.tags, clients: c.clients, confirmedOn: c.recorded_on });

/** The lessons of the organisation that say they cost the project something, or saved it something. One that names no sum says neither. */
export async function lessonsThat(tx: Tx, kind: CostOrSaving['kind']): Promise<ReadonlySet<string>> {
  const found = await tx.execute<{ id: string }>(sql`select id from app.org_lessons(null, '{}'::jsonb) where cost_or_saving->>'kind' = ${kind}`);
  return new Set(found.rows.map((r) => r.id));
}

/** Each lesson offered to a project, scored now, with the answer kept for those answered. */
export async function offersOf(tx: Tx, projectId: string) {
  const [all, project, answers] = await Promise.all([
    candidates(tx, projectId),
    matchProject(tx, projectId),
    tx.execute<{ lesson_id: string; score: number; why: FitReason[] }>(sql`select lesson_id, score, why from lesson_offer where project_id = ${projectId}`),
  ]);
  const kept = new Map(answers.rows.map((o) => [o.lesson_id, o]));
  const offers = all
    .map((c) => {
      const answered = kept.get(c.id);
      const fit = answered ? { score: answered.score, why: answered.why } : lessonFit(asMatch(c), project);
      return { c, fit };
    })
    .filter(({ c, fit }) => c.answer !== null || fit.score >= 2)
    .sort((a, b) => b.fit.score - a.fit.score || b.c.recorded_on.localeCompare(a.c.recorded_on) || a.c.id.localeCompare(b.c.id));
  return offers.map(({ c, fit }) => ({
    lessonId: c.id,
    projectName: c.project_name,
    projectCode: c.project_code,
    title: c.title,
    whatHappened: c.what_happened,
    nextTime: c.next_time,
    tags: c.tags,
    recordedOn: c.recorded_on,
    score: fit.score,
    why: fit.why,
    answer: c.answer,
    riskId: c.risk_id,
  }));
}

/** The risks and dependencies still open in a project, as a lesson's page names them: each a way in, with who has it, or nobody. */
async function openEntries(tx: Tx, projectId: string, today: string) {
  const people = await peopleOf(tx, projectId);
  const me = await myPerson(tx, projectId);
  return (await readEntries(tx, projectId, { kinds: ['risk', 'dependency'], state: 'confirmed' }))
    .map((row) => entryView(row, people, 'manager', me, today))
    .filter((e) => e.open)
    .map((e) => ({ entryId: e.id, kind: e.kind as 'risk' | 'dependency', label: e.label, title: e.title, owner: e.owner?.onProject ? { personId: e.owner.id, name: e.owner.name } : null, dueOn: e.dueOn, version: e.version }));
}

/** The score and why of one lesson for a project, as code computes them now; refused when it does not fit. */
async function fitNow(tx: Tx, projectId: string, lessonId: string): Promise<{ score: number; why: FitReason[] }> {
  const c = (await candidates(tx, projectId)).find((x) => x.id === lessonId);
  if (!c) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  if (c.answer !== null) throw bad('alreadyAnswered');
  const fit = lessonFit(asMatch(c), await matchProject(tx, projectId));
  if (fit.score < 2) throw bad('notOffered');
  return fit;
}

const STAGES: readonly KnowledgeStage[] = ['initiating', 'planning', 'executing', 'closing'];
const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export const lessonsRouter = router({
  /**
   * Knowledge → Lessons (section 3.2): every lesson shared with the organisation, filtered by words,
   * tag, client or how the work ran, with the counts the answer and the four stage bars read, which
   * are over all of them.
   */
  organisation: orgProcedure
    .input(
      z.object({
        words: z.string().trim().max(200).nullable().default(null),
        tag: z.string().trim().min(1).max(40).nullable().default(null),
        client: z.string().trim().min(1).max(200).nullable().default(null),
        approach: z.enum(['step_by_step', 'sprints', 'mixed', 'flow'] as const satisfies readonly ApproachChoice[]).nullable().default(null),
      }),
    )
    .query(({ ctx, input }) =>
      ctx.run(async (tx) => {
        requireMember(ctx.orgRole);
        const today = todayIn('UTC', ctx.config.ALMODEER_TODAY);
        const all = await orgLessons(tx, null, {});
        const filters: Record<string, string> = {};
        if (input.tag) filters.tag = input.tag;
        if (input.client) filters.client = input.client;
        const found = input.words || input.tag || input.client ? await orgLessons(tx, input.words || null, filters) : all;
        const lessons = input.approach ? found.filter((l) => l.approach === input.approach) : found;
        const since = addDays(today, -30);
        const stages = Object.fromEntries(STAGES.map((s) => [s, all.filter((l) => l.stage === s).length])) as Record<KnowledgeStage, number>;
        return {
          today,
          counts: { lessons: all.length, projects: new Set(all.map((l) => l.projectId)).size, recent: all.filter((l) => l.recordedOn > since && l.recordedOn <= today).length },
          stages,
          filtered: Boolean(input.words || input.tag || input.client || input.approach),
          lessons,
          choices: {
            tags: [...new Set(all.flatMap((l) => l.tags))].sort(),
            clients: [...new Set(all.flatMap((l) => l.clients))].sort(),
            approaches: [...new Set(all.map((l) => l.approach))],
          },
        };
      }),
    ),

  /**
   * One lesson of the organisation, as every member reads it, and whether the reader also reads it in
   * its project, where its sources open under the project's own rules; for everyone else its source
   * chip reads "You are not on this project".
   */
  lesson: orgProcedure.input(z.object({ lessonId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      requireMember(ctx.orgRole);
      const lesson = (await orgLessons(tx, null, { lesson: input.lessonId }))[0];
      if (!lesson) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const readsInProject = (await tx.execute(sql`select 1 from register_entry where id = ${input.lessonId}`)).rows.length > 0;
      return { lesson, readsInProject };
    }),
  ),

  /** Who may learn from a lesson, said by a manager at the version they read; kept in its history. */
  setScope: orgProcedure.input(z.object({ entryId: z.uuid(), version: z.number().int(), scope: z.enum(LESSON_SCOPES) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = (await tx.execute<{ project_id: string }>(sql`select project_id from register_entry where id = ${input.entryId} and kind = 'lesson'`)).rows[0];
      if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      await requireManager(tx, row.project_id);
      const rows = (await tx.execute<{ version: number | null }>(sql`select app.set_lesson_scope(${input.entryId}, ${input.version}, ${input.scope}) as version`)).rows.filter(
        (r): r is { version: number } => r.version !== null,
      );
      return { version: await expectUpdated(tx, rows, 'register_entry', input.entryId) };
    }),
  ),

  /**
   * Lessons of other projects offered to this one, for its managers (section 14): every one that fits,
   * answered or not, highest first. Nobody else is offered any: the team finds lessons in Knowledge.
   * `saved`: it is something that worked, so it isn't offered as a risk.
   */
  offers: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const manages = (await tx.execute<{ m: boolean }>(sql`select app.manages_project(${input.projectId}) as m`)).rows[0]?.m ?? false;
      if (!manages || ctx.orgRole === 'guest') return { canManage: false, offers: [] };
      const [offers, open, saved] = await Promise.all([
        offersOf(tx, input.projectId),
        todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY).then((today) => openEntries(tx, input.projectId, today)),
        lessonsThat(tx, 'saving'),
      ]);
      return { canManage: true, offers: offers.map((o) => ({ ...o, touches: lessonTouches(o, open), saved: saved.has(o.lessonId) })) };
    }),
  ),

  /** "Useful" or "Not for this project": kept with the score and why code computed; a lesson answered is not offered again. */
  answer: orgProcedure
    .input(projectInput.extend({ lessonId: z.uuid(), answer: z.enum(['useful', 'not_relevant'] as const satisfies readonly OfferAnswer[]) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        const fit = await fitNow(tx, input.projectId, input.lessonId);
        const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
        await tx.execute(
          sql`select app.answer_lesson_offer(${input.projectId}, ${input.lessonId}, ${input.answer}, ${fit.score}, ${JSON.stringify(fit.why)}::jsonb, ${today}::date)`,
        );
        return { ok: true as const };
      }),
    ),

  /** Takes back what its author said of a lesson today: it is offered to the project again. A risk made of one stays in the register. */
  takeBack: orgProcedure.input(projectInput.extend({ lessonId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      await tx.execute(sql`select app.take_back_lesson_answer(${input.projectId}, ${input.lessonId})`);
      return { ok: true as const };
    }),
  ),

  /**
   * "Make it a risk": a draft risk of this project, for a manager to confirm. Its title is what the manager says may happen
   * here, and its response the lesson's advice or the words that took its place; with neither given, the database words the
   * title so that it is true of any lesson (migration 0201). What happened in the other project never stands in this register.
   */
  makeRisk: orgProcedure.input(projectInput.extend({ lessonId: z.uuid(), title: z.string().trim().min(1).max(ENTRY_LIMITS.title).nullish(), response: z.string().trim().max(ENTRY_LIMITS.text).nullish() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const fit = await fitNow(tx, input.projectId, input.lessonId);
      const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const riskId = (
        await tx.execute<{ id: string }>(
          sql`select app.lesson_to_risk(${input.projectId}, ${input.lessonId}, ${fit.score}, ${JSON.stringify(fit.why)}::jsonb, ${today}::date, ${input.title ?? null}, ${input.response ?? null}) as id`,
        )
      ).rows[0]!.id;
      return { riskId };
    }),
  ),

  /**
   * On a new risk's sheet, for the managers (section 14.2): the lessons of other projects, not answered
   * here, that the risk being added matches by the rules of section 14.1, at most three, best first, each with
   * what it cost or saved where that was recorded.
   */
  forRisk: orgProcedure.input(projectInput.extend({ title: z.string().trim().min(3).max(300) })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const manages = (await tx.execute<{ m: boolean }>(sql`select app.manages_project(${input.projectId}) as m`)).rows[0]?.m ?? false;
      if (!manages || ctx.orgRole === 'guest') return [];
      const project = await matchProject(tx, input.projectId);
      const risk: MatchRecord = { kind: 'risk', title: input.title };
      const best = (await candidates(tx, input.projectId))
        .filter((c) => c.answer === null)
        .map((c) => ({ c, fit: lessonFit(asMatch(c), { ...project, records: [risk, ...project.records] }) }))
        .filter(({ fit }) => fit.score >= 2 && fit.why.some((w) => w.kind === 'term' && w.record === risk))
        .sort((a, b) => b.fit.score - a.fit.score || b.c.recorded_on.localeCompare(a.c.recorded_on))
        .slice(0, 3);
      const lessons: { lessonId: string; title: string; projectName: string; costOrSaving: CostOrSaving | null }[] = [];
      for (const { c } of best) {
        const costOrSaving = (await orgLessons(tx, null, { lesson: c.id }))[0]?.costOrSaving ?? null;
        lessons.push({ lessonId: c.id, title: c.title, projectName: c.project_name, costOrSaving });
      }
      return lessons;
    }),
  ),

  /**
   * The lesson a risk was made from, for the managers who read the offer: the organisation's copy, and
   * whether they read the lesson in its own project. Nothing for anyone else or for any other risk.
   */
  riskOrigin: orgProcedure.input(z.object({ riskId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      if (ctx.orgRole === 'guest') return null;
      const offer = (await tx.execute<{ lesson_id: string }>(sql`select lesson_id from lesson_offer where risk_id = ${input.riskId}`)).rows[0];
      if (!offer) return null;
      const lesson = (await orgLessons(tx, null, { lesson: offer.lesson_id }))[0];
      if (!lesson) return null;
      const readsInProject = (await tx.execute(sql`select 1 from register_entry where id = ${offer.lesson_id}`)).rows.length > 0;
      return { lessonId: lesson.id, title: lesson.title, projectName: lesson.projectName, readsInProject };
    }),
  ),
});
