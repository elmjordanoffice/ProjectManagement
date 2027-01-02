import { sql } from '@almodeer/db';
import { z } from 'zod';
import type { OrgRole, ProjectRole } from '@almodeer/domain';
import { authedProcedure, router } from '../trpc';
import type { Tx } from '@almodeer/db';

export interface PendingInvitation {
  id: string;
  orgId: string;
  orgName: string;
  projectId: string | null;
  projectName: string | null;
  orgRole: OrgRole;
  projectRole: ProjectRole | null;
  invitedByName: string;
  expiresAt: Date;
}

async function load(tx: Tx) {
  // emailVerified: whether the sign-in confirmed the address. Without it no invitation is shown, and
  // the invitation page says why.
  const row = (
    await tx.execute<{ id: string; email: string; name: string; locale: 'en' | 'ar' | null; appearance: 'system' | 'light' | 'dark'; vibration: boolean; one_key_shortcuts: boolean; email_verified: boolean }>(
      sql`select id, email, name, locale, appearance, vibration, one_key_shortcuts, email_verified from app_user where id = app.user_id()`,
    )
  ).rows[0];
  const user = row && { id: row.id, email: row.email, name: row.name, locale: row.locale, appearance: row.appearance, vibration: row.vibration, oneKeyShortcuts: row.one_key_shortcuts, emailVerified: row.email_verified };
  const organisations = (
    await tx.execute<{ id: string; name: string; kind: 'company' | 'personal'; role: OrgRole }>(
      sql`select o.id, o.name, o.kind, m.role from membership m join organisation o on o.id = m.org_id
          where m.user_id = app.user_id() order by o.kind, o.name`,
    )
  ).rows;
  const pending = (
    await tx.execute<{
      id: string; org_id: string; org_name: string; project_id: string | null; project_name: string | null;
      org_role: OrgRole; project_role: ProjectRole | null; invited_by_name: string; expires_at: Date;
    }>(sql`select * from app.my_pending_invitations()`)
  ).rows.map(
    (r): PendingInvitation => ({
      id: r.id, orgId: r.org_id, orgName: r.org_name, projectId: r.project_id, projectName: r.project_name,
      orgRole: r.org_role, projectRole: r.project_role, invitedByName: r.invited_by_name, expiresAt: new Date(r.expires_at),
    }),
  );
  return { user, organisations, pending };
}

export const meRouter = router({
  /**
   * The signed-in person, their organisations and the invitations waiting for them. Someone who
   * signs up alone, with nothing waiting, gets a personal organisation (PRD section 3.4).
   */
  get: authedProcedure.query(({ ctx }) =>
    ctx.asUser(async (tx) => {
      let state = await load(tx);
      if (!state.user) return null;
      if (state.organisations.length === 0 && state.pending.length === 0) {
        // A first page asks more than once at the same moment, and another tab may too. They take turns on the
        // person's own row, and whoever comes second finds the organisation the first one made.
        await tx.execute(sql`select 1 from app_user where id = app.user_id() for update`);
        state = await load(tx);
        if (!state.user) return null;
        if (state.organisations.length === 0) {
          // It is called after the person, whose own name may be longer than an organisation's.
          await tx.execute(sql`select app.create_organisation(${[...state.user.name].slice(0, 120).join('')}, 'personal')`);
          state = await load(tx);
        }
      }
      const { user, organisations, pending } = state;
      return user ? { user, organisations, pending } : null;
    }),
  ),

  /** On how many other devices or browsers the person is signed in, and never which. */
  otherDevices: authedProcedure.query(async ({ ctx }) => ({ signedIn: (await ctx.devices?.count()) ?? 0 })),

  /** Signs the person out on all of them. This one stays as it is. */
  signOutOthers: authedProcedure.mutation(async ({ ctx }) => {
    await ctx.devices?.signOut();
    return { signedIn: 0 };
  }),

  updatePreferences: authedProcedure
    .input(z.object({ locale: z.enum(['en', 'ar']).optional(), appearance: z.enum(['system', 'light', 'dark']).optional(), vibration: z.boolean().optional(), oneKeyShortcuts: z.boolean().optional() }))
    .mutation(({ ctx, input }) =>
      ctx.asUser(async (tx) => {
        await tx.execute(sql`update app_user set
            locale = coalesce(${input.locale ?? null}::locale, locale),
            appearance = coalesce(${input.appearance ?? null}::appearance, appearance),
            vibration = coalesce(${input.vibration ?? null}::boolean, vibration),
            one_key_shortcuts = coalesce(${input.oneKeyShortcuts ?? null}::boolean, one_key_shortcuts),
            updated_at = now()
          where id = app.user_id()`);
        return { ok: true };
      }),
    ),

  /**
   * The name the person's account shows, on their comments, approvals and invitations, and on the
   * projects they are on: one person, one name. An archived project keeps the one it has.
   */
  updateProfile: authedProcedure.input(z.object({ name: z.string().trim().min(1).max(200) })).mutation(({ ctx, input }) =>
    ctx.asUser(async (tx) => {
      await tx.execute(sql`update app_user set name = ${input.name}, updated_at = now() where id = app.user_id()`);
      await tx.execute(sql`select app.take_my_name_along()`);
      return { name: input.name };
    }),
  ),
});
