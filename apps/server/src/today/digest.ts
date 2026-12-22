/**
 * One project's digest for All my projects (docs/one-today.md sections 7 and 9.3; decisions E137 and
 * E139): what the project's own Today shows the person, under the role they hold there, composed on
 * the server so the app asks once for every project instead of thirty times each.
 *
 * The digest reads through the routes the project's Today reads for that role, called in process
 * through `appRouter.createCaller` with the person's own context, as the register exports do
 * (apps/server/src/registers/exportRoutes.ts). Every route keeps its own checks, `app.project_role`,
 * row-level security and the definer functions' rules, so a digest can hold nothing the same person's
 * project Today would not show them. The calls run one after another, so a digest holds one of the
 * pool's connections at a time. Nothing reads across projects in one query, and nothing runs as anyone
 * else but the status pipeline, which every reader's status already uses.
 *
 * Of each answer the digest keeps only what Today's composers need: the counts, ids, dates, names and
 * words of its lines (`TodayDigest`). A commitment says how many wait on it, never who; the people
 * prompts are a count; the only person's id is the reader's own, for a check-in from a line.
 */
import { byRisk, isAtRisk, todayCounts, type Commitment, type ProjectRole, type TodayAtRisk, type TodayBrief, type TodayCommitment, type TodayDigest, type TodayOffers, type TodayStatus } from '@almodeer/domain';
import { sql, withContext, type Tx } from '@almodeer/db';
import { createCalendar } from '@almodeer/schedule';
import { TRPCError } from '@trpc/server';
import type { appRouter } from '../router';
import type { Context } from '../trpc';
import { myPerson } from '../commitments/load';
import { todayIn } from '../plan/snapshot';
import { asksOf, milestonesOf } from '../routers/sponsor';
import { composeSince } from '../since/compose';
import { readStatus } from '../status/view';
import { withSharedLoads } from './shared';

type Caller = ReturnType<typeof appRouter.createCaller>;

/** Who asks, and how: the request's own context, so each route runs as the person, in the organisation open. */
export type DigestContext = Pick<Context, 'db' | 'config' | 'ai' | 'files'> & { userId: string; orgId: string };

/**
 * The app's routes, called in process as the person. The router is read when first called rather than
 * imported, since it holds the route that calls it.
 */
export async function callerFor(ctx: DigestContext): Promise<Caller> {
  const { appRouter } = await import('../router');
  return appRouter.createCaller({ db: ctx.db, config: ctx.config, userId: ctx.userId, orgId: ctx.orgId, ai: ctx.ai, files: ctx.files });
}

/** Runs `fn` as the person, in the organisation open, with the pinned day where tests pin it. */
export function asPerson<T>(ctx: DigestContext, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return withContext(ctx.db, { userId: ctx.userId, orgId: ctx.orgId }, async (tx) => {
    const pinned = ctx.config.ALMODEER_TODAY;
    if (pinned) await tx.execute(sql`select set_config('app.today', ${pinned}, true)`);
    return fn(tx);
  });
}

/** The project as the person reads it, with the role they hold on it; null when they cannot read it. */
export interface Held {
  id: string;
  name: string;
  code: string;
  identity: number;
  finishesOn: string | null;
  archivedOn: string | null;
  timeZone: string;
  role: ProjectRole | null;
}

export async function heldProject(tx: Tx, projectId: string): Promise<Held | null> {
  const row = (
    await tx.execute<{ id: string; name: string; code: string; identity: number; finishes_on: string | null; archived_on: string | null; time_zone: string; role: ProjectRole | null }>(
      sql`select p.id, p.name, p.code, p.identity, p.finishes_on::text, p.archived_on::text, p.time_zone, app.project_role(p.id)::text as role
          from project p where p.id = ${projectId} and p.org_id = app.org_id()`,
    )
  ).rows[0];
  return row ? { id: row.id, name: row.name, code: row.code, identity: row.identity, finishesOn: row.finishes_on, archivedOn: row.archived_on, timeZone: row.time_zone, role: row.role } : null;
}

/** A project where the person holds no role is refused, whatever else they may read of it (decision E137). */
export const notOnProject = () => new TRPCError({ code: 'FORBIDDEN', message: 'notOnProject' });

const MANAGERS: readonly ProjectRole[] = ['manager', 'co_manager'];
const GUESTS: readonly ProjectRole[] = ['client_rep', 'vendor_rep'];

const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** How many people wait on a commitment, other than the reader: those on the work linked after it. Never who. */
function waitingOn(c: Pick<Commitment, 'waiting' | 'waitingSource'>, me: string | null): number {
  return c.waitingSource === 'linked' ? c.waiting.filter((p) => p !== me).length : 0;
}

/** A commitment as a line carries it, its holder's name in its words where its project's Today names them. */
function commitmentLine(c: Commitment, me: string | null, today: string, nameOf: (personId: string) => string): TodayCommitment {
  return {
    taskId: c.taskId,
    name: c.name,
    due: c.due,
    overdue: c.overdue,
    lateBy: c.lateBy,
    reasons: [...c.reasons],
    heldUpBy: c.heldUpBy ? { taskId: c.heldUpBy.taskId, name: c.heldUpBy.name, owners: c.heldUpBy.owners.map(nameOf).filter(Boolean), lateBy: c.heldUpBy.lateBy } : null,
    waiting: waitingOn(c, me),
    downstream: c.downstream,
    row: c.row,
    checkedToday: me !== null && c.owners.some((o) => o.personId === me && o.checkedOn === today),
  };
}

function atRiskLine(c: Commitment, today: string, nameOf: (personId: string) => string): TodayAtRisk {
  return {
    ...commitmentLine(c, null, today, nameOf),
    owners: c.owners.map((o) => ({ name: nameOf(o.personId), confidence: o.confidence, checkedOn: o.checkedOn })),
    confidence: c.confidence,
    confidenceOn: c.confidenceOn,
    expectedOn: c.expectedOn,
    stale: c.stale,
    dueSource: c.dueSource,
    finish: c.finish,
    inProgressSince: c.inProgressSince,
  };
}

/** The commitments at risk that matter most on Today: five, most serious first. */
const AT_RISK_SHOWN = 5;

/**
 * A manager's own stuck commitments that others wait on, as Run's home names them: theirs, started
 * (done, under way, or planned to start by today), at risk, and waited on by someone through the work
 * linked after it. The plan's start dates are read only when one of them has no progress yet.
 */
async function managersOwn(call: Caller, projectId: string, list: Awaited<ReturnType<Caller['commitments']['list']>>, nameOf: (id: string) => string): Promise<TodayCommitment[]> {
  const me = list.myPersonId;
  if (!me || !list.mine) return [];
  const waited = new Set(list.mine.waitingOnMe.flatMap((w) => w.taskIds));
  const stuck = list.commitments.filter((c) => !c.kept && c.reasons.length > 0 && waited.has(c.taskId) && c.owners.some((o) => o.personId === me));
  let starts = new Map<string, string>();
  if (stuck.some((c) => c.percentComplete <= 0)) starts = new Map((await call.plan.get({ projectId })).tasks.map((t) => [t.id, t.start]));
  return stuck
    .filter((c) => c.percentComplete > 0 || (starts.get(c.taskId) ?? '9999-12-31') <= list.today)
    .sort(byRisk)
    .map((c) => commitmentLine(c, me, list.today, nameOf));
}

/** A client's or vendor's side, as their guest home reads it through their party: what their side owes and has not kept. */
function guestOwes(party: Awaited<ReturnType<Caller['commitments']['party']>>): TodayCommitment[] {
  return party.commitments
    .filter((c) => c.relation === 'owes' && !c.kept)
    .sort((a, b) => (a.due ?? '9999-12-31').localeCompare(b.due ?? '9999-12-31') || a.name.localeCompare(b.name))
    .map((c, i) => ({
      taskId: c.taskId,
      name: c.name,
      due: c.due,
      overdue: c.overdue,
      lateBy: c.overdue && c.due ? daysBetween(c.due, party.today) : 0,
      reasons: c.overdue ? ['overdue' as const] : [],
      heldUpBy: null,
      waiting: c.waiting.length,
      downstream: 0,
      row: i,
      checkedToday: c.owners.some((o) => o.checkedOn === party.today),
    }));
}

/** The last day of "the next two working days": a brief for a meeting up to then is prepared for the managers now. */
async function briefsUntil(tx: Tx, projectId: string, today: string): Promise<string> {
  const row = (await tx.execute<{ working_weekdays: number[]; holidays: string[] }>(sql`select working_weekdays, holidays::text[] as holidays from project where id = ${projectId}`)).rows[0]!;
  const calendar = createCalendar({ workingWeekdays: row.working_weekdays, holidays: row.holidays });
  return calendar.nextWorkday(calendar.nextWorkday(today));
}

/** The status as the person reads it, for the project's row; null for a guest, who reads none. */
async function statusOf(ctx: DigestContext, projectId: string, finishesOn: string | null): Promise<TodayStatus | null> {
  const { view, run } = await readStatus(ctx.db, { orgId: ctx.orgId, userId: ctx.userId, pinned: ctx.config.ALMODEER_TODAY }, projectId);
  if (!view) return null;
  // The milestone carrying the contract date, done (finished, or owed to a party and accepted, as the
  // run's evidence holds it): the day its progress reached 100%, as the portfolio reads it, where the
  // person reads the plan; else the day it finished on the Schedule, as the sponsor's home reads it.
  const key = view.forecast?.key?.taskId;
  const task = run && key ? run.read.evidence.schedule.tasks.find((t) => t.id === key) : undefined;
  const done = !!task && (task.percentComplete >= 100 || (task.owedToParty && run!.read.evidence.accepted.includes(task.id)));
  const actual = done
    ? await asPerson(ctx, async (tx) => (await tx.execute<{ on: string | null }>(sql`select actual_finish_on::text as on from plan_task where id = ${key}`)).rows[0]?.on ?? null)
    : null;
  const doneOn = done ? (actual ?? milestonesOf(run!).find((m) => m.key)?.doneOn ?? null) : null;
  return {
    status: view.status,
    since: view.since,
    updated: view.updated,
    likely: view.forecast?.likely ?? view.forecast?.earliest ?? null,
    contract: view.forecast?.contract?.date ?? finishesOn,
    doneOn,
  };
}

/** The offers under "Show more": a lesson from an earlier project, rehearsing how it could fail, and moving unfinished work. */
async function offersOf(call: Caller, projectId: string): Promise<TodayOffers> {
  const lessons = await call.lessons.offers({ projectId });
  const open = lessons.canManage ? lessons.offers.filter((o) => o.answer === null) : [];
  const rehearsal = await call.rehearsal.offer({ projectId });
  const move = await call.plan.moveUnfinishedPreview({ projectId });
  return {
    lesson: open[0] ?? null,
    moreLessons: Math.max(0, open.length - 1),
    rehearse: rehearsal.offered,
    moveUnfinished: move.updates.length > 0 ? { plannedBeforeToday: move.plannedBeforeToday, keyDate: move.keyDate, closeFirst: move.closeFirst } : null,
  };
}

/**
 * The person's digest of one project. Refused where they hold no role on it (`notOnProject`), so an
 * owner, admin or portfolio lead never reaches a project's lines through it, and for an archived
 * project, whose values due come from `today.archivedDue`.
 */
export function composeDigest(ctx: DigestContext, projectId: string): Promise<TodayDigest> {
  return withSharedLoads(ctx, () => compose(ctx, projectId));
}

async function compose(ctx: DigestContext, projectId: string): Promise<TodayDigest> {
  const pinned = ctx.config.ALMODEER_TODAY;
  const head = await asPerson(ctx, async (tx) => {
    const project = await heldProject(tx, projectId);
    if (!project?.role) return null;
    return { project, role: project.role, personId: await myPerson(tx, projectId) };
  });
  if (!head) throw notOnProject();
  if (head.project.archivedOn) throw new TRPCError({ code: 'BAD_REQUEST', message: 'projectArchived' });
  const { project, role, personId } = head;
  const today = todayIn(project.timeZone, pinned);
  const call = await callerFor(ctx);
  const manages = MANAGERS.includes(role);
  const guest = GUESTS.includes(role);
  const pm = role === 'manager';

  const digest: TodayDigest = {
    project: { id: project.id, name: project.name, code: project.code, identity: project.identity, finishesOn: project.finishesOn },
    role,
    today,
    status: guest ? null : await statusOf(ctx, projectId, project.finishesOn),
    personId,
    counts: null,
    warning: null,
    chooseApproach: false,
    moments: null,
    own: [],
    atRisk: [],
    guest: null,
    asks: [],
    wordAsks: [],
    notHeard: null,
    reviews: [],
    due: [],
    comingUp: [],
    briefs: [],
    offers: null,
    since: false,
  };

  // Those who read the plan read the commitments: the managers, the team and the sponsor (whose lines here are only their questions).
  const list = manages || role === 'team' ? await call.commitments.list({ projectId }) : null;
  const names = new Map((list?.people ?? []).map((p) => [p.id, p.name]));
  const nameOf = (id: string) => names.get(id) ?? '';

  if (manages && list) {
    digest.counts = todayCounts({
      manages,
      pm,
      reading: await call.reading.state({ projectId }),
      plans: await call.plans.list({ projectId }),
      commitments: list,
      dates: await call.dates.view({ projectId }),
      outgoing: pm ? await call.outgoing.list({ projectId, view: 'outgoing' }) : null,
      deliveries: await call.acceptance.forProject({ projectId }),
      decisions: await call.decisions.list({ projectId }),
      changes: await call.changes.list({ projectId }),
      drafting: await call.drafting.state({ projectId }),
      // The prompts as they stand: opening All my projects records new ones through `today.prepare`, as a project's Today does on opening.
      prompts: pm ? (await call.people.prompts({ projectId })).prompts.length : 0,
    });
    digest.warning = await call.status.warning({ projectId });
    const approach = await call.approach.get({ projectId });
    digest.chooseApproach = !!approach.asks && !!approach.suggestion;
    digest.own = await managersOwn(call, projectId, list, nameOf);
    digest.atRisk = list.commitments.filter(isAtRisk).sort(byRisk).slice(0, AT_RISK_SHOWN).map((c) => atRiskLine(c, today, nameOf));
    const notHeard = await call.notHeard.list({ projectId });
    const top = notHeard.lines.filter((l) => l.parentKey === null);
    const shown = top.slice(0, 3);
    digest.notHeard = { lines: shown, more: notHeard.lines.length - shown.length };
    if (pm) digest.reviews = (await call.privateReview.list({ projectId })).filter((r) => !r.read).map((r) => ({ id: r.id, milestone: r.milestone, milestoneOn: r.milestoneOn }));
    digest.comingUp = (await call.dates.comingUp({ projectId })).rows;
    const until = await asPerson(ctx, (tx) => briefsUntil(tx, projectId, today));
    digest.briefs = (await call.briefs.list({ projectId }))
      .filter((b) => !b.past && b.meetsOn <= until)
      .map((b): TodayBrief => ({ id: b.id, meetsOn: b.meetsOn, with: b.with, partyName: b.partyName, title: b.title }));
    digest.offers = await offersOf(call, projectId);
  }

  if (role === 'team' && list) {
    // A team member's own commitments at risk, most serious first: their Today's first things and its ring's items.
    digest.own = list.commitments
      .filter((c) => !c.kept && c.reasons.length > 0 && c.owners.some((o) => o.personId === list.myPersonId))
      .sort(byRisk)
      .map((c) => commitmentLine(c, list.myPersonId, today, nameOf));
  }

  let partyNames = new Map<string, string>();
  if (guest) {
    const party = await call.commitments.party({ projectId });
    partyNames = new Map(party.commitments.map((c) => [c.taskId, c.name]));
    digest.guest = {
      partyName: party.partyName,
      owes: guestOwes(party),
      // A client answers deliveries; a vendor is asked none.
      deliveries: role === 'client_rep' ? await call.acceptance.waiting({ projectId }) : [],
    };
  }

  if (role === 'sponsor') {
    // A project where the person is sponsor gives its questions and values due only: no check-in, confidence, prompt or review (decision E32).
    digest.asks = await asPerson(ctx, (tx) => asksOf(tx, projectId, today));
  } else {
    const moments = await call.sprintMoments.today({ projectId });
    digest.moments = moments.cards.length > 0 ? { cards: moments.cards, sprint: moments.sprint?.number ?? null } : null;
  }

  // An owner asked for word, other than the managers, who read Not heard yet instead.
  if (role === 'team' || guest) {
    const taskName = (id: string) => list?.commitments.find((c) => c.taskId === id)?.name ?? partyNames.get(id) ?? '';
    digest.wordAsks = (await call.notHeard.mine({ projectId })).map((r) => ({ id: r.id, taskId: r.taskId, taskName: taskName(r.taskId), askedBy: r.askedBy, askedOn: r.askedOn }));
  }

  digest.due = (await call.benefits.due({ projectId })).lines;

  // The mark on the project's row: its "Since you last looked" holds a line not opened, read without a visit (decision E140).
  const since = await asPerson(ctx, (tx) => composeSince(tx, { projectId, space: role === 'sponsor' ? 'sponsor_home' : 'today', userId: ctx.userId, pinned, readOnly: true }));
  digest.since = !since.firstVisit && since.lines.length > 0;

  return digest;
}
