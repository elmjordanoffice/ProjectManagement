/**
 * What the app fetches again when the plan's channel says the project changed (usePlanLive), kept
 * apart from the hooks so it can be checked without a screen.
 */
import type { QueryClient } from '@tanstack/react-query';
import type { useTRPC } from '../lib/trpc';

/**
 * Fetches again everything read from the plan: the plan and the workload; the pages of work in
 * sprints; the commitments, people prompts and meeting briefs composed from it on every read; and the contract dates, deliveries,
 * payment requests and Deputy's log, because dates follow plan tasks, deliveries are recorded on
 * milestones, and the Overview's next step asks for an accepted milestone to be marked done; and the project's people.
 */
export function refreshFromPlan(qc: QueryClient, trpc: ReturnType<typeof useTRPC>): Promise<unknown> {
  return Promise.all([
    qc.invalidateQueries(trpc.plan.pathFilter()),
    qc.invalidateQueries(trpc.tasks.pathFilter()),
    qc.invalidateQueries(trpc.commitments.pathFilter()),
    // Whom someone waits to hear a date from: giving one, or finishing the work, answers it.
    qc.invalidateQueries(trpc.notHeard.pathFilter()),
    qc.invalidateQueries(trpc.people.pathFilter()),
    qc.invalidateQueries(trpc.briefs.pathFilter()),
    // What needs the person, whose number stands in the frame.
    qc.invalidateQueries(trpc.matters.pathFilter()),
    // Someone else's edit, approval or answer in the plan set, or a change it is checked against.
    qc.invalidateQueries(trpc.plans.pathFilter()),
    qc.invalidateQueries(trpc.kickoff.pathFilter()),
    qc.invalidateQueries(trpc.readiness.pathFilter()),
    qc.invalidateQueries(trpc.dates.pathFilter()),
    qc.invalidateQueries(trpc.acceptance.pathFilter()),
    qc.invalidateQueries(trpc.outgoing.pathFilter()),
    qc.invalidateQueries(trpc.contract.pathFilter()),
    qc.invalidateQueries(trpc.deputy.actions.pathFilter()),
    // The registers announce their changes on the same channel: their checks and the drafts waiting move with them.
    qc.invalidateQueries(trpc.registers.pathFilter()),
    qc.invalidateQueries(trpc.gaps.pathFilter()),
    qc.invalidateQueries(trpc.drafting.pathFilter()),
    // The status, its note and comments, and the sponsor's home: the rule runs again on every change (docs/reports-and-sponsor.md section 9.5).
    qc.invalidateQueries(trpc.status.pathFilter()),
    qc.invalidateQueries(trpc.sponsor.pathFilter()),
    qc.invalidateQueries(trpc.comments.pathFilter()),
    // Work in sprints announces its changes on the same channel: the backlog, the sprints and their board,
    // the flow board and its charts in continuous flow, the releases, the ceremonies' records, the charts
    // and Today's sprint cards.
    qc.invalidateQueries(trpc.backlog.pathFilter()),
    qc.invalidateQueries(trpc.sprints.pathFilter()),
    qc.invalidateQueries(trpc.flow.pathFilter()),
    qc.invalidateQueries(trpc.releases.pathFilter()),
    qc.invalidateQueries(trpc.standup.pathFilter()),
    qc.invalidateQueries(trpc.sprintReview.pathFilter()),
    qc.invalidateQueries(trpc.retrospective.pathFilter()),
    qc.invalidateQueries(trpc.agileCharts.pathFilter()),
    qc.invalidateQueries(trpc.sprintMoments.pathFilter()),
    // Who is on the project, and who was invited: somebody added, corrected, taken back or joined by now.
    qc.invalidateQueries(trpc.projects.people.pathFilter()),
    qc.invalidateQueries(trpc.invitations.pathFilter()),
    // A conversion is announced on it too: how the work runs, and so the pages the project offers, changes with it.
    qc.invalidateQueries(trpc.projects.get.pathFilter()),
    qc.invalidateQueries(trpc.approach.pathFilter()),
  ]);
}
