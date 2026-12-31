import type { ApproachChoice } from '@almodeer/domain';
import { runsInSprints } from '../newProject/form';
import type { PlanSnapshot } from '../plan/data';
import { invitationOf, type Invitation, type Party } from '../team/view';

export interface StillNeeds {
  /** Whose invitation is made and hasn't been handed on yet: Almodeer sends no mail itself. */
  invite: string[];
  /** Who has an address, and neither an account nor an invitation. */
  uninvited: string[];
  /** Nobody has chosen how the work runs. */
  way: boolean;
  next: 'sprint' | 'plan';
}

interface Stands {
  plan: { tasks: readonly unknown[]; agile: Pick<NonNullable<PlanSnapshot['agile']>, 'sprints'> | null };
  approach: { choice: ApproachChoice; chosen: boolean };
  parties: readonly Pick<Party, 'people'>[];
  /** The open ones. */
  invitations: readonly Invitation[];
}

/** What a project that has just begun still needs (docs/delivery-and-agile.md section 4.2). Null from its first task or sprint on: then its plan says what comes next. */
export function stillNeeds({ plan, approach, parties, invitations }: Stands): StillNeeds | null {
  if (plan.tasks.length || plan.agile?.sprints.length) return null;
  const people = parties.flatMap((p) => p.people);
  return {
    invite: invitations.filter((i) => !i.handedOn).map((i) => people.find((p) => invitationOf(p, [i]))?.name ?? i.email),
    uninvited: people.filter((p) => p.email && !p.hasAccount && !invitationOf(p, invitations)).map((p) => p.name),
    way: !approach.chosen,
    next: runsInSprints(approach.choice) ? 'sprint' : 'plan',
  };
}
