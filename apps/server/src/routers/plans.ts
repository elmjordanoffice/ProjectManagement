/**
 * The plan set (docs/plan-set.md): drafting each plan from the confirmed facts, editing it section
 * by section, the second opinion and the manager's answers, approving, new versions and exports.
 * From step 3b the stakeholder register, the responsibility matrix, the risk register and the
 * communication plan are drawn from the live registers (docs/spaces-and-registers.md section 13):
 * a manager opening one composes its draft from the confirmed rows, and they are never drafted,
 * edited or started again here.
 * The manager and co-manager draft, edit and answer; the project manager alone approves; team
 * members and the sponsor read approved versions. Row-level security enforces all of it
 * (migration 0005); these procedures check first so a refusal reads clearly.
 */
import { sql, type Tx } from '@almodeer/db';
import { FIXTURE_MODEL, PLANNING_PROMPT_VERSIONS, type AiSetup } from '@almodeer/ai';
import {
  CHALLENGE_RESPONSES,
  checkPlan,
  composePlan,
  composeRegisterPlan,
  isRegisterPlan,
  planChanges,
  gapRemains,
  hasDeputyWords,
  isGapCheck,
  PLAN_KINDS,
  planGaps,
  parsePlanContent,
  planContentSchema,
  projectDayOf,
  scheduleMatchesPlan,
  sectionDef,
  summarisePlan,
  type ChallengeResponse,
  type PlanCheckCode,
  type PlanContent,
  type PlanKind,
  type PlanRef,
  type PlanSummary,
  type ProjectClock,
} from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated, requireManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { recordEvent } from '../living/actions';
import { startedOf } from '../plans/started';
import { acceptanceFacts, composeWords, confirmedFactCount, loadBrief, loadMilestones, milestonesOf, newEntryId, planMarks } from '../plans/brief';
import { mergeSectionEdit } from '../plans/edit';
import { EXPORT_FORMATS } from '../exports/links';
import { signExportLink } from '../plans/export';
import { lateWorkIn } from '../plan/catchUp';
import { dayOrNone, keptDay, projectClock } from '../plan/clock';
import { loadSnapshot, saveBaseline } from './plan';
import { composeDraft, registerPlanData, unengaged, withoutOwn } from '../plans/fromRegisters';

const projectInput = z.object({ projectId: z.uuid() });
const kindInput = z.enum(PLAN_KINDS);
const languageInput = z.enum(['en', 'ar']);

export type PlanStatus = 'none' | 'draft' | 'approved' | 'changes';
export type RunState = 'queued' | 'running' | 'succeeded' | 'failed';

/** The database's own words when it refuses: its code, message and detail. */
function refusal(error: unknown): { code?: string; message?: string } {
  const e = error as { code?: string; message?: string; cause?: { code?: string; message?: string } };
  return e.cause?.code ? { code: e.cause.code, message: e.cause.message } : { code: e.code, message: e.message };
}

const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });

async function rolesIn(tx: Tx, projectId: string) {
  const row = (
    await tx.execute<{ manages: boolean; approves: boolean; sees: boolean; sprints: 'agile' | 'hybrid' | null }>(
      sql`select app.manages_project(${projectId}) as manages, app.is_project_manager(${projectId}) as approves, app.sees_plan(${projectId}) as sees,
                 (select case when app.works_in_sprints(p.id) and p.approach in ('agile', 'hybrid') then p.approach::text end from project p where p.id = ${projectId}) as sprints`,
    )
  ).rows[0];
  return { manages: row?.manages ?? false, approves: row?.approves ?? false, sees: row?.sees ?? false, sprints: row?.sprints ?? null };
}

/**
 * How a plan is named on a project whose work runs in sprints (docs/delivery-and-agile.md section
 * 17.8): the Schedule of a project in Sprints is its release plan; every other plan keeps its name.
 */
const namedFor = (kind: PlanKind, sprints: 'agile' | 'hybrid' | null) => ({ sprints: sprints !== null, releasePlan: kind === 'schedule' && sprints === 'agile' });

const isOpen = (status: string | null | undefined) => status === 'queued' || status === 'running';

/** A plan drawn from the registers is edited in its register, never here. */
function requireOwnEditor(kind: PlanKind) {
  if (isRegisterPlan(kind)) throw bad('fromRegisters');
}

/** Whether a Deputy run was answered by the hand-written test fixtures, so the app labels its text. */
const handWritten = (model: string | null) => model === FIXTURE_MODEL;

/**
 * Whether a plan's drafted words were written by hand for the tests and the demo. A copy made as the next
 * version keeps them, so every draft of the plan counts. The runs are the managers'; to everyone else it is
 * said by the server itself, which answers with the fixtures only outside production.
 */
async function holdsHandWritten(tx: Tx, documentId: string, ai: AiSetup): Promise<boolean> {
  if (ai.available && handWritten(ai.provider.model)) return true;
  return (await tx.execute(sql`select 1 from plan_run where document_id = ${documentId} and kind = 'draft' and model = ${FIXTURE_MODEL} limit 1`)).rows.length > 0;
}

interface ReviewState {
  runId: string;
  status: RunState;
  errorCode: string | null;
  handWritten: boolean;
  /** The version changed after the review: its points may no longer fit. */
  stale: boolean;
  open: number;
  total: number;
  createdOn: string;
}

/** The latest second opinion on each of these versions. */
async function reviewsOf(tx: Tx, clock: ProjectClock, versions: { id: string; version: number }[]): Promise<Map<string, ReviewState>> {
  const out = new Map<string, ReviewState>();
  if (versions.length === 0) return out;
  const rows = (
    await tx.execute<{
      id: string; plan_version_id: string; status: RunState; error_code: string | null; model: string | null; seen_version: number; created_at: Date; open: number; total: number;
    }>(sql`select distinct on (r.plan_version_id) r.id, r.plan_version_id, r.status, r.error_code, r.model, r.seen_version, r.created_at,
                  (select count(*)::int from plan_challenge c where c.run_id = r.id and c.response = 'open') as open,
                  (select count(*)::int from plan_challenge c where c.run_id = r.id) as total
           from plan_run r where r.kind = 'challenge' and r.plan_version_id = any(${sql.param(versions.map((v) => v.id))}::uuid[])
           order by r.plan_version_id, r.created_at desc, r.id desc`)
  ).rows;
  const rowVersion = new Map(versions.map((v) => [v.id, v.version]));
  for (const r of rows) {
    out.set(r.plan_version_id, {
      runId: r.id,
      status: r.status,
      errorCode: r.error_code,
      handWritten: handWritten(r.model),
      stale: rowVersion.get(r.plan_version_id) !== r.seen_version,
      open: r.open,
      total: r.total,
      createdOn: projectDayOf(clock, r.created_at),
    });
  }
  return out;
}

export interface ChallengeView {
  id: string;
  rowVersion: number;
  origin: 'check' | 'deputy';
  section: string;
  entryId: string | null;
  code: PlanCheckCode | null;
  subject: string | null;
  weakness: string | null;
  why: string | null;
  usually: string | null;
  fix: string | null;
  /** The line that would settle it once it is added to its section. A figure that no record gives is left blank in it (`BLANK`). */
  words: string | null;
  refs: PlanRef[];
  /** Numbers and dates in Deputy's point that its sources and the plan do not contain. */
  unverified: string[];
  response: ChallengeResponse;
  reason: string | null;
  respondedBy: string | null;
  respondedOn: string | null;
}

async function pointsOf(tx: Tx, clock: ProjectClock, runId: string): Promise<ChallengeView[]> {
  const rows = (
    await tx.execute<{
      id: string; version: number; origin: 'check' | 'deputy'; section: string; entry_id: string | null; code: PlanCheckCode | null; subject: string | null;
      weakness: string | null; why: string | null; usually: string | null; fix: string | null; words: string | null; refs: PlanRef[]; unverified: string[]; response: ChallengeResponse;
      reason: string | null; responder: string | null; responded_at: Date | null;
    }>(sql`select c.id, c.version, c.origin, c.section, c.entry_id, c.code, c.subject, c.weakness, c.why, c.usually, c.fix, c.words, c.refs, c.unverified, c.response, c.reason,
                  u.name as responder, c.responded_at
           from plan_challenge c left join app_user u on u.id = c.responded_by
           where c.run_id = ${runId} order by c.origin, c.ordinal, c.id`)
  ).rows;
  return rows.map((r) => ({
    id: r.id, rowVersion: r.version, origin: r.origin, section: r.section, entryId: r.entry_id, code: r.code, subject: r.subject, weakness: r.weakness,
    why: r.why, usually: r.usually, fix: r.fix, words: r.words, refs: r.refs, unverified: r.unverified, response: r.response, reason: r.reason, respondedBy: r.responder,
    respondedOn: dayOrNone(clock, r.responded_at),
  }));
}

/** The people a responsibility matrix column may name: the project's own. */
async function peopleOf(tx: Tx, projectId: string) {
  return (
    await tx.execute<{ id: string; name: string; organisation: string }>(
      sql`select pe.id, pe.name, pa.name as organisation from person pe join party pa on pa.id = pe.party_id where pe.project_id = ${projectId} order by pe.name, pe.id`,
    )
  ).rows;
}

type VersionFacts = {
  id: string;
  project_id: string;
  document_id: string;
  kind: PlanKind;
  status: 'draft' | 'approved' | 'superseded';
  version: number;
  content: unknown;
  run_id: string | null;
  run_status: string | null;
};

async function versionFacts(tx: Tx, versionId: string): Promise<VersionFacts> {
  const row = (
    await tx.execute<VersionFacts>(
      sql`select pv.id, pv.project_id, pv.document_id, d.kind, pv.status, pv.version, pv.content, pv.run_id, r.status as run_status
          from plan_version pv join plan_document d on d.id = pv.document_id left join plan_run r on r.id = pv.run_id
          where pv.id = ${versionId}`,
    )
  ).rows[0];
  if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  return row;
}

/** A draft the manager may change now: not approved, and not being filled in by Deputy. */
function requireEditable(v: VersionFacts) {
  if (v.status !== 'draft') throw bad('noLongerValid');
  if (isOpen(v.run_status)) throw bad('drafting');
}

const store = (content: PlanContent, kind: PlanKind) => ({ content: JSON.stringify(content), summary: JSON.stringify(summarisePlan(kind, content)) });

type AnswerablePoint = {
  id: string;
  project_id: string;
  run_id: string;
  plan_version_id: string;
  status: string;
  origin: 'check' | 'deputy';
  section: string;
  entry_id: string | null;
  code: PlanCheckCode | null;
  response: ChallengeResponse;
  kind: PlanKind;
  content: unknown;
  composed: boolean;
};

/**
 * The points about to be answered, each checked: it exists, its manager is asking, it belongs to the
 * latest second opinion on a draft, and an "accepted" check that names something missing finds it
 * filled in. Several points must all come from the same second opinion.
 */
async function answerablePoints(tx: Tx, ids: string[], response: ChallengeResponse): Promise<AnswerablePoint[]> {
  const unique = [...new Set(ids)];
  const points = (
    await tx.execute<AnswerablePoint>(
      sql`select c.id, c.project_id, c.run_id, c.plan_version_id, v.status, c.origin, c.section, c.entry_id, c.code, c.response, d.kind, v.content, v.composed
          from plan_challenge c join plan_version v on v.id = c.plan_version_id join plan_document d on d.id = v.document_id
          where c.id = any(${sql.param(unique)}::uuid[])`,
    )
  ).rows;
  if (points.length !== unique.length) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
  const first = points[0]!;
  if (points.some((p) => p.run_id !== first.run_id)) throw bad('invalid');
  await requireManager(tx, first.project_id);
  if (first.status !== 'draft') throw bad('noLongerValid');
  const latest = (
    await tx.execute<{ id: string }>(sql`select id from plan_run where plan_version_id = ${first.plan_version_id} and kind = 'challenge' order by created_at desc, id desc limit 1`)
  ).rows[0];
  if (latest?.id !== first.run_id) throw bad('noLongerValid');
  if (response === 'accepted') {
    const content = parsePlanContent(first.kind, first.content);
    // A composed stakeholder register is engaged through the managers' assessments, not a column of its own.
    const assessed = first.composed && first.kind === 'stakeholders';
    const unassessed = assessed ? await unengaged(tx, points.flatMap((p) => (p.code === 'stakeholder_without_engagement' && p.entry_id ? [p.entry_id] : []))) : new Set<string>();
    const missing = points.some(
      (p) =>
        p.origin === 'check' &&
        p.code &&
        isGapCheck(p.code) &&
        (assessed && p.code === 'stakeholder_without_engagement' ? unassessed.has(p.entry_id ?? '') : gapRemains(first.kind, content, { section: p.section, code: p.code, entryId: p.entry_id })),
    );
    if (missing) throw bad('stillMissing');
  }
  return points;
}

/** Adjusting or dismissing a point needs a reason, kept with the plan; accepting or reopening keeps none. */
function reasonFor(response: ChallengeResponse, reason: string | undefined): string | null {
  const needsReason = response === 'adjusted' || response === 'dismissed';
  if (needsReason && !reason) throw bad('reasonRequired');
  return needsReason ? reason! : null;
}

export const plansRouter = router({
  /** The plan set at a glance: each plan's state, for the Charter and plans page. */
  list: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const roles = await rolesIn(tx, input.projectId);
      const ai = ctx.ai();
      if (!roles.sees) return { visible: false as const };
      const docs = (
        await tx.execute<{
          id: string; kind: PlanKind; cur_id: string | null; cur_number: number | null; cur_status: 'draft' | 'approved' | null; cur_version: number | null;
          cur_summary: PlanSummary | null; cur_updated: Date | null; run_status: RunState | null; run_error: string | null; run_model: string | null;
          app_id: string | null; app_number: number | null; app_summary: PlanSummary | null; approved_on: string | null; approved_at: Date | null; approver: string | null; app_composed: boolean | null;
          content: unknown;
        }>(sql`select d.id, d.kind, cur.id as cur_id, cur.number as cur_number, cur.status as cur_status, cur.version as cur_version, cur.summary as cur_summary,
                      cur.updated_at as cur_updated, r.status as run_status, r.error_code as run_error, r.model as run_model,
                      app.id as app_id, app.number as app_number, app.summary as app_summary, app.approved_on::text, app.approved_at, u.name as approver, app.composed as app_composed,
                      case when d.kind in ('scope', 'responsibilities', 'risks') then coalesce(cur.content, app.content) end as content
               from plan_document d
               left join plan_version cur on cur.id = d.current_version_id
               left join plan_run r on r.id = cur.run_id
               left join plan_version app on app.id = d.approved_version_id
               left join app_user u on u.id = app.approved_by
               where d.project_id = ${input.projectId}`)
      ).rows;
      const clock = await projectClock(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const drafts = docs.filter((d) => d.cur_id && d.cur_status === 'draft').map((d) => ({ id: d.cur_id!, version: d.cur_version! }));
      const reviews = roles.manages ? await reviewsOf(tx, clock, drafts) : new Map<string, ReviewState>();
      const byKind = new Map(docs.map((d) => [d.kind, d]));
      return {
        visible: true as const,
        canManage: roles.manages,
        canApprove: roles.approves,
        ai: { available: ai.available },
        factCount: roles.manages ? await confirmedFactCount(tx, input.projectId) : 0,
        /** For the kickoff drafts' tile, which only the managers have. */
        started: roles.manages ? await startedOf(tx, input.projectId) : null,
        plans: PLAN_KINDS.map((kind) => {
          const d = byKind.get(kind);
          const approved = d?.app_id ? { id: d.app_id, number: d.app_number!, approvedOn: keptDay(clock, d.approved_on, d.approved_at)!, approvedBy: d.approver, summary: d.app_summary! } : null;
          // Team members and the sponsor see the approved version only; the draft row is hidden from them.
          const current =
            d?.cur_id && d.cur_status
              ? { id: d.cur_id, number: d.cur_number!, status: d.cur_status, summary: d.cur_summary!, updatedOn: projectDayOf(clock, d.cur_updated!) }
              : approved
                ? { id: approved.id, number: approved.number, status: 'approved' as const, summary: approved.summary, updatedOn: approved.approvedOn }
                : null;
          const status: PlanStatus = !current ? 'none' : current.status === 'approved' ? 'approved' : approved ? 'changes' : 'draft';
          return {
            kind,
            ...namedFor(kind, roles.sprints),
            documentId: d?.id ?? null,
            status,
            current,
            approved,
            /** What the version shown lacks, by its own second opinion's checks: said on the tile, and its bar is not full. */
            gaps: d?.content ? planGaps(kind, parsePlanContent(kind, d.content)) : [],
            /** Drawn from its register: edited there, and composed from its confirmed rows (section 13). */
            fromRegister: isRegisterPlan(kind),
            draftRun: roles.manages && d?.run_status ? { status: d.run_status, errorCode: d.run_error, handWritten: handWritten(d.run_model) } : null,
            review: current && current.status === 'draft' ? (reviews.get(current.id) ?? null) : null,
          };
        }),
      };
    }),
  ),

  /** One plan: a version's sections, its versions, and for managers the second opinion on it. */
  get: orgProcedure.input(projectInput.extend({ kind: kindInput, versionId: z.uuid().optional(), language: languageInput.optional() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const roles = await rolesIn(tx, input.projectId);
      if (!roles.sees) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
      // A plan drawn from a register: a manager's read composes its draft from the confirmed rows first.
      const composedNow = roles.manages && isRegisterPlan(input.kind) ? await composeDraft(tx, ctx.orgId, input.projectId, input.kind, input.language ?? 'en', { evenEmpty: false }) : null;
      const doc = (
        await tx.execute<{ id: string; current_version_id: string | null; approved_version_id: string | null; version: number }>(
          sql`select id, current_version_id, approved_version_id, version from plan_document where project_id = ${input.projectId} and kind = ${input.kind}`,
        )
      ).rows[0];
      const clock = await projectClock(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const versions = doc
        ? (
            await tx.execute<{ id: string; number: number; status: 'draft' | 'approved' | 'superseded'; created_at: Date; approved_on: string | null; approved_at: Date | null; approver: string | null }>(
              sql`select v.id, v.number, v.status, v.created_at, v.approved_on::text, v.approved_at, u.name as approver
                  from plan_version v left join app_user u on u.id = v.approved_by where v.document_id = ${doc.id} order by v.number desc`,
            )
          ).rows.map((v) => ({ id: v.id, number: v.number, status: v.status, createdOn: projectDayOf(clock, v.created_at), approvedOn: keptDay(clock, v.approved_on, v.approved_at), approvedBy: v.approver }))
        : [];
      const chosenId = input.versionId ?? (roles.manages ? doc?.current_version_id : doc?.approved_version_id) ?? null;
      if (input.versionId && !versions.some((v) => v.id === input.versionId)) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const base = { kind: input.kind, ...namedFor(input.kind, roles.sprints), canManage: roles.manages, canApprove: roles.approves, documentId: doc?.id ?? null, versions, fromRegister: isRegisterPlan(input.kind) };
      // The Schedule's dates come from the Project plan, which assumes late work catches up until the
      // project manager moves it: the page says so while that is the case (UX-77).
      const lateWork = input.kind === 'schedule' ? await lateWorkIn(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY) : 0;
      if (!doc || !chosenId) return { ...base, version: null, draftRun: null, review: null, points: [], people: [], scheduleOutOfDate: false, lateWork, marks: [], acceptance: [], changed: null };

      const v = (
        await tx.execute<{
          id: string; number: number; status: 'draft' | 'approved' | 'superseded'; content: unknown; summary: PlanSummary; version: number; created_at: Date; updated_at: Date;
          approved_on: string | null; approved_at: Date | null; approver: string | null; run_status: RunState | null; run_error: string | null; run_model: string | null; composed: boolean;
        }>(sql`select v.id, v.number, v.status, v.content, v.summary, v.version, v.created_at, v.updated_at, v.approved_on::text, v.approved_at, u.name as approver,
                      r.status as run_status, r.error_code as run_error, r.model as run_model, v.composed
               from plan_version v left join app_user u on u.id = v.approved_by left join plan_run r on r.id = v.run_id
               where v.id = ${chosenId}`)
      ).rows[0];
      // A team member reads no version of the risk register or the communication plan (decision E37): they are shown their register instead.
      if (!v && !input.versionId) return { ...base, version: null, draftRun: null, review: null, points: [], people: [], scheduleOutOfDate: false, lateWork, marks: [], acceptance: [], changed: null };
      if (!v) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const review = roles.manages ? ((await reviewsOf(tx, clock, [{ id: v.id, version: v.version }])).get(v.id) ?? null) : null;
      const asRead = (c: PlanContent) => withoutOwn(tx, input.projectId, input.kind, c);
      const content = await asRead(parsePlanContent(input.kind, v.content));
      // A schedule drafted before the Project plan's milestones moved cannot be approved until it shows their dates again.
      const scheduleOutOfDate =
        roles.manages && input.kind === 'schedule' && v.status === 'draft' && v.id === doc.current_version_id
          ? !scheduleMatchesPlan(content, await loadMilestones(tx, input.projectId, ctx.userId, ctx.config.ALMODEER_TODAY))
          : false;
      // For a frozen copy composed from the register: what the register changed since, row by row. For
      // the draft composed after an approval: what it changes in the frozen copy, which approving replaces.
      const frozen =
        isRegisterPlan(input.kind) && roles.manages && v.status === 'draft' && v.composed && doc.approved_version_id
          ? (await tx.execute<{ content: unknown }>(sql`select content from plan_version where id = ${doc.approved_version_id}`)).rows[0]
          : undefined;
      const changed = !isRegisterPlan(input.kind) || !roles.manages
        ? null
        : v.status !== 'draft' && v.composed
          ? planChanges(input.kind, content, await asRead(composedNow ?? composeRegisterPlan(input.kind, await registerPlanData(tx, input.projectId, content.language))))
          : frozen
            ? planChanges(input.kind, await asRead(parsePlanContent(input.kind, frozen.content)), content)
            : null;
      return {
        ...base,
        changed,
        version: {
          id: v.id,
          number: v.number,
          status: v.status,
          rowVersion: v.version,
          composed: v.composed,
          content,
          summary: v.summary,
          isCurrent: v.id === doc.current_version_id,
          /** Deputy's words in it are hand-written test text. A plan composed from its register has none of its own. */
          handWritten: !v.composed && hasDeputyWords(content) && (await holdsHandWritten(tx, doc.id, ctx.ai())),
          createdOn: projectDayOf(clock, v.created_at),
          updatedOn: projectDayOf(clock, v.updated_at),
          approvedOn: keptDay(clock, v.approved_on, v.approved_at),
          approvedBy: v.approver,
        },
        draftRun: roles.manages && v.run_status ? { status: v.run_status, errorCode: v.run_error, handWritten: handWritten(v.run_model) } : null,
        review,
        points: review ? await pointsOf(tx, clock, review.runId) : [],
        people: roles.manages ? await peopleOf(tx, input.projectId) : [],
        scheduleOutOfDate,
        lateWork,
        // Beside the content and never in it: an approved version stays as it was approved, and one it replaced says nothing of today.
        marks: v.status === 'superseded' ? [] : await planMarks(tx, input.projectId, ctx.userId, input.kind, content, ctx.config.ALMODEER_TODAY),
        // The contract's confirmed acceptance criteria, offered as starting text when a deliverable has none (UX-58).
        acceptance: roles.manages && input.kind === 'scope' && v.status === 'draft' ? await acceptanceFacts(tx, input.projectId, content.language) : [],
      };
    }),
  ),

  /**
   * Drafts plans from the confirmed facts. The sections that come from the facts, the team and the
   * Project plan are written now; Deputy fills the rest in the background, when it is set up. An
   * existing draft is replaced; an approved version stays in force and the draft becomes the next.
   */
  draft: orgProcedure
    .input(projectInput.extend({ kinds: z.array(kindInput).min(1).max(PLAN_KINDS.length), language: languageInput }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        if ((await confirmedFactCount(tx, input.projectId)) === 0) throw bad('noFacts');
        const ai = ctx.ai();
        const brief = await loadBrief(tx, input.projectId, ctx.userId, input.language, ctx.config.ALMODEER_TODAY);
        const words = composeWords(input.language, brief.project.currency);
        const kinds = [...new Set(input.kinds)];
        for (const kind of kinds) {
          // A plan drawn from a register is composed from its confirmed rows, never drafted by Deputy.
          if (isRegisterPlan(kind)) {
            await composeDraft(tx, ctx.orgId, input.projectId, kind, input.language, { evenEmpty: true });
            continue;
          }
          let doc = (
            await tx.execute<{ id: string }>(sql`select id from plan_document where project_id = ${input.projectId} and kind = ${kind} for update`)
          ).rows[0];
          if (!doc) {
            doc = (
              await tx.execute<{ id: string }>(sql`insert into plan_document (id, org_id, project_id, kind, created_by)
                                                   values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${kind}, app.user_id()) returning id`)
            ).rows[0]!;
          }
          const draft = (
            await tx.execute<{ id: string; run_id: string | null; run_status: string | null }>(
              sql`select v.id, v.run_id, r.status as run_status from plan_version v left join plan_run r on r.id = v.run_id
                  where v.document_id = ${doc.id} and v.status = 'draft'`,
            )
          ).rows[0];
          if (isOpen(draft?.run_status)) throw bad('drafting');
          if (draft?.run_id) await recordEvent(tx, { type: 'plan_run', id: draft.run_id }, 'superseded');
          const { content, summary } = store(composePlan(kind, brief, words, newEntryId), kind);
          const runId = ai.available
            ? (
                await tx.execute<{ id: string }>(sql`insert into plan_run (id, org_id, project_id, kind, document_id, language, effort, prompt_version, requested_by)
                                                     values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, 'draft', ${doc.id}, ${input.language}, ${ai.effort},
                                                             ${`${PLANNING_PROMPT_VERSIONS.draft_plan}/${kind}`}, app.user_id())
                                                     returning id`)
              ).rows[0]!.id
            : null;
          if (draft) {
            await tx.execute(sql`update plan_version set content = ${content}::jsonb, summary = ${summary}::jsonb, run_id = ${runId}, updated_at = now(), version = version + 1
                                 where id = ${draft.id}`);
          } else {
            const created = (
              await tx.execute<{ id: string }>(sql`insert into plan_version (id, org_id, project_id, document_id, number, content, summary, run_id, created_by)
                                                   values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${doc.id},
                                                           (select coalesce(max(number), 0) + 1 from plan_version where document_id = ${doc.id}),
                                                           ${content}::jsonb, ${summary}::jsonb, ${runId}, app.user_id())
                                                   returning id`)
            ).rows[0]!;
            await tx.execute(sql`update plan_document set current_version_id = ${created.id}, updated_at = now(), version = version + 1 where id = ${doc.id}`);
          }
          if (runId) await tx.execute(sql`insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), ${ctx.orgId}, 'draft_plan', ${runId}, app.user_id())`);
        }
        return { kinds, deputy: ai.available };
      }),
    ),

  /** Saves one section of a draft. Entries the manager wrote or changed become theirs. */
  editSection: orgProcedure
    .input(z.object({ versionId: z.uuid(), rowVersion: z.number().int(), section: z.string().regex(/^[a-z]{1,40}$/), value: z.unknown() }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const v = await versionFacts(tx, input.versionId);
        await requireManager(tx, v.project_id);
        requireOwnEditor(v.kind);
        requireEditable(v);
        const def = sectionDef(v.kind, input.section);
        if (!def) throw bad('invalid');
        const content = parsePlanContent(v.kind, v.content);
        // A section of work in sprints is edited only on a plan that holds it (docs/delivery-and-agile.md section 17.8).
        if (def.sprints && !(input.section in content.sections)) throw bad('invalid');
        const candidate = planContentSchema(v.kind).safeParse({ ...content, sections: { ...content.sections, [input.section]: input.value } });
        if (!candidate.success) throw bad('invalid');
        const people = new Set((await peopleOf(tx, v.project_id)).map((p) => p.id));
        const merged = mergeSectionEdit(content.sections[input.section]!, candidate.data.sections[input.section]!, people);
        let next: PlanContent;
        try {
          next = parsePlanContent(v.kind, { ...content, sections: { ...content.sections, [input.section]: merged } });
        } catch {
          throw bad('invalid');
        }
        const saved = store(next, v.kind);
        const rows = (
          await tx.execute<{ version: number }>(sql`update plan_version set content = ${saved.content}::jsonb, summary = ${saved.summary}::jsonb, updated_at = now(), version = version + 1
                                                    where id = ${v.id} and version = ${input.rowVersion} and status = 'draft' returning version`)
        ).rows;
        return { rowVersion: await expectUpdated(tx, rows, 'plan_version', v.id) };
      }),
    ),

  /** Starts the next version from the approved one. The approved version stays in force until the new one is approved. */
  newVersion: orgProcedure.input(z.object({ documentId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const doc = (
        await tx.execute<{ id: string; project_id: string; approved_version_id: string | null; kind: PlanKind }>(
          sql`select id, project_id, approved_version_id, kind from plan_document where id = ${input.documentId}`,
        )
      ).rows[0];
      if (!doc) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      await requireManager(tx, doc.project_id);
      requireOwnEditor(doc.kind);
      const existing = (await tx.execute<{ id: string }>(sql`select id from plan_version where document_id = ${doc.id} and status = 'draft'`)).rows[0];
      if (existing) return { versionId: existing.id };
      if (!doc.approved_version_id) throw bad('noLongerValid');
      const created = (
        await tx.execute<{ id: string }>(sql`insert into plan_version (id, org_id, project_id, document_id, number, content, summary, created_by)
                                             select app.uuidv7(), org_id, project_id, document_id,
                                                    (select max(number) + 1 from plan_version where document_id = ${doc.id}), content, summary, app.user_id()
                                             from plan_version where id = ${doc.approved_version_id}
                                             returning id`)
      ).rows[0]!;
      await tx.execute(sql`update plan_document set current_version_id = ${created.id}, updated_at = now(), version = version + 1 where id = ${doc.id}`);
      return { versionId: created.id };
    }),
  ),

  /**
   * Approves a draft. The project manager only. Refused while a point of the latest second opinion
   * is unanswered, and, unless the manager confirms, when the version never had one or changed
   * since. Approving the schedule also saves a baseline of the Project plan, so it is refused while
   * the schedule's milestones no longer show the Project plan's dates.
   */
  approve: orgProcedure
    .input(z.object({ versionId: z.uuid(), rowVersion: z.number().int(), withoutReview: z.boolean().default(false) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const v = await versionFacts(tx, input.versionId);
        const latest = (
          await tx.execute<{ seen_version: number }>(
            sql`select seen_version from plan_run where plan_version_id = ${v.id} and kind = 'challenge' order by created_at desc, id desc limit 1`,
          )
        ).rows[0];
        if (latest && v.status === 'draft' && latest.seen_version !== v.version && !input.withoutReview) throw bad('reviewStale');
        let documentRowVersion: number;
        try {
          documentRowVersion = (
            await tx.execute<{ version: number }>(sql`select app.approve_plan(${v.id}, ${input.rowVersion}, ${input.withoutReview}) as version`)
          ).rows[0]!.version;
        } catch (error) {
          const r = refusal(error);
          if (r.code === '22023' && r.message === 'review_missing') throw bad('reviewMissing');
          if (r.code === '22023' && r.message === 'review_running') throw bad('reviewRunning');
          if (r.code === '22023' && r.message === 'review_open') throw bad('reviewOpen');
          throw error;
        }
        if (v.run_id) await recordEvent(tx, { type: 'plan_run', id: v.run_id }, 'approved');
        if (v.kind === 'schedule') {
          // The version is locked now, so this is the content being approved.
          const approved = (await tx.execute<{ content: unknown }>(sql`select content from plan_version where id = ${v.id}`)).rows[0]!;
          // One reading of the Project plan serves both the check and the baseline, so a task edit
          // committed between two readings cannot leave a baseline that differs from this schedule.
          const snapshot = await loadSnapshot(tx, v.project_id, ctx.userId, ctx.config.ALMODEER_TODAY);
          if (!scheduleMatchesPlan(parsePlanContent('schedule', approved.content), await milestonesOf(tx, v.project_id, snapshot))) throw bad('scheduleOutOfDate');
          await saveBaseline(tx, ctx.orgId, v.project_id, ctx.userId, ctx.config.ALMODEER_TODAY, snapshot);
        }
        return { documentRowVersion };
      }),
    ),

  /**
   * Takes a draft schedule's milestones from the Project plan as it is now, so the schedule can be
   * approved with the baseline approving saves. The schedule's other sections are kept; the change
   * means its second opinion no longer covers it.
   */
  refreshMilestones: orgProcedure.input(z.object({ versionId: z.uuid(), rowVersion: z.number().int() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const v = await versionFacts(tx, input.versionId);
      await requireManager(tx, v.project_id);
      requireEditable(v);
      if (v.kind !== 'schedule') throw bad('invalid');
      const content = parsePlanContent('schedule', v.content);
      const brief = await loadBrief(tx, v.project_id, ctx.userId, content.language, ctx.config.ALMODEER_TODAY);
      const composed = composePlan('schedule', brief, composeWords(content.language, brief.project.currency), newEntryId);
      // On a project with sprints, the releases come from the records as they are now too (section 17.8).
      const saved = store({ ...content, sections: { ...content.sections, milestones: composed.sections.milestones!, ...(composed.sections.releases ? { releases: composed.sections.releases } : {}) } }, 'schedule');
      const rows = (
        await tx.execute<{ version: number }>(sql`update plan_version set content = ${saved.content}::jsonb, summary = ${saved.summary}::jsonb, updated_at = now(), version = version + 1
                                                  where id = ${v.id} and version = ${input.rowVersion} and status = 'draft' returning version`)
      ).rows;
      return { rowVersion: await expectUpdated(tx, rows, 'plan_version', v.id) };
    }),
  ),

  /**
   * Asks for a second opinion on a draft: Almodeer's checks now, Deputy's points in the background.
   * An answer the same person gave to the same check in the previous review of this version is kept.
   */
  challenge: orgProcedure.input(z.object({ versionId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const v = await versionFacts(tx, input.versionId);
      await requireManager(tx, v.project_id);
      requireEditable(v);
      const latest = (
        await tx.execute<{ id: string; status: string }>(
          sql`select id, status from plan_run where plan_version_id = ${v.id} and kind = 'challenge' order by created_at desc, id desc limit 1`,
        )
      ).rows[0];
      if (isOpen(latest?.status)) throw bad('reviewRunning');
      const content = parsePlanContent(v.kind, v.content);
      const ai = ctx.ai();
      const runId = (
        await tx.execute<{ id: string }>(sql`insert into plan_run (id, org_id, project_id, kind, document_id, plan_version_id, seen_version, language, effort, prompt_version, requested_by)
                                             values (app.uuidv7(), ${ctx.orgId}, ${v.project_id}, 'challenge', ${v.document_id}, ${v.id}, ${v.version}, ${content.language},
                                                     ${ai.effort}, ${`${PLANNING_PROMPT_VERSIONS.challenge_plan}/${v.kind}`}, app.user_id())
                                             returning id`)
      ).rows[0]!.id;
      const earlier = latest
        ? (
            await tx.execute<{ section: string; code: string; entry_id: string | null; subject: string | null; response: ChallengeResponse; reason: string | null; responded_at: Date }>(
              sql`select section, code, entry_id, subject, response, reason, responded_at from plan_challenge
                  where run_id = ${latest.id} and origin = 'check' and response <> 'open' and responded_by = app.user_id()`,
            )
          ).rows
        : [];
      const keyOf = (c: { section: string; code: string; entry_id: string | null; subject: string | null }) => JSON.stringify([c.section, c.code, c.entry_id, c.subject]);
      const answered = new Map(earlier.map((c) => [keyOf(c), c]));
      let checks = checkPlan(v.kind, content);
      if (v.kind === 'stakeholders' && (await tx.execute<{ composed: boolean }>(sql`select composed from plan_version where id = ${v.id}`)).rows[0]?.composed) {
        // A composed copy leaves the assessments out: the engagement check reads them instead.
        const unassessed = await unengaged(tx, checks.flatMap((c) => (c.code === 'stakeholder_without_engagement' && c.entryId ? [c.entryId] : [])));
        checks = checks.filter((c) => c.code !== 'stakeholder_without_engagement' || unassessed.has(c.entryId ?? ''));
      }
      for (const [i, check] of checks.entries()) {
        const id = (
          await tx.execute<{ id: string }>(sql`insert into plan_challenge (id, org_id, project_id, run_id, plan_version_id, ordinal, origin, section, entry_id, code, subject)
                                               values (app.uuidv7(), ${ctx.orgId}, ${v.project_id}, ${runId}, ${v.id}, ${i}, 'check', ${check.section}, ${check.entryId},
                                                       ${check.code}, ${check.subject?.slice(0, 1000) ?? null})
                                               returning id`)
        ).rows[0]!.id;
        const before = answered.get(keyOf({ section: check.section, code: check.code, entry_id: check.entryId, subject: check.subject?.slice(0, 1000) ?? null }));
        // The check found the gap again, so an earlier "accepted" (filled in) no longer holds.
        if (before && !(before.response === 'accepted' && isGapCheck(check.code))) {
          await tx.execute(sql`update plan_challenge set response = ${before.response}, reason = ${before.reason}, responded_by = app.user_id(), responded_at = ${before.responded_at},
                                 updated_at = now(), version = version + 1 where id = ${id}`);
        }
      }
      if (ai.available) {
        await tx.execute(sql`insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), ${ctx.orgId}, 'challenge_plan', ${runId}, app.user_id())`);
      } else {
        // Deputy is not set up: the review is Almodeer's checks alone, and says so.
        await tx.execute(sql`update plan_run set status = 'succeeded', error_code = 'not_configured', started_at = now(), finished_at = now(), updated_at = now(), version = version + 1
                             where id = ${runId}`);
      }
      return { runId };
    }),
  ),

  /**
   * The manager's answer to a point: accept, adjust (saying how) or dismiss (saying why), or reopen
   * it. A check that names something missing is accepted only once the plan has it (UX-58).
   */
  respond: orgProcedure
    .input(
      z.object({
        challengeId: z.uuid(),
        rowVersion: z.number().int(),
        response: z.enum(CHALLENGE_RESPONSES),
        reason: z.string().trim().max(1000).optional(),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const [c] = await answerablePoints(tx, [input.challengeId], input.response);
        const reason = reasonFor(input.response, input.reason);
        const open = input.response === 'open';
        const rows = (
          await tx.execute<{ version: number }>(sql`update plan_challenge set response = ${input.response}, reason = ${reason},
                                                      responded_by = ${open ? null : sql`app.user_id()`}, responded_at = ${open ? null : sql`now()`},
                                                      updated_at = now(), version = version + 1
                                                    where id = ${c!.id} and version = ${input.rowVersion} returning version`)
        ).rows;
        return { rowVersion: await expectUpdated(tx, rows, 'plan_challenge', c!.id) };
      }),
    ),

  /**
   * One answer for a group of identical points ("Answer all", UX-58), in one transaction. Points
   * already answered one by one are left as they are, so the exceptions stand.
   */
  respondAll: orgProcedure
    .input(
      z.object({
        challengeIds: z.array(z.uuid()).min(1).max(200),
        response: z.enum(['accepted', 'adjusted', 'dismissed']),
        reason: z.string().trim().max(1000).optional(),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const points = await answerablePoints(tx, input.challengeIds, input.response);
        const reason = reasonFor(input.response, input.reason);
        const ids = points.filter((p) => p.response === 'open').map((p) => p.id);
        if (ids.length === 0) return { answered: 0 };
        const rows = (
          await tx.execute<{ id: string }>(sql`update plan_challenge set response = ${input.response}, reason = ${reason}, responded_by = app.user_id(), responded_at = now(),
                                                 updated_at = now(), version = version + 1
                                               where id = any(${sql.param(ids)}::uuid[]) and response = 'open' returning id`)
        ).rows;
        return { answered: rows.length };
      }),
    ),

  /** A five-minute download link for a version in Word or PDF, with headings in English or Arabic. */
  export: orgProcedure
    .input(z.object({ versionId: z.uuid(), format: z.enum(EXPORT_FORMATS), language: languageInput }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        // Row-level security decides who sees which version: managers every one, the team and the sponsor approved ones.
        const visible = (await tx.execute(sql`select 1 from plan_version where id = ${input.versionId}`)).rows.length > 0;
        if (!visible) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        return {
          url: signExportLink(ctx.config.FILE_SIGNING_SECRET, { versionId: input.versionId, format: input.format, language: input.language, userId: ctx.userId, orgId: ctx.orgId }),
        };
      }),
    ),
});
