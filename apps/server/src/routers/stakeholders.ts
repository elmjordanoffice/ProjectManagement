/**
 * The stakeholder register (docs/spaces-and-registers.md section 6.3; migration 0021): who has a
 * stake in the project, their influence and interest, the quarter those put them in, who on our side
 * owns the relationship, and, for the managers alone, their assessments. The managers read every row;
 * the sponsor reads the confirmed rows through app.shared_stakeholders, with the ratings of our
 * side's people left empty and no assessment; nobody else reads any (decision E37). Nobody reads or
 * writes where they themself are placed, or how they stand, a manager neither (migration 0200).
 */
import { ATTITUDES, LEVELS, projectDayOf, stakeholderQuarter, type Attitude, type Level, type RegisterOrigin, type RegisterState, type StakeholderView } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated, requireManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { projectClock } from '../plan/clock';
import { peopleOf, personRef, readersThemself, registerRole } from '../registers/load';

const projectInput = z.object({ projectId: z.uuid() });
const words = (max: number) => z.string().trim().min(1).max(max).nullable();
const level = z.enum(LEVELS).nullable();
const ratings = z.object({ role: words(200), influence: level, interest: level, relationshipOwnerId: z.uuid().nullable() });

type Row = {
  id: string; person_id: string | null; group_name: string | null; party_id: string; party_name: string; our_side: boolean; role: string | null;
  influence: Level | null; interest: Level | null; relationship_owner_id: string | null; state: RegisterState; origin: RegisterOrigin; why: string | null; version: number;
  a_id: string | null; attitude: Attitude | null; engagement_now: Level | null; engagement_wanted: Level | null; needs: string | null; approach: string | null;
  assessed_by: string | null; assessed_at: Date | null; earlier: boolean;
};

/** Whose place a manager gives: anybody's but their own. */
function requireNotOwnPlace(own: boolean, { influence, interest }: z.infer<typeof ratings>) {
  if (own && (influence || interest)) throw new TRPCError({ code: 'FORBIDDEN', message: 'notAllowed' });
}

/** Every row as the managers read it, with its newest assessment. Of their own row they read neither the place they were given, nor why, nor an assessment. */
async function managersRows(tx: Tx, projectId: string): Promise<Row[]> {
  return (
    await tx.execute<Row>(
      sql`select s.id, s.person_id, s.group_name, s.party_id, pa.name as party_name, pa.kind in ('internal', 'sponsor') as our_side, s.role,
                 case when not me.own then s.influence end as influence, case when not me.own then s.interest end as interest, case when not me.own then s.why end as why,
                 s.relationship_owner_id, s.state, s.origin, s.version,
                 a.id as a_id, a.attitude, a.engagement_now, a.engagement_wanted, a.needs, a.approach, u.name as assessed_by, a.assessed_at,
                 exists (select 1 from stakeholder_assessment e where e.stakeholder_id = s.id and e.id <> a.id) as earlier
          from stakeholder s
          cross join lateral (select app.is_me(s.person_id) as own) me
          join party pa on pa.id = s.party_id
          left join lateral (select * from stakeholder_assessment x where x.stakeholder_id = s.id order by x.assessed_at desc, x.id desc limit 1) a on true
          left join app_user u on u.id = a.assessed_by
          where s.project_id = ${projectId} and s.state <> 'set_aside'
          order by pa.kind in ('internal', 'sponsor'), pa.name, s.created_at`,
    )
  ).rows;
}

export const stakeholdersRouter = router({
  /**
   * The register: for the managers every live row with its assessment, and the drafts waiting for
   * them; for the sponsor the confirmed rows through app.shared_stakeholders; for anyone else nothing.
   * `me` is who of the people they are themself, whose place and standing they aren't told.
   */
  list: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const role = await registerRole(tx, input.projectId);
      if (role !== 'manager' && role !== 'sponsor') return { canManage: false, me: [] as string[], rows: [] as StakeholderView[], drafts: [] as StakeholderView[] };
      const me = await readersThemself(tx, input.projectId);
      const people = await peopleOf(tx, input.projectId);
      if (role === 'sponsor') {
        const shared = (
          await tx.execute<{
            id: string; person_id: string | null; group_name: string | null; party_id: string; party_name: string; our_side: boolean; role: string | null;
            influence: Level | null; interest: Level | null; relationship_owner_id: string | null; origin: RegisterOrigin; version: number;
          }>(
            sql`select id, person_id, group_name, party_id, party_name, our_side, role, influence, interest, relationship_owner_id, origin, version
                from app.shared_stakeholders(${input.projectId})`,
          )
        ).rows;
        const rows: StakeholderView[] = shared.map((s) => ({
          id: s.id,
          person: personRef(people, s.person_id),
          groupName: s.group_name,
          partyId: s.party_id,
          partyName: s.party_name,
          ourSide: s.our_side,
          role: s.role,
          influence: s.influence,
          interest: s.interest,
          quarter: stakeholderQuarter(s.influence, s.interest),
          relationshipOwner: personRef(people, s.relationship_owner_id),
          state: 'confirmed',
          origin: s.origin,
          why: null,
          version: s.version,
          assessment: null,
        }));
        return { canManage: false, me, rows, drafts: [] as StakeholderView[] };
      }
      const clock = await projectClock(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const view = (s: Row): StakeholderView => ({
        id: s.id,
        person: personRef(people, s.person_id),
        groupName: s.group_name,
        partyId: s.party_id,
        partyName: s.party_name,
        ourSide: s.our_side,
        role: s.role,
        influence: s.influence,
        interest: s.interest,
        quarter: stakeholderQuarter(s.influence, s.interest),
        relationshipOwner: personRef(people, s.relationship_owner_id),
        state: s.state,
        origin: s.origin,
        why: s.why,
        version: s.version,
        assessment:
          s.a_id && s.attitude && s.assessed_at
            ? {
                id: s.a_id,
                attitude: s.attitude,
                engagementNow: s.engagement_now,
                engagementWanted: s.engagement_wanted,
                needs: s.needs,
                approach: s.approach,
                assessedBy: s.assessed_by ?? '',
                assessedOn: projectDayOf(clock, s.assessed_at),
                earlier: s.earlier,
              }
            : null,
      });
      const all = await managersRows(tx, input.projectId);
      return { canManage: true, me, rows: all.filter((s) => s.state === 'confirmed').map(view), drafts: all.filter((s) => s.state === 'draft').map(view) };
    }),
  ),

  /** A manager adds a row by hand, for a person on the project or for a named group of a party: confirmed when saved. */
  add: orgProcedure
    .input(
      projectInput.extend({
        who: z.discriminatedUnion('kind', [
          z.object({ kind: z.literal('person'), personId: z.uuid() }),
          z.object({ kind: z.literal('group'), partyId: z.uuid(), name: z.string().trim().min(1).max(200) }),
        ]),
        ratings,
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        await requireManager(tx, input.projectId);
        const party =
          input.who.kind === 'person'
            ? (await tx.execute<{ party_id: string }>(sql`select party_id from person where id = ${input.who.personId} and project_id = ${input.projectId}`)).rows[0]?.party_id
            : input.who.partyId;
        if (!party) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
        const r = input.ratings;
        requireNotOwnPlace(input.who.kind === 'person' && (await readersThemself(tx, input.projectId)).includes(input.who.personId), r);
        return (
          await tx.execute<{ id: string; version: number }>(
            sql`insert into stakeholder (id, org_id, project_id, person_id, party_id, group_name, role, influence, interest, relationship_owner_id, state, origin, created_by)
                values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${input.who.kind === 'person' ? input.who.personId : null}, ${party},
                  ${input.who.kind === 'group' ? input.who.name : null}, ${r.role}, ${r.influence}, ${r.interest}, ${r.relationshipOwnerId}, 'confirmed', 'manager', app.user_id())
                returning id, version`,
          )
        ).rows[0]!;
      }),
    ),

  /** A manager changes a row's role, ratings or relationship owner. A row Deputy rated becomes the manager's. On their own row the ratings stay as they are, unread. */
  update: orgProcedure.input(z.object({ id: z.uuid(), version: z.number().int(), ratings })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const row = (await tx.execute<{ project_id: string; own: boolean }>(sql`select project_id, app.is_me(person_id) as own from stakeholder where id = ${input.id}`)).rows[0];
      if (!row) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      await requireManager(tx, row.project_id);
      const r = input.ratings;
      requireNotOwnPlace(row.own, r);
      const placed = row.own ? sql`` : sql`influence = ${r.influence}, interest = ${r.interest},`;
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update stakeholder set role = ${r.role}, ${placed} relationship_owner_id = ${r.relationshipOwnerId},
                origin = case when origin = 'deputy' then 'manager'::register_origin else origin end
              where id = ${input.id} and version = ${input.version} returning version`,
        )
      ).rows;
      return { version: await expectUpdated(tx, rows, 'stakeholder', input.id) };
    }),
  ),

  /** A manager's assessment of a confirmed row: a new row each time, the earlier ones kept. Never drafted, and never of themself. */
  assess: orgProcedure
    .input(
      z.object({
        stakeholderId: z.uuid(),
        attitude: z.enum(ATTITUDES),
        engagementNow: level,
        engagementWanted: level,
        needs: words(1000),
        approach: words(1000),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const project = (await tx.execute<{ project_id: string }>(sql`select project_id from stakeholder where id = ${input.stakeholderId}`)).rows[0]?.project_id;
        if (!project) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        await requireManager(tx, project);
        return (
          await tx.execute<{ id: string }>(
            sql`insert into stakeholder_assessment (id, org_id, project_id, stakeholder_id, attitude, engagement_now, engagement_wanted, needs, approach, assessed_by)
                values (app.uuidv7(), ${ctx.orgId}, ${project}, ${input.stakeholderId}, ${input.attitude}, ${input.engagementNow}, ${input.engagementWanted},
                  ${input.needs}, ${input.approach}, app.user_id())
                returning id`,
          )
        ).rows[0]!;
      }),
    ),

  /** Every assessment of a row, newest first: the managers' working notes, and none to whoever they are about. */
  assessments: orgProcedure.input(z.object({ stakeholderId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const project = (await tx.execute<{ project_id: string }>(sql`select project_id from stakeholder where id = ${input.stakeholderId}`)).rows[0]?.project_id;
      if (!project) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      await requireManager(tx, project);
      const rows = (
        await tx.execute<{ id: string; attitude: Attitude; engagement_now: Level | null; engagement_wanted: Level | null; needs: string | null; approach: string | null; name: string; assessed_at: Date }>(
          sql`select a.id, a.attitude, a.engagement_now, a.engagement_wanted, a.needs, a.approach, u.name, a.assessed_at
              from stakeholder_assessment a join app_user u on u.id = a.assessed_by
              where a.stakeholder_id = ${input.stakeholderId} order by a.assessed_at desc, a.id desc`,
        )
      ).rows;
      const clock = await projectClock(tx, project, ctx.config.ALMODEER_TODAY);
      return {
        assessments: rows.map((a) => ({
          id: a.id,
          attitude: a.attitude,
          engagementNow: a.engagement_now,
          engagementWanted: a.engagement_wanted,
          needs: a.needs,
          approach: a.approach,
          assessedBy: a.name,
          assessedOn: projectDayOf(clock, a.assessed_at),
        })),
      };
    }),
  ),
});
