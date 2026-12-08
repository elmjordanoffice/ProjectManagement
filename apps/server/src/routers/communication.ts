/**
 * The communication plan (docs/spaces-and-registers.md section 6.8; migration 0021): each message the
 * project sends, its audience (a party or a group named in words), purpose, frequency as written,
 * channel, owner, kind and language, and the obligation it answers. The managers read and edit every
 * item; a team member reads those they own or are named in; the sponsor reads every confirmed item;
 * nobody else reads any. The obligation's label carries the reading's words, so only the managers get it.
 */
import { COMMUNICATION_KINDS, SHARINGS, type CommunicationItemView, type CommunicationKind, type RegisterOrigin, type RegisterState, type Sharing } from '@almodeer/domain';
import { sql, type Tx } from '@almodeer/db';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { expectUpdated, requireManager } from '../access';
import { orgProcedure, router } from '../trpc';
import { currentFacts, factById } from '../living/load';
import { peopleOf, personRef, registerRole } from '../registers/load';

const projectInput = z.object({ projectId: z.uuid() });
const words = (max: number) => z.string().trim().min(1).max(max).nullable();
const itemInput = z.object({
  what: z.string().trim().min(1).max(300),
  audiencePartyId: z.uuid().nullable(),
  audienceGroup: words(200),
  purpose: words(600),
  frequency: words(200),
  channel: words(200),
  ownerPersonId: z.uuid().nullable(),
  namedPersonIds: z.array(z.uuid()).max(30),
  kind: z.enum(COMMUNICATION_KINDS).nullable(),
  language: z.enum(['en', 'ar']).nullable(),
  /** The confirmed obligation it answers, by id; the server keeps its key and fingerprint. */
  obligationFactId: z.uuid().nullable(),
  sharing: z.enum(SHARINGS),
});
type ItemInput = z.infer<typeof itemInput>;

type Row = {
  id: string; what: string; audience_party_id: string | null; party_name: string | null; audience_group: string | null; purpose: string | null; frequency: string | null;
  channel: string | null; owner_person_id: string | null; named_person_ids: string[]; kind: CommunicationKind | null; language: 'en' | 'ar' | null;
  obligation_fact_label: string | null; state: RegisterState; origin: RegisterOrigin; why: string | null; sharing: Sharing; version: number;
};

async function obligationOf(tx: Tx, projectId: string, input: ItemInput) {
  if (input.audiencePartyId && input.audienceGroup) throw new TRPCError({ code: 'BAD_REQUEST', message: 'invalid' });
  return input.obligationFactId ? factById(await currentFacts(tx, projectId), input.obligationFactId, ['obligation']).link : null;
}

export const communicationRouter = router({
  /** The items the reader may read, and for the managers the drafts waiting for them. */
  items: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const role = await registerRole(tx, input.projectId);
      if (!role) return { canManage: false, items: [] as CommunicationItemView[], drafts: [] as CommunicationItemView[] };
      const people = await peopleOf(tx, input.projectId);
      const rows = (
        await tx.execute<Row>(
          sql`select c.id, c.what, c.audience_party_id, pa.name as party_name, c.audience_group, c.purpose, c.frequency, c.channel, c.owner_person_id, c.named_person_ids,
                     c.kind, c.language, c.obligation_fact_label, c.state, c.origin, c.why, c.sharing, c.version
              from communication_item c left join party pa on pa.id = c.audience_party_id
              where c.project_id = ${input.projectId} and c.state <> 'set_aside' order by c.created_at`,
        )
      ).rows;
      const manages = role === 'manager';
      const view = (c: Row): CommunicationItemView => ({
        id: c.id,
        what: c.what,
        audiencePartyId: c.audience_party_id,
        audiencePartyName: c.party_name,
        audienceGroup: c.audience_group,
        purpose: c.purpose,
        frequency: c.frequency,
        channel: c.channel,
        owner: personRef(people, c.owner_person_id),
        named: c.named_person_ids.map((id) => personRef(people, id)).filter((p) => p !== null),
        kind: c.kind,
        language: c.language,
        obligation: manages ? c.obligation_fact_label : null,
        state: c.state,
        origin: c.origin,
        why: manages ? c.why : null,
        sharing: c.sharing,
        version: c.version,
      });
      return { canManage: manages, items: rows.filter((c) => c.state === 'confirmed').map(view), drafts: rows.filter((c) => c.state === 'draft').map(view) };
    }),
  ),

  /** A manager adds an item by hand: confirmed when saved. */
  add: orgProcedure.input(projectInput.extend({ item: itemInput })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      const i = input.item;
      const o = await obligationOf(tx, input.projectId, i);
      return (
        await tx.execute<{ id: string; version: number }>(
          sql`insert into communication_item (id, org_id, project_id, what, audience_party_id, audience_group, purpose, frequency, channel, owner_person_id, named_person_ids,
                kind, language, obligation_fact_id, obligation_fact_key, obligation_fact_hash, obligation_fact_label, state, origin, sharing, created_by)
              values (app.uuidv7(), ${ctx.orgId}, ${input.projectId}, ${i.what}, ${i.audiencePartyId}, ${i.audienceGroup}, ${i.purpose}, ${i.frequency}, ${i.channel},
                ${i.ownerPersonId}, ${sql.param(i.namedPersonIds)}::uuid[], ${i.kind}, ${i.language}, ${o?.id ?? null}, ${o?.key ?? null}, ${o?.hash ?? null}, ${o?.label ?? null},
                'confirmed', 'manager', ${i.sharing}, app.user_id())
              returning id, version`,
        )
      ).rows[0]!;
    }),
  ),

  /** A manager corrects an item, a draft or a confirmed one. An item Deputy drafted becomes the manager's. */
  update: orgProcedure.input(z.object({ id: z.uuid(), version: z.number().int(), item: itemInput })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const project = (await tx.execute<{ project_id: string }>(sql`select project_id from communication_item where id = ${input.id}`)).rows[0]?.project_id;
      if (!project) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      await requireManager(tx, project);
      const i = input.item;
      const o = await obligationOf(tx, project, i);
      const rows = (
        await tx.execute<{ version: number }>(
          sql`update communication_item set what = ${i.what}, audience_party_id = ${i.audiencePartyId}, audience_group = ${i.audienceGroup}, purpose = ${i.purpose},
                frequency = ${i.frequency}, channel = ${i.channel}, owner_person_id = ${i.ownerPersonId}, named_person_ids = ${sql.param(i.namedPersonIds)}::uuid[],
                kind = ${i.kind}, language = ${i.language}, obligation_fact_id = ${o?.id ?? null}, obligation_fact_key = ${o?.key ?? null},
                obligation_fact_hash = ${o?.hash ?? null}, obligation_fact_label = ${o?.label ?? null}, sharing = ${i.sharing},
                origin = case when origin = 'deputy' then 'manager'::register_origin else origin end
              where id = ${input.id} and version = ${input.version} returning version`,
        )
      ).rows;
      return { version: await expectUpdated(tx, rows, 'communication_item', input.id) };
    }),
  ),
});
