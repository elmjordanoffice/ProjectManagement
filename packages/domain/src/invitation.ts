import { z } from 'zod';
import { ORG_ROLES, PROJECT_ROLES, ROLES_OPEN_TO_GUESTS, isGuestProjectRole } from './roles';

export const INVITATION_TTL_DAYS = 14;

/** An address as it is kept and compared. */
export const emailInput = z.string().trim().toLowerCase().pipe(z.email().max(254));

/** Input for inviting someone. A guest always joins through a project, with a project role, on behalf of a party. */
export const invitationInput = z
  .object({
    email: emailInput,
    orgRole: z.enum(ORG_ROLES),
    projectId: z.uuid().optional(),
    projectRole: z.enum(PROJECT_ROLES).optional(),
    partyId: z.uuid().optional(),
    /** Somebody the project names already: the address is theirs from then on, and they come from the side they stand on. */
    personId: z.uuid().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.orgRole === 'owner') {
      ctx.addIssue({ code: 'custom', path: ['orgRole'], message: 'ownerNotInvitable' });
    }
    if ((v.projectId == null) !== (v.projectRole == null)) {
      ctx.addIssue({ code: 'custom', path: ['projectRole'], message: 'projectAndRoleTogether' });
    }
    if (v.orgRole === 'guest') {
      if (!v.projectId || !v.projectRole) {
        ctx.addIssue({ code: 'custom', path: ['projectId'], message: 'guestNeedsProject' });
      } else if (!ROLES_OPEN_TO_GUESTS.includes(v.projectRole)) {
        ctx.addIssue({ code: 'custom', path: ['projectRole'], message: 'roleNotOpenToGuests' });
      }
      // What a guest reads is what their party reads, so an observer from outside names theirs too.
      if (!v.partyId) ctx.addIssue({ code: 'custom', path: ['partyId'], message: 'guestNeedsParty' });
    }
    if (v.projectRole && isGuestProjectRole(v.projectRole)) {
      if (v.orgRole !== 'guest') {
        ctx.addIssue({ code: 'custom', path: ['orgRole'], message: 'guestRoleNeedsGuest' });
      }
    }
  });

export function invitationExpiry(from: Date = new Date()): Date {
  return new Date(from.getTime() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000);
}
