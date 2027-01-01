/**
 * One project's digest for All my projects (docs/one-today.md sections 7 and 9.3; decisions E137 and
 * E139): what the project's own Today shows the person, under the role they hold there, composed on
 * the server so the app asks once for every project instead of thirty times each.
 *
 * The digest reads through the routes the project's Today reads for that role, called in process
 * through `appRouter.createCaller` with the person's own context, as the register exports do
 * (apps/server/src/registers/exportRoutes.ts). Every route keeps its own checks, `app.project_role`,
 * row-level security and the definer functions' rules, so a digest can hold nothing the same person's
 * project Today would not show them. The status runs first, in a transaction of its own; then every call
 * reads in the digest's one reading (`inOneReading`), so a digest holds one of the pool's connections at a
 * time. Nothing reads across projects in one query, and nothing runs as anyone else but the status
 * pipeline, which every reader's status already uses.
 *
 * Of each answer the digest keeps only what Today's composers need: the counts, ids, dates, names and
 * words of its lines (`TodayDigest`). A commitment says how many wait on it, never who; the people
 * prompts are a count; the only person's id is the reader's own, for a check-in from a line.
 */
import { byRisk, calendarDaysBetween, finishOf, isLateOrAtRisk, isOwnCause, mattersOf, notHeardMoreThanToday, notHeardOnToday, todayCounts, type Commitment, type Matter, type ProjectRole, type SprintDay, type TodayAtRisk, type TodayBrief, type TodayCommitment, type TodayDigest, type TodayOffers, type TodayStatus } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { createCalendar } from '@almodeer/schedule';
import { TRPCError } from '@trpc/server';
import type { appRouter } from '../router';
import type { Context } from '../trpc';
import { readSharedPacks } from '../closure/store';
import { myPerson } from '../commitments/load';
import { todayIn } from '../plan/snapshot';
import { asksOf } from '../routers/sponsor';
import { composeSince, sinceFinish } from '../since/compose';
import { refreshStatus } from '../status/pipeline';
import { readStatus, type StatusView } from '../status/view';
import { inOneReading, runAs, withSharedLoads, type Reader } from './shared';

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
  return runAs(readerOf(ctx), fn);
}

export const readerOf = (ctx: DigestContext): Reader => ({ db: ctx.db, userId: ctx.userId, orgId: ctx.orgId, pinned: ctx.config.ALMODEER_TODAY });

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

/** How many people wait on a commitment, other than the reader: those on the work linked after it. Never who. */
function waitingOn(c: Pick<Commitment, 'waiting' | 'waitingSource'>, me: string | null): number {
  return c.waitingSource === 'linked' ? c.waiting.filter((p) => p !== me).length : 0;
}

/** A commitment as a line carries it, its holder's name in its words where its project's Today names them. */
function commitmentLine(c: Commitment, me: string | null, today: string, nameOf: (personId: string) => string): TodayCommitment {
  return {
    taskId: c.taskId,
    name: c.name,
    milestone: c.milestone,
    due: c.due,
    otherDue: c.otherDue,
    ...(c.off ? { off: c.off } : {}),
    overdue: c.overdue,
    lateBy: c.lateBy,
    reasons: [...c.reasons],
    heldUp: c.heldUp,
    heldUpBy: c.heldUpBy.map((h) => ({ ...h, owners: h.owners.map(nameOf).filter(Boolean), yours: isOwnCause(h, c.owners.map((o) => o.personId), me) })),
    forProjectTeam: false,
    waiting: waitingOn(c, me),
    teamWaits: false,
    downstream: c.downstream,
    row: c.row,
    checkedToday: me !== null && c.owners.some((o) => o.personId === me && o.checkedOn === today),
  };
}

function atRiskLine(c: Commitment, me: string | null, today: string, nameOf: (personId: string) => string): TodayAtRisk {
  return {
    ...commitmentLine(c, me, today, nameOf),
    mine: me !== null && c.owners.some((o) => o.personId === me),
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

/** The commitments late or at risk that matter most on Today: five, most serious first. */
const AT_RISK_SHOWN = 5;

/**
 * A manager's own commitments late or at risk that others wait on, as Run's home names them: theirs, and
 * waited on by someone through the work linked after it.
 */
function managersOwn(list: Awaited<ReturnType<Caller['commitments']['list']>>, nameOf: (id: string) => string): TodayCommitment[] {
  const me = list.myPersonId;
  if (!me || !list.mine) return [];
  const waited = new Set(list.mine.waitingOnMe.flatMap((w) => w.taskIds));
  return list.commitments
    .filter((c) => isLateOrAtRisk(c) && waited.has(c.taskId) && c.owners.some((o) => o.personId === me))
    .sort(byRisk)
    .map((c) => commitmentLine(c, me, list.today, nameOf));
}

/**
 * A client's or vendor's side, as their guest home reads it through their party: what their side owes and
 * has neither kept nor delivered. One that cannot start yet says what it waits for, their own by name and ours as the project team, and is not late.
 */
function guestOwes(party: Awaited<ReturnType<Caller['commitments']['party']>>): TodayCommitment[] {
  return party.commitments
    .filter((c) => c.relation === 'owes')
    .filter((c) => !c.kept && !c.delivered)
    .sort((a, b) => (a.due ?? '9999-12-31').localeCompare(b.due ?? '9999-12-31') || a.name.localeCompare(b.name))
    .map((c, i) => ({
      taskId: c.taskId,
      name: c.name,
      milestone: false,
      due: c.due,
      otherDue: c.otherDue,
      ...(c.off ? { off: c.off } : {}),
      overdue: c.overdue,
      lateBy: c.overdue && c.due ? calendarDaysBetween(c.due, party.today) : 0,
      reasons: c.overdue ? ['overdue' as const] : [],
      heldUp: c.waitsToStart,
      heldUpBy: c.heldUpBy.map((h) => ({ ...h, owners: [], yours: false })),
      forProjectTeam: c.needs > 0,
      waiting: c.waiting.length,
      teamWaits: c.teamWaits,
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
function statusOf(view: StatusView | null, finishesOn: string | null): TodayStatus | null {
  if (!view) return null;
  return {
    status: view.status,
    shown: view.shown,
    since: view.since,
    updated: view.updated,
    finish: view.forecast ? finishOf(view.forecast) : null,
    contract: view.forecast?.contract?.date ?? finishesOn,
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

/** The part of a digest that waits for the person themselves, by the role they hold: what their matters are made of (`mattersOf`). */
type Theirs = Pick<TodayDigest, 'own' | 'wordAsks' | 'moments' | 'due' | 'guest' | 'packs' | 'toSign' | 'given' | 'asks'> & { /** The days of the sprints and the releases, for the team. */ sprintDays: SprintDay[] };
const NOTHING_THEIRS: Theirs = { own: [], wordAsks: [], moments: null, due: [], guest: null, packs: [], toSign: [], given: [], asks: [], sprintDays: [] };

/**
 * What was given to the reader and waits for them: the packs their party answers, the change requests it signs, and what they
 * haven't opened, the newest report given to them by name and the newest payment request given to their party.
 */
async function givenTo(tx: Tx, projectId: string, guest: boolean): Promise<Pick<TodayDigest, 'packs' | 'toSign' | 'given'>> {
  const papers = (
    await tx.execute<{ id: string; kind: 'report' | 'payment_request' | 'change_request'; title: string; sent_on: string }>(
      sql`with papers as (select o.id, o.kind::text as kind, o.title, o.sent_on, o.recipients, o.to_party_id, o.outcome from app.shared_outgoing(${projectId}) o),
               opened as (select unnest(l.opened) as id from last_seen l where l.project_id = ${projectId} and l.user_id = app.user_id() and l.space = 'matters')
          select id, kind, title, sent_on::text from papers
            where kind = 'change_request' and to_party_id = app.guest_party(${projectId}) and outcome is null
          union all
          select * from (
            select distinct on (kind) id, kind, title, sent_on::text from papers
              where id not in (select id from opened)
                and case kind
                  when 'report' then exists (select 1 from person pe where pe.project_id = ${projectId} and pe.user_id = app.user_id() and recipients @> jsonb_build_array(jsonb_build_object('personId', pe.id::text)))
                  when 'payment_request' then to_party_id = app.guest_party(${projectId}) and outcome is null
                  else false end
              order by kind, sent_on desc, id desc) newest
          order by sent_on, id`,
    )
  ).rows;
  const packs = guest ? (await readSharedPacks(tx, projectId)).filter((p) => p.outcome === null) : [];
  const asked = packs.length ? (await tx.execute<{ party: string | null }>(sql`select app.guest_party(${projectId}) as party`)).rows[0]!.party : null;
  return {
    packs: packs.filter((p) => p.to_party_id === asked).map((p) => ({ id: p.id, title: p.title, sentOn: p.sent_on, answerBy: p.content.answerBy })).sort((a, b) => a.answerBy.localeCompare(b.answerBy)),
    toSign: papers.flatMap((p) => (p.kind === 'change_request' ? [{ id: p.id, title: p.title, sentOn: p.sent_on }] : [])),
    given: papers.flatMap((p) => (p.kind === 'change_request' ? [] : [{ id: p.id, kind: p.kind, title: p.title, sentOn: p.sent_on }])),
  };
}

/** What waits for someone who doesn't manage the project; `list` is a team member's commitments. */
async function theirsOn(ctx: DigestContext, call: Caller, { projectId, role, today }: { projectId: string; role: ProjectRole; today: string }): Promise<Theirs> {
  const theirs: Theirs = { ...NOTHING_THEIRS };
  const guest = GUESTS.includes(role);
  let taskNames = new Map<string, string>();
  if (role === 'team') {
    const list = await call.commitments.list({ projectId });
    const names = new Map(list.people.map((p) => [p.id, p.name]));
    taskNames = new Map(list.commitments.map((c) => [c.taskId, c.name]));
    // A team member's own commitments late or at risk, most serious first: their Today's first things.
    theirs.own = list.commitments
      .filter((c) => isLateOrAtRisk(c) && c.owners.some((o) => o.personId === list.myPersonId))
      .sort(byRisk)
      .map((c) => commitmentLine(c, list.myPersonId, today, (id) => names.get(id) ?? ''));
  }
  if (guest) {
    const party = await call.commitments.party({ projectId });
    taskNames = new Map(party.commitments.map((c) => [c.taskId, c.name]));
    // A client answers deliveries; a vendor is asked none.
    theirs.guest = { partyName: party.partyName, owes: guestOwes(party), deliveries: role === 'client_rep' ? await call.acceptance.waiting({ projectId }) : [] };
  }
  if (role !== 'observer') Object.assign(theirs, await asPerson(ctx, (tx) => givenTo(tx, projectId, guest)));
  if (role === 'sponsor') {
    // A project where the person is sponsor gives its questions and values due only: no check-in, confidence, prompt or review (decision E32).
    theirs.asks = await asPerson(ctx, (tx) => asksOf(tx, projectId, today));
  } else {
    const moments = await call.sprintMoments.today({ projectId });
    theirs.moments = moments.cards.length > 0 ? { cards: moments.cards, sprint: moments.sprint?.number ?? null } : null;
    theirs.sprintDays = moments.comingUp;
  }
  // An owner asked for word, other than the managers, who read Not heard yet instead.
  if (role === 'team' || guest) {
    theirs.wordAsks = (await call.notHeard.mine({ projectId })).map((r) => ({ id: r.id, taskId: r.taskId, taskName: taskNames.get(r.taskId) ?? '', askedBy: r.askedBy, askedOn: r.askedOn }));
  }
  theirs.due = (await call.benefits.due({ projectId })).lines;
  return theirs;
}

/** The matters of someone who doesn't manage the project, from the part of their digest they are made of, and the days ahead that no matter may say yet. */
export async function mattersOfTheirs(ctx: DigestContext, on: { projectId: string; role: ProjectRole; today: string }): Promise<{ matters: Matter[]; days: SprintDay[] }> {
  const { sprintDays, ...theirs } = await theirsOn(ctx, await callerFor(ctx), on);
  return { matters: mattersOf({ role: on.role, today: on.today, ...theirs }), days: sprintDays };
}

/**
 * The person's digest of one project. Refused where they hold no role on it (`notOnProject`), so an
 * owner, admin or portfolio lead never reaches a project's lines through it, and for an archived
 * project, whose values due come from `today.archivedDue`.
 */
export function composeDigest(ctx: DigestContext, projectId: string): Promise<TodayDigest> {
  return withSharedLoads(ctx, async () => {
    const project = await asPerson(ctx, (tx) => heldProject(tx, projectId));
    if (!project?.role) throw notOnProject();
    if (project.archivedOn) throw new TRPCError({ code: 'BAD_REQUEST', message: 'projectArchived' });
    // One run of the rule for the row and for "Since you last looked", so both read the same finish; recorded before the reading opens.
    if (!GUESTS.includes(project.role)) await refreshStatus(ctx.db, ctx.orgId, ctx.userId, projectId, ctx.config.ALMODEER_TODAY);
    return inOneReading(readerOf(ctx), () => compose(ctx, project, project.role!));
  });
}

async function compose(ctx: DigestContext, project: Held, role: ProjectRole): Promise<TodayDigest> {
  const projectId = project.id;
  const pinned = ctx.config.ALMODEER_TODAY;
  const personId = await asPerson(ctx, (tx) => myPerson(tx, projectId));
  const today = todayIn(project.timeZone, pinned);
  const call = await callerFor(ctx);
  const manages = MANAGERS.includes(role);
  const guest = GUESTS.includes(role);
  const pm = role === 'manager';
  const { view, run } = guest ? { view: null, run: null } : await readStatus(ctx.db, { orgId: ctx.orgId, userId: ctx.userId, pinned }, projectId);
  // Those who read the plan read the commitments here: the managers. The team's are read with what waits for them.
  const theirs: Theirs = manages ? NOTHING_THEIRS : await theirsOn(ctx, call, { projectId, role, today });

  const digest: TodayDigest = {
    project: { id: project.id, name: project.name, code: project.code, identity: project.identity, finishesOn: project.finishesOn },
    role,
    today,
    status: statusOf(view, project.finishesOn),
    personId,
    counts: null,
    warning: null,
    chooseApproach: false,
    moments: theirs.moments,
    own: theirs.own,
    atRisk: [],
    guest: theirs.guest,
    packs: theirs.packs,
    toSign: theirs.toSign,
    given: theirs.given,
    asks: theirs.asks,
    wordAsks: theirs.wordAsks,
    notHeard: null,
    reviews: [],
    due: theirs.due,
    comingUp: [],
    briefs: [],
    offers: null,
    since: false,
  };

  if (manages) {
    const list = await call.commitments.list({ projectId });
    const names = new Map(list.people.map((p) => [p.id, p.name]));
    const nameOf = (id: string) => names.get(id) ?? '';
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
    digest.own = managersOwn(list, nameOf);
    digest.atRisk = list.commitments.filter(isLateOrAtRisk).sort(byRisk).slice(0, AT_RISK_SHOWN).map((c) => atRiskLine(c, list.myPersonId, today, nameOf));
    const notHeard = await call.notHeard.list({ projectId });
    digest.notHeard = { lines: notHeardOnToday(notHeard.lines), more: notHeardMoreThanToday(notHeard.lines) };
    if (pm) digest.reviews = (await call.privateReview.list({ projectId })).filter((r) => !r.read).map((r) => ({ id: r.id, milestone: r.milestone, milestoneOn: r.milestoneOn }));
    digest.comingUp = (await call.dates.comingUp({ projectId })).rows;
    const until = await asPerson(ctx, (tx) => briefsUntil(tx, projectId, today));
    digest.briefs = (await call.briefs.list({ projectId }))
      .filter((b) => !b.past && b.meetsOn <= until)
      .map((b): TodayBrief => ({ id: b.id, meetsOn: b.meetsOn, with: b.with, partyName: b.partyName, title: b.title }));
    digest.offers = await offersOf(call, projectId);
    const moments = await call.sprintMoments.today({ projectId });
    digest.moments = moments.cards.length > 0 ? { cards: moments.cards, sprint: moments.sprint?.number ?? null } : null;
    digest.due = (await call.benefits.due({ projectId })).lines;
  }

  // The mark on the project's row: its "Since you last looked" holds a line not opened, read without a visit (decision E140).
  const since = await asPerson(ctx, (tx) => composeSince(tx, { projectId, space: role === 'sponsor' ? 'sponsor_home' : 'today', userId: ctx.userId, pinned, finish: sinceFinish(run), readOnly: true }));
  digest.since = !since.firstVisit && since.lines.length > 0;

  return digest;
}
