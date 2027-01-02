/**
 * What the app fetches again after the person changed the plan, kept apart from the hooks so it can be checked without a screen.
 * What somebody else changed is heard of in `lib/catchUp.ts`.
 */
import type { QueryClient, QueryFilters } from '@tanstack/react-query';
import { freshen } from '../lib/freshen';
import type { useTRPC } from '../lib/trpc';

/**
 * Everything read from the plan: the plan and the workload; the pages of work in
 * sprints; the commitments, people prompts and meeting briefs composed from it on every read; and the contract dates, deliveries,
 * payment requests and Deputy's log, because dates follow plan tasks, deliveries are recorded on
 * milestones, and the Overview's next step asks for an accepted milestone to be marked done; and the project's people.
 */
const readFromPlan = (trpc: ReturnType<typeof useTRPC>): readonly QueryFilters[] => [
  trpc.plan.pathFilter(),
  trpc.tasks.pathFilter(),
  trpc.commitments.pathFilter(),
  // Whom someone waits to hear a date from: giving one, or finishing the work, answers it.
  trpc.notHeard.pathFilter(),
  trpc.people.pathFilter(),
  trpc.briefs.pathFilter(),
  // What needs the person, whose number stands in the frame.
  trpc.matters.pathFilter(),
  // Someone else's edit, approval or answer in the plan set, or a change it is checked against.
  trpc.plans.pathFilter(),
  trpc.kickoff.pathFilter(),
  trpc.readiness.pathFilter(),
  trpc.dates.pathFilter(),
  trpc.acceptance.pathFilter(),
  trpc.outgoing.pathFilter(),
  trpc.contract.pathFilter(),
  trpc.deputy.actions.pathFilter(),
  // The registers announce their changes on the same channel: their checks and the drafts waiting move with them.
  trpc.registers.pathFilter(),
  trpc.changes.pathFilter(),
  trpc.gaps.pathFilter(),
  trpc.drafting.pathFilter(),
  // The status, its note and comments, and the sponsor's home: the rule runs again on every change (docs/reports-and-sponsor.md section 9.5).
  trpc.status.pathFilter(),
  trpc.sponsor.pathFilter(),
  trpc.comments.pathFilter(),
  // Work in sprints announces its changes on the same channel: the backlog, the sprints and their board,
  // the flow board and its charts in continuous flow, the releases, the ceremonies' records, the charts
  // and Today's sprint cards.
  trpc.backlog.pathFilter(),
  trpc.sprints.pathFilter(),
  trpc.flow.pathFilter(),
  trpc.releases.pathFilter(),
  trpc.standup.pathFilter(),
  trpc.sprintReview.pathFilter(),
  trpc.retrospective.pathFilter(),
  trpc.agileCharts.pathFilter(),
  trpc.sprintMoments.pathFilter(),
  // Who is on the project, and who was invited: somebody added, corrected, taken back or joined by now.
  trpc.projects.people.pathFilter(),
  trpc.invitations.pathFilter(),
  // A conversion is announced on it too: how the work runs, and so the pages the project offers, changes with it.
  trpc.projects.get.pathFilter(),
  trpc.approach.pathFilter(),
];

/** Fetches all of it again. */
export const refreshFromPlan = (qc: QueryClient, trpc: ReturnType<typeof useTRPC>): Promise<unknown> => Promise.all(readFromPlan(trpc).map((read) => qc.invalidateQueries(read)));

/** The same where another change may follow before the answers are here: one that is still on its way was read before this change, and is dropped, a page's first one too. */
export const freshenFromPlan = (qc: QueryClient, trpc: ReturnType<typeof useTRPC>): Promise<void> => freshen(qc, readFromPlan(trpc));
