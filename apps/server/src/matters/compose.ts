/**
 * What needs the person on one project, counted once (docs/ui/house-style.md section 8): the list the
 * page, the sidebar, the rail, the phone's tab and All my projects all read, so the number is the same
 * wherever it shows. The rule is packages/domain/src/matters.ts.
 *
 * Composed as the project's digest is (../today/digest.ts): through the routes each page reads for the
 * role the person holds there, called in process as them, so every route keeps its own checks and the
 * list can hold nothing their own pages would not show. Anyone but the managers gets their matters from
 * their digest alone, which has no question, risk, dependency, check-in or forecast to give.
 */
import { sql } from '@almodeer/db';
import {
  comingUpDays,
  laterRows,
  managerMatters,
  matterLeft,
  readyToMove,
  todayCounts,
  weekOf,
  weekStartOf,
  pastTheContract,
  withNobody,
  type ComingUp,
  type LaterRow,
  type ManagerSources,
  type Matter,
  type MatterPerson,
  type OpenQuestion,
  type QuestionFor,
  type ProjectRole,
  type SponsorAskedBack,
  type TodayProject,
} from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { packExceptions } from '../closure/store';
import { askedBackOn } from '../decisions/askedBack';
import { todayIn } from '../plan/snapshot';
import { refreshStatus } from '../status/pipeline';
import { asPerson, callerFor, heldProject, mattersOfTheirs, notOnProject, readerOf, type DigestContext } from '../today/digest';
import { inOneReading, withSharedLoads } from '../today/shared';
import { clientOf, openQuestions } from './questions';

export interface ProjectMatters {
  project: TodayProject;
  role: ProjectRole;
  /** The project's day. */
  today: string;
  /** In the page's order. How many there are is the number wherever it shows. */
  matters: Matter[];
  /** "When you have time": undated work, never counted. Empty for anyone but the managers. */
  later: LaterRow[];
  /** Everything dated in the next two weeks that no matter already says: for the team, the days of the sprints and the releases alone. Empty for anyone else. */
  comingUp: ComingUp[];
  /** People the project manager may want to talk to, as a count beside the list and never in it; 0 for anyone else. */
  people: number;
}

const sideOf = (kind: string): MatterPerson['side'] => (kind === 'client' || kind === 'vendor' ? kind : kind === 'internal' || kind === 'sponsor' ? 'internal' : 'other');

export function composeMatters(ctx: DigestContext, projectId: string): Promise<ProjectMatters> {
  return withSharedLoads(ctx, async () => {
    const project = await asPerson(ctx, (tx) => heldProject(tx, projectId));
    if (!project?.role) throw notOnProject();
    if (project.archivedOn) throw new TRPCError({ code: 'BAD_REQUEST', message: 'projectArchived' });
    const role = project.role;
    const manages = role === 'manager' || role === 'co_manager';
    // The status is worked out and recorded first, for the change ahead that the managers read; the rest is one reading.
    if (manages) await refreshStatus(ctx.db, ctx.orgId, ctx.userId, projectId, ctx.config.ALMODEER_TODAY);
    return inOneReading(readerOf(ctx), async () => {
      const head = { project: { id: project.id, name: project.name, code: project.code, identity: project.identity, finishesOn: project.finishesOn }, role, today: todayIn(project.timeZone, ctx.config.ALMODEER_TODAY) };
      // What the person put off is left here for every role alike, so no list can forget it.
      const putOff = await putOffUntilLater(ctx, projectId, head.today);
      const kept = (matters: Matter[]) => matters.filter((m) => !matterLeft(m, putOff));
      if (!manages) {
        const theirs = await mattersOfTheirs(ctx, { projectId, role, today: head.today });
        const matters = kept(theirs.matters);
        return { ...head, matters, later: [], comingUp: comingUpDays(theirs.days, matters, head.today), people: 0 };
      }
      const { matters: all, rows, later, people } = await forManagers(ctx, projectId, head.today, role === 'manager');
      const matters = kept(all);
      return { ...head, matters, later, comingUp: comingUpDays(rows, matters, head.today), people };
    });
  });
}

/** The questions the contract leaves open on a project, joined, and who at the client to ask. */
export function questionsOn(ctx: DigestContext, projectId: string): Promise<{ questions: OpenQuestion[]; for: QuestionFor | null }> {
  return inOneReading(readerOf(ctx), async () => {
    const call = await callerFor(ctx);
    const raid = (await call.registers.entries({ projectId, view: 'raid' })).entries;
    return { questions: await openQuestions(ctx, call, projectId, raid), for: await clientOf(ctx, projectId) };
  });
}

/** The parts of matters the person has put off to a day that has not come. */
async function putOffUntilLater(ctx: DigestContext, projectId: string, today: string): Promise<ReadonlySet<string>> {
  const { rows } = await asPerson(ctx, (tx) => tx.execute<{ put_off: Record<string, string> }>(sql`select put_off from last_seen where project_id = ${projectId} and user_id = app.user_id() and space = 'matters'`));
  return new Set(Object.entries(rows[0]?.put_off ?? {}).filter(([, until]) => until > today).map(([part]) => part));
}

/** What the managers' own pages hold of the project: its matters, and the dated and undated work around them. */
async function forManagers(ctx: DigestContext, projectId: string, today: string, pm: boolean): Promise<{ matters: Matter[]; rows: ComingUp[]; later: LaterRow[]; people: number }> {
  const call = await callerFor(ctx);
  const input = { projectId };
  // Asked for together, so what they ask of the database goes in a few trips rather than one for each (`withReading`).
  const raidLog = call.registers.entries({ projectId, view: 'raid' }).then((r) => r.entries);
  const [
    list, plan, raid, questions, reading, decisions, changes, deliveries, dates, move, moments, { lines: due }, prompts, plans, outgoing, drafting, asked, week,
    lessons, approach, gaps, rehearsal, readiness, warning, briefs,
  ] = await Promise.all([
    call.commitments.list(input),
    call.plan.get(input),
    raidLog,
    raidLog.then((entries) => openQuestions(ctx, call, projectId, entries)),
    call.reading.state(input),
    call.decisions.list(input),
    call.changes.list(input),
    call.acceptance.forProject(input),
    call.dates.view(input),
    call.plan.moveUnfinishedPreview(input),
    call.sprintMoments.today(input),
    call.benefits.due(input),
    pm ? call.people.prompts(input).then((p) => p.prompts.length) : 0,
    call.plans.list(input),
    pm ? call.outgoing.list({ projectId, view: 'outgoing' }) : null,
    call.drafting.state(input),
    call.notHeard.askedForDate(input),
    asPerson(ctx, async (tx) => {
      const { rows } = await tx.execute<{ working_weekdays: number[] }>(sql`select working_weekdays from project where id = ${projectId}`);
      return weekOf(today, weekStartOf(rows[0]!.working_weekdays));
    }),
    call.lessons.offers(input),
    call.approach.get(input),
    call.gaps.list(input),
    call.rehearsal.offer(input),
    pm ? call.readiness.get(input) : null,
    call.status.warning(input),
    call.briefs.list(input),
  ]);
  const counts = todayCounts({ manages: true, pm, reading, plans, commitments: list, dates, outgoing, deliveries, decisions, changes, drafting, prompts })!;

  const open = decisions.decisions.filter((d) => d.status === 'open');
  const toMake = (d: (typeof open)[number]) => ({ decisionId: d.id, question: d.question, decideBy: d.decideBy });
  const withSponsor = open.filter((d) => d.askedOfSponsor);
  const askedBack = withSponsor.length ? await asPerson(ctx, (tx) => askedBackOn(tx, projectId, ctx.config.ALMODEER_TODAY)) : new Map<string, SponsorAskedBack>();
  const exceptions = await asPerson(ctx, (tx) => packExceptions(tx, projectId));
  const sources: ManagerSources = {
    pm,
    today,
    factsToCheck: reading.counts?.proposed ?? 0,
    reading: reading.run?.id ?? null,
    commitments: list.commitments,
    people: new Map(list.people.map((p) => [p.id, { name: p.name, side: sideOf(p.partyKind), account: p.hasAccount, here: p.onProject }])),
    asked: new Map(asked.map((a) => [a.taskId, { on: a.askedOn }])),
    slips: decisions.decisions.filter((d) => d.kind === 'slip').map((d) => ({ id: d.id, taskId: d.taskId, raisedOn: d.raisedOn, open: d.status === 'open' })),
    questions,
    questionsFor: questions.length > 0 ? await clientOf(ctx, projectId) : null,
    deliveries: deliveries.deliveries
      .filter((d) => d.reviewState === 'ended')
      .map((d) => ({ id: d.id, taskId: d.task.id, taskName: d.task.name, round: d.round, deliveredOn: d.deliveredOn, reviewDue: d.reviewDue })),
    sponsorAsks: withSponsor.map((d) => { const back = askedBack.get(d.id); return { ...toMake(d), askedBack: back && !back.answered ? back : null }; }),
    exceptions,
    requests: changes.log.filter((c) => c.status === 'assessing').map((c) => ({ changeId: c.id, title: c.request, assessBy: c.assessBy })),
    toCarry: changes.log.flatMap((c) => {
      const parts = (c.parts ?? []).flatMap((one) => (one.carried ? [] : [one.part]));
      return parts.length ? [{ changeId: c.id, title: c.request, signedOn: c.document?.outcomeOn ?? null, parts }] : [];
    }),
    decisions: open.filter((d) => d.kind === 'general' && !d.askedOfSponsor).map(toMake),
    entries: raid.flatMap((e) => (e.pastItsDate && e.dueOn && (e.kind === 'risk' || e.kind === 'issue' || e.kind === 'dependency') ? [{ entryId: e.id, kind: e.kind, label: e.label, title: e.title, dueOn: e.dueOn }] : [])),
    unassigned: withNobody(plan.tasks, plan.people, today),
    pastContract: pastTheContract(plan.tasks, today),
    unlinked: plan.tasks
      .flatMap(({ unlinked, id, name, deadlines: [due, other], off }) => (unlinked && due ? [{ taskId: id, name, due: due.date, otherDue: other?.date ?? null, ...(off ? { off } : {}), source: due.source, goLive: id === plan.keyDate?.taskId }] : []))
      .sort((a, b) => a.due.localeCompare(b.due)),
    replan: move.updates.length > 0 ? { week, plannedBeforeToday: move.plannedBeforeToday, keyDate: move.keyDate, closeFirst: move.closeFirst } : null,
    sprint: moments.cards.length > 0 ? { cards: moments.cards, sprint: moments.sprint?.number ?? null } : null,
    due,
    accepted: deliveries.acceptedStillOpen,
    lookBacks: decisions.decisions.filter((d) => d.toLookBack).map((d) => ({ decisionId: d.id, question: d.question, lookBackOn: d.lookBackOn!, decidedOn: d.decidedOn })),
  };
  const matters = managerMatters(sources);

  const later = laterRows(counts, {
    gaps: gaps.open.length,
    lessons: lessons.canManage ? lessons.offers.filter((o) => o.answer === null).length : 0,
    rehearse: rehearsal.offered,
    stage: readiness?.visible && readiness.canMove ? readyToMove(readiness.lists, readiness.stage) : null,
    approach: !!approach.asks && !!approach.suggestion,
  });

  const planned = new Set(list.commitments.map((c) => c.taskId));
  const rows: ComingUp[] = [
    ...list.commitments
      .filter((c) => !c.kept && !c.delivered && !c.inProgressSince)
      .map((c): ComingUp => ({
        kind: 'commitment', on: c.due, other: c.otherDue, ...(c.off ? { off: c.off } : {}), taskId: c.taskId, name: c.name, milestone: c.milestone, confidence: c.confidence, waits: c.waitsToStart,
        owners: c.owners.flatMap((o) => { const p = sources.people.get(o.personId); return p ? [{ name: p.name, side: p.side }] : []; }),
      })),
    ...open.filter((d) => d.decideBy && (pm || d.askedOfSponsor)).map((d): ComingUp => ({ kind: 'decision', on: d.decideBy!, decisionId: d.id, question: d.question, withSponsor: d.askedOfSponsor })),
    ...raid.flatMap((e): ComingUp[] => (e.open && e.dueOn && !e.asksIfHeld ? [{ kind: 'entry', on: e.dueOn, entryId: e.id, entryKind: e.kind as 'risk', label: e.label, title: e.title }] : [])),
    // A contract date the Schedule carries is said once, as the commitment that meets it.
    ...[...dates.groups.passed, ...dates.groups.coming_up, ...dates.groups.later].flatMap((r): ComingUp[] => {
      const o = r.occurrence;
      const task = o?.subject?.kind === 'task' ? o.subject.id : (r.planTask?.id ?? null);
      if (!o?.on || o.mark || o.delivered || r.source === 'review' || (task !== null && planned.has(task))) return [];
      return [{ kind: 'contract', on: o.on, ...(o.off ? { off: o.off } : {}), label: r.label, clause: r.sourceLabel.kind === 'clause' ? r.sourceLabel.clause : r.sourceLabel.kind === 'written' ? r.sourceLabel.source : null, ruleId: r.rule?.id ?? null, factId: r.fact?.id ?? null }];
    }),
    ...deliveries.deliveries.flatMap((d): ComingUp[] => ((d.reviewState === 'open' || d.reviewState === 'ends_today') && d.reviewDue ? [{ kind: 'review', on: d.reviewDue, deliveryId: d.id, taskId: d.task.id, taskName: d.task.name }] : [])),
    ...briefs.filter((b) => !b.past).map((b): ComingUp => ({ kind: 'meeting', on: b.meetsOn, briefId: b.id, with: b.with, partyName: b.partyName, title: b.title })),
    ...decisions.decisions.flatMap((d): ComingUp[] => (d.status === 'decided' && d.lookBackOn && d.outcome === null ? [{ kind: 'look_back', on: d.lookBackOn, decisionId: d.id, question: d.question }] : [])),
    ...(warning?.worse ? [{ kind: 'status' as const, on: warning.worse.on, status: warning.worse.status }] : []),
    ...moments.comingUp,
  ];
  return { matters, rows, later, people: prompts };
}
