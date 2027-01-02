/**
 * Who is on a project that is running (docs/delivery-and-agile.md section 4.5; migration 0193): a manager adds a person, from
 * a company that is there or another one, with an invitation or without, corrects both, takes back what was just added, and
 * takes somebody off the project (migration 0224).
 * The database decides who may, and refuses an archived project.
 */
import { sql } from '@almodeer/db';
import { emailInput, orgRoleFrom, PROJECT_ROLES, ROLES_FROM, type PartyKind } from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { invite } from '../team/invite';
import { orgProcedure, router } from '../trpc';

const name = z.string().trim().min(1).max(200);
const roleTitle = z.string().trim().min(1).max(200).nullable();

export const teamRouter = router({
  /** Adds somebody, with their company where it isn't there yet and an invitation where they will sign in: all of it, or none. */
  add: orgProcedure
    .input(
      z.object({
        projectId: z.uuid(),
        name,
        roleTitle,
        from: z.union([z.object({ partyId: z.uuid() }), z.object({ company: name, kind: z.enum(['vendor', 'partner']) })]),
        invited: z.object({ email: emailInput, role: z.enum(PROJECT_ROLES) }).nullable(),
      }),
    )
    .mutation(({ ctx, input: { projectId, from, invited, ...person } }) =>
      ctx.run(async (tx) => {
        const company =
          'company' in from ? (await tx.execute<{ id: string }>(sql`select app.add_company(${projectId}, ${from.company}, ${from.kind}::party_kind) as id`)).rows[0]!.id : null;
        const partyId = company ?? (from as { partyId: string }).partyId;
        const personId = (await tx.execute<{ id: string }>(sql`select app.add_person(${projectId}, ${partyId}, ${person.name}, ${person.roleTitle}, ${invited?.email ?? null}) as id`)).rows[0]!.id;
        if (!invited) return { personId, companyId: company, invitationId: null };
        const side = (await tx.execute<{ kind: PartyKind }>(sql`select kind from party where id = ${partyId}`)).rows[0]!.kind;
        if (!ROLES_FROM[side].includes(invited.role)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
        const { id } = await invite(tx, ctx, { email: invited.email, orgRole: orgRoleFrom(side, invited.role), projectId, projectRole: invited.role, partyId });
        return { personId, companyId: company, invitationId: id };
      }),
    ),

  /** Takes somebody back who was just added, with the company added for them. Refused, with why, once they were given something. */
  takeBack: orgProcedure.input(z.object({ personId: z.uuid(), companyId: z.uuid().nullable() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await tx.execute(sql`select app.take_back_person(${input.personId})`);
      if (input.companyId) await tx.execute(sql`select app.take_back_company(${input.companyId})`);
      return { ok: true };
    }),
  ),

  /**
   * Takes somebody off the project, and off no other: whoever has an account loses it at once and can be invited again, and
   * what they said and did stays under their name. Whoever has none leaves altogether, or is refused while they have something.
   */
  takeOff: orgProcedure.input(z.object({ personId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await tx.execute(sql`select app.take_off_project(${input.personId})`);
      return { ok: true };
    }),
  ),

  /** Puts a person's name, title or address right. `withdrew`: an invitation to the old address has stopped working. */
  correct: orgProcedure.input(z.object({ personId: z.uuid(), version: z.number().int(), name, roleTitle, email: emailInput.nullable() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = (
        await tx.execute<{ row_version: number; withdrew: boolean }>(
          sql`select row_version, withdrew from app.correct_person(${input.personId}, ${input.version}, ${input.name}, ${input.roleTitle}, ${input.email})`,
        )
      ).rows[0]!;
      return { version: row.row_version, withdrew: row.withdrew };
    }),
  ),

  /** Puts a company's name right. */
  correctCompany: orgProcedure.input(z.object({ partyId: z.uuid(), version: z.number().int(), name })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const { version } = (await tx.execute<{ version: number }>(sql`select app.correct_company(${input.partyId}, ${input.version}, ${input.name}) as version`)).rows[0]!;
      return { version };
    }),
  ),
});
