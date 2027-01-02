/**
 * The closure pack (docs/closure-and-portfolio.md section 4; decisions E109 to E117). Who may call each:
 * - `card`, `list`, `get`: everyone on the project, each seeing only what they may read: the managers every
 *   pack, everyone else a sent pack shared with them through `app.shared_outgoing`, and nothing otherwise;
 * - `prepare`, `offers`, `setItems`, `useNewerVersion`, `setAnswerBy`, `removeLine`, `includeEntry`,
 *   `sayWhyLate`, `composeAgain`, `draftLetter`, `editLetter`, `prepareFrom`: the project manager and the co-manager, on a draft;
 * - `approve`, `reopen`, `cancel`, `exportLink`, `requestPackage`, `makeLink`, `revokeLink`, `sendOptions`,
 *   `markSent`, `recordAnswer`: the project manager alone; `packages`, `links` and `exceptionsTask`: the managers;
 * - `answer`: a representative of the party the pack is addressed to, while sent and not archived;
 * - `openLink`: whoever holds a pack link, with no account.
 * A pack is an outgoing document, approved, reopened, cancelled and marked sent through the outgoing
 * functions of the database (app.approve_outgoing and its pack check, app.mark_outgoing_sent), which check
 * the caller's role again; this router keeps them with the pack's own steps, as reports keep theirs. Almodeer
 * sends nothing: the project manager exports, links and marks sent.
 */
import { randomBytes } from 'node:crypto';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { sql, withContext, type Db, type Tx } from '@almodeer/db';
import { ClosurePackContent, dayOnCalendar, givenTo, isIsoDate, PACK_LATE_WHY, PACK_LINK_DAYS, PackReasonSchema, packFlags, packLive, packMilestoneDone, SHARE_ROLES, type PackItem, type ProjectRole, type RoleRefusal } from '@almodeer/domain';
import { packTitle, type Locale } from '@almodeer/i18n';
import { requireManager, requireProjectManager } from '../access';
import { coversOfPack } from '../archive/covers';
import { logoFor, logoIn, organisationLogo } from '../delivery/letterhead';
import { frozenLogo, OPEN_WORK, ROLE_HERE } from '../delivery/load';
import { fault, log } from '../logger';
import { orgProcedure, publicProcedure, router } from '../trpc';
import { deputyHasTime } from '../deputyDay';
import { apart } from '../living/apart';
import { todayOf } from '../living/load';
import { addTask } from '../plan/addTask';
import { dayOrNone, projectClock } from '../plan/clock';
import { todayIn } from '../plan/snapshot';
import { draftingLetter, letterEnded, queueHandoverLetter } from '../closure/jobs';
import { layoutPack, packSheet } from '../closure/layout';
import { signLinkFile, signLinkItem, signPackage, signPackFile, signPackItem } from '../closure/routes';
import {
  composeContent,
  heldEntries,
  languagesOf,
  linkAnswer,
  mustReadPack,
  packApprovalMatches,
  packExceptions,
  packItemRows,
  packOffers,
  readPackHead,
  readSharedPacks,
  recompose,
  setPackItems,
  stateOf,
  writeContent,
  ownAnswer,
  sharedAnswer,
  sharedApproval,
  type PackLanguage,
  type PackRow,
} from '../closure/store';

/** What was written as a task's name: on one line, and no longer than a name may be. */
function taskName(words: string): string {
  const line = words.replace(/\s+/g, ' ').trim();
  return line.length <= TASK_NAME ? line : `${line.slice(0, TASK_NAME - 1).trimEnd()}…`;
}

const bad = (message: string) => new TRPCError({ code: 'BAD_REQUEST', message });

/** Why a package is not offered: its approval ended, an item changed or could not be printed, it grew too large, or it failed. */
const PACKAGE_PROBLEMS = ['approvalStale', 'itemChanged', 'itemUnprintable', 'tooLarge', 'failed'] as const;
type PackageProblem = (typeof PACKAGE_PROBLEMS)[number];
/** The most letters a task's name has (plan.addTask). */
const TASK_NAME = 300;
const isoDate = z.string().refine(isIsoDate, 'Not a calendar date (YYYY-MM-DD)');
const projectInput = z.object({ projectId: z.uuid() });
const rowInput = z.object({ id: z.uuid(), version: z.number().int() });
const languageInput = z.enum(['en', 'ar', 'both']);
const itemInput = z.object({ type: z.enum(['source', 'file', 'plan', 'outgoing', 'task_file']), id: z.uuid() });

async function flag(tx: Tx, q: ReturnType<typeof sql>): Promise<boolean> {
  return (await tx.execute<{ ok: boolean }>(q)).rows[0]?.ok ?? false;
}
const manages = (tx: Tx, projectId: string) => flag(tx, sql`select app.manages_project(${projectId}) as ok`);
const isProjectManager = (tx: Tx, projectId: string) => flag(tx, sql`select app.is_project_manager(${projectId}) as ok`);
const archived = (tx: Tx, projectId: string) => flag(tx, sql`select app.project_archived(${projectId}) as ok`);

/** The first of a pack's items that changed since it was picked or approved, named as the pack names it; null while all hold. */
async function changedItem(tx: Tx, id: string): Promise<string | null> {
  return (await tx.execute<{ changed: string | null }>(sql`select app.pack_items_hold(${id}) as changed`)).rows[0]?.changed ?? null;
}

/** A draft pack the caller manages, in a project that isn't archived: a step that changes it. */
async function draftOf(tx: Tx, id: string): Promise<PackRow> {
  const pack = await mustReadPack(tx, id);
  await requireManager(tx, pack.project_id);
  if (await archived(tx, pack.project_id)) throw bad('projectArchived');
  if (pack.status !== 'draft') throw bad('notDraft');
  return pack;
}

/** The parties of a project owed at least one milestone, to whom a pack can go. */
async function partiesOwed(tx: Tx, projectId: string): Promise<{ id: string; name: string }[]> {
  return (
    await tx.execute<{ id: string; name: string }>(
      sql`select pa.id, pa.name from party pa where pa.project_id = ${projectId}
            and exists (select 1 from plan_task t where t.project_id = pa.project_id and t.owed_to_party_id = pa.id and t.duration = 0)
          order by pa.name, pa.id`,
    )
  ).rows;
}

/** The project's packs, newest first, for the managers. */
async function packsOf(tx: Tx, projectId: string, pinned: string | undefined) {
  const clock = await projectClock(tx, projectId, pinned);
  return (
    await tx.execute<{
      id: string;
      number: number;
      party_id: string;
      party: string;
      status: PackRow['status'];
      outcome: PackRow['outcome'];
      answer_via: PackRow['answer_via'];
      answer_reason: string | null;
      outcome_on: string | null;
      outcome_by: string | null;
      sent_on: string | null;
      answer_by: string;
      approved_at: Date | null;
      signed_copy: boolean;
      items: number;
      content: unknown;
    }>(
      sql`select o.id, c.number, c.party_id, pa.name as party, o.status::text as status, o.outcome::text as outcome, c.answer_via, c.answer_reason,
                 o.outcome_on::text, u.name as outcome_by, o.sent_on::text, c.answer_by::text, o.approved_at,
                 exists (select 1 from source_document d where d.signed_copy_of = o.id) as signed_copy,
                 (select count(*)::int from closure_pack_item i where i.pack_id = o.id) as items, o.content
          from closure_pack c join outgoing o on o.id = c.outgoing_id join party pa on pa.id = c.party_id
          left join app_user u on u.id = o.outcome_by
          where c.project_id = ${projectId} order by o.created_at desc, c.number desc`,
    )
  ).rows.map((r) => {
    const content = ClosurePackContent.safeParse(r.content);
    return {
      id: r.id,
      number: r.number,
      partyId: r.party_id,
      party: r.party,
      state: stateOf(r),
      sentOn: r.sent_on,
      answerBy: r.answer_by,
      approvedOn: dayOrNone(clock, r.approved_at),
      outcomeOn: r.outcome_on,
      outcomeBy: r.outcome_by,
      reason: r.answer_reason,
      signedCopy: r.signed_copy,
      items: r.items,
      milestones: content.success ? content.data.milestones.length : 0,
      done: content.success ? content.data.milestones.filter(packMilestoneDone).length : 0,
      flags: content.success ? packFlags(content.data).length : 0,
    };
  });
}

/** The day a pack was approved, on the project's calendar when the day is pinned. */
function onCalendar(day: string | null, timeZone: string, today: string): string | null {
  return day ? dayOnCalendar(day, todayIn(timeZone), today) : null;
}


/** Composes and writes a draft's content again, keeping what the managers chose. */
async function rewrite(tx: Tx, pack: PackRow, ctx: { userId: string; config: { ALMODEER_TODAY?: string } }): Promise<number> {
  const today = await todayOf(tx, pack.project_id, ctx.config.ALMODEER_TODAY);
  return recompose(tx, pack, { userId: ctx.userId, pinned: ctx.config.ALMODEER_TODAY, today });
}

/** A register's entry that somebody still has to do something about, as the archive check counts them too. */
const STILL_OPEN = sql`kind::text in ('risk', 'issue', 'dependency') and status = 'open'`;

export const closurePackRouter = router({
  /**
   * The closure card on Report → Stages → Closing (section 3.1): for the managers, the parties a pack can go
   * to and each pack's state; for anyone else, nothing (Yousef, Omar, Salma and the organisation's leaders are
   * offered no card).
   */
  card: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      if (!(await manages(tx, input.projectId))) return { visible: false as const };
      return {
        visible: true as const,
        parties: await partiesOwed(tx, input.projectId),
        packs: await packsOf(tx, input.projectId, ctx.config.ALMODEER_TODAY),
        canPrepare: !(await archived(tx, input.projectId)),
      };
    }),
  ),

  /** The closure packs of the project: the managers' list, or for anyone else the sent packs shared with them. */
  list: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      if (await manages(tx, input.projectId)) return { view: 'manager' as const, parties: await partiesOwed(tx, input.projectId), packs: await packsOf(tx, input.projectId, ctx.config.ALMODEER_TODAY) };
      const shared = await readSharedPacks(tx, input.projectId);
      return {
        view: 'shared' as const,
        parties: [],
        packs: shared.map((p) => ({
          id: p.id,
          number: p.content.number,
          partyId: p.to_party_id,
          party: p.content.party.name,
          state: p.outcome === 'declined' ? ('returned' as const) : p.outcome === 'signed' ? ('signed' as const) : ('sent' as const),
          sentOn: p.sent_on as string | null,
          answerBy: p.content.answerBy,
          approvedOn: null as string | null,
          outcomeOn: p.outcome_on,
          outcomeBy: null as string | null,
          reason: null as string | null,
          signedCopy: false,
          items: p.content.items.length,
          milestones: p.content.milestones.length,
          done: p.content.milestones.filter(packMilestoneDone).length,
          flags: 0,
        })),
      };
    }),
  ),

  /**
   * One pack. The managers get its document in each of its languages, what they may do, its letter's
   * state and its history; anyone a sent pack is shared with gets the document as it was sent, its items to
   * download through it, and, for the party's representatives, the answer while it is open.
   */
  get: orgProcedure.input(projectInput.extend({ id: z.uuid() })).query(async ({ ctx, input }) => {
    const { approver, ...page } = await ctx.run(async (tx) => {
      const today = await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY);
      const isArchived = await archived(tx, input.projectId);
      if (!(await manages(tx, input.projectId))) {
        const shared = (await readSharedPacks(tx, input.projectId, input.id))[0];
        if (!shared) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
        const grant = { userId: ctx.userId, orgId: ctx.orgId };
        const items = await packItemRows(tx, shared.id);
        const party = (await tx.execute<{ party: string | null }>(sql`select app.guest_party(${input.projectId}) as party`)).rows[0]?.party ?? null;
        const isParty = party === shared.to_party_id;
        const answer = await sharedAnswer(tx, shared);
        const approval = await sharedApproval(tx, shared.id);
        const clock = await projectClock(tx, input.projectId, ctx.config.ALMODEER_TODAY);
        // Whoever answers for the party sees their own name on the certificate before they do.
        const me = isParty
          ? ((await tx.execute<{ name: string; role: string | null }>(sql`select u.name, (select pe.role_title from project_member pm join person pe on pe.id = pm.person_id where pm.project_id = ${input.projectId} and pm.user_id = u.id) as role from app_user u where u.id = app.user_id()`)).rows[0] ?? null)
          : null;
        return {
          view: 'shared' as const,
          approver: items[0] ? ((await tx.execute<{ approver: string | null }>(sql`select approver from app.pack_item_access(${shared.id}, ${items[0].id})`)).rows[0]?.approver ?? null) : null,
          covers: {} as Covers,
          id: shared.id,
          number: shared.content.number,
          party: shared.content.party.name,
          organisation: shared.content.organisation,
          language: shared.language,
          state: shared.outcome === 'declined' ? ('returned' as const) : shared.outcome === 'signed' ? (answer?.via === 'app' ? ('accepted' as const) : ('signed' as const)) : ('sent' as const),
          approvedBy: approval?.by ?? null,
          approvedOn: onCalendar(approval?.on ?? null, clock.timeZone, today),
          sentOn: shared.sent_on,
          answerBy: shared.content.answerBy,
          answer,
          me,
          logo: await logoFor(ctx, shared.content.logo),
          sheet: packSheet(shared.content, { outside: true }),
          documents: languagesOf(shared.language).map((l) => layoutPack(shared.content, l, { outside: true, draft: false })),
          items: items.map((i) => ({
            id: i.id,
            /** The file on the sheet that it is a copy of. */
            record: i.item_id,
            type: i.item_type,
            title: i.title,
            description: i.description,
            kind: i.kind,
            label: i.label,
            lifecycle: i.lifecycle,
            datedOn: i.dated_on,
            // Changed or gone since approval: the page says so in place of a download.
            state: i.state,
            url: signPackItem(ctx.config, { id: shared.id, projectId: input.projectId, item: i.id }, grant),
          })),
          files: (shared.language === 'both' ? (['en', 'ar', 'both'] as const) : [shared.language]).map((l) => ({ language: l, url: signPackFile(ctx.config, { id: shared.id, projectId: input.projectId, format: 'pdf', language: l }, grant) })),
          canAnswer: isParty && shared.outcome === null && !isArchived,
          isParty,
          archived: isArchived,
          today,
        };
      }
      // Read before the pack, as a report's is: a letter that arrives while the page is being read then still counts as being
      // drafted, and the app reads again, in place of showing the letter from before as the last one.
      const drafting = await draftingLetter(tx, input.id);
      const pack = await mustReadPack(tx, input.id);
      if (pack.project_id !== input.projectId) throw new TRPCError({ code: 'NOT_FOUND', message: 'notFound' });
      const pm = await isProjectManager(tx, pack.project_id);
      const state = stateOf(pack);
      const draft = pack.status === 'draft';
      const matches = packApprovalMatches(pack);
      const deputy = ctx.ai();
      const flags = packFlags(pack.content);
      return {
        view: 'manager' as const,
        approver: null,
        /** The first words of each file it holds, as the sheet draws them. */
        covers: await coversOfPack(tx, pack.project_id, pack.content.items),
        id: pack.id,
        number: pack.number,
        party: pack.party_name,
        partyId: pack.party_id,
        language: pack.language,
        state,
        version: pack.version,
        today,
        archived: isArchived,
        // `done`: the milestones done, so a pack with no item and none done is never called ready.
        counts: { items: pack.content.items.length, milestones: pack.content.milestones.length, done: pack.content.milestones.filter(packMilestoneDone).length, flags: flags.length },
        flagged: flags.map((f) => {
          const item = pack.content.items.find((i) => i.id === f.id);
          const line = pack.content.open.find((l) => l.id === f.id);
          return { id: f.id, kind: f.kind, title: item ? (item.description ?? item.title) : (line?.text ?? '') };
        }),
        answerBy: pack.answer_by,
        letterFrom: pack.letter_from,
        approvedOn: onCalendar(pack.approved_on, pack.time_zone, today),
        approvedBy: pack.approved_by_name,
        sentOn: pack.sent_on,
        recipients: pack.recipients ?? [],
        sharedWith: pack.shared_with_roles,
        answer: ownAnswer(pack),
        signedCopy: pack.signed_copy,
        preparedOn: pack.content.preparedOn,
        preparedBy: pack.content.preparedBy,
        preparedFrom: pack.prepared_from_number,
        // A draft is approved with the logo that the organisation has now, and keeps it from then on.
        logo: await logoFor(ctx, draft ? await organisationLogo(tx) : pack.content.logo),
        sheet: packSheet(pack.content, { outside: false }),
        paidSince: draft ? await paidSince(tx, pack.content) : [],
        documents: languagesOf(pack.language).map((l) => layoutPack(pack.content, l, { outside: false, draft })),
        // A change request's document opens its request's page, the managers' home for it.
        changeRequests: Object.fromEntries(
          (
            await tx.execute<{ id: string; change_request_id: string }>(
              sql`select o.id, d.change_request_id from outgoing o join decision d on d.id = o.decision_id where o.project_id = ${pack.project_id} and o.kind = 'change_request' and d.change_request_id is not null`,
            )
          ).rows.map((r) => [r.id, r.change_request_id]),
        ) as Record<string, string>,
        letter: {
          deputy: deputy.available,
          drafting: draft && !isArchived && drafting,
          /** How Deputy's last run for it ended, in each of its languages. */
          ended: draft && !isArchived ? await letterEnded(tx, pack) : {},
        },
        actions: {
          edit: draft && !isArchived,
          approve: pm && draft && !isArchived,
          reopen: pm && pack.status === 'approved' && !isArchived,
          cancel: pm && (draft || pack.status === 'approved') && !isArchived,
          export: pm && matches,
          // A link already made outlives archiving; a new one is not made on an archived project (E112, E122).
          link: pm && matches && !isArchived,
          markSent: pm && pack.status === 'approved' && matches && !isArchived,
          recordAnswer: pm && pack.status === 'sent' && pack.outcome === null && !isArchived,
          prepareFrom: state === 'returned' && !isArchived && !(await packsOf(tx, pack.project_id, ctx.config.ALMODEER_TODAY)).some((p) => p.partyId === pack.party_id && packLive(p.state)),
          attachCopy: pm && state === 'signed' && !pack.signed_copy && !isArchived,
        },
      };
    });
    // Whoever the pack is given to sees its files as whoever approved it hands them over, on their covers as in the files themselves.
    if (page.view === 'shared' && approver) return { ...page, covers: await handedCovers(ctx.db, { userId: approver, orgId: ctx.orgId }, input.projectId, page.sheet.items) };
    return page;
  }),

  /** "What goes in" (section 4.2): the archive's index for the party, what code proposes, and what the pack holds. */
  offers: orgProcedure.input(z.object({ id: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const pack = await mustReadPack(tx, input.id);
      await requireManager(tx, pack.project_id);
      const picked = new Map(pack.content.items.map((i) => [i.id, i]));
      const offers = await packOffers(tx, pack.project_id, pack.party_id);
      return {
        party: pack.party_name,
        draft: pack.status === 'draft',
        version: pack.version,
        offers: offers
          .filter((o) => o.offer !== 'never')
          .map((o) => ({ ...o, picked: picked.has(o.id), flagged: picked.get(o.id)?.flagged ?? o.offer === 'offered' })),
      };
    }),
  ),

  /**
   * A manager prepares a pack for a party owed a milestone: code proposes what the party already had, composes
   * the content from records with code's own letter, and asks Deputy for its letter when Deputy is on.
   */
  prepare: orgProcedure.input(projectInput.extend({ partyId: z.uuid(), language: languageInput.default('both') })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await requireManager(tx, input.projectId);
      return prepareInTx(tx, ctx, { projectId: input.projectId, partyId: input.partyId, language: input.language, from: null });
    }),
  ),

  /** After a return, the next pack: a draft with the same picks and lines, nothing approved (section 4.8). */
  prepareFrom: orgProcedure.input(z.object({ id: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const old = await mustReadPack(tx, input.id);
      await requireManager(tx, old.project_id);
      if (stateOf(old) !== 'returned') throw bad('notReturned');
      return prepareInTx(tx, ctx, { projectId: old.project_id, partyId: old.party_id, language: old.language, from: old });
    }),
  ),

  /** What the pack holds, in order, while a draft; each item read by the database from the record itself. */
  setItems: orgProcedure.input(rowInput.extend({ items: z.array(itemInput).max(500) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const pack = await draftOf(tx, input.id);
      if (pack.version !== input.version) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
      const version = await setPackItems(tx, pack.id, input.version, input.items);
      return { version: await rewrite(tx, { ...pack, version }, ctx) };
    }),
  ),

  /** A picked file's newer version in its place (section 4.2). */
  useNewerVersion: orgProcedure.input(rowInput.extend({ itemId: z.uuid(), newerId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const pack = await draftOf(tx, input.id);
      if (pack.version !== input.version) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
      const items = pack.content.items.map((i) => ({ type: i.type, id: i.id === input.itemId ? input.newerId : i.id }));
      if (!pack.content.items.some((i) => i.id === input.itemId)) throw bad('unknownItem');
      const version = await setPackItems(tx, pack.id, input.version, items);
      return { version: await rewrite(tx, { ...pack, version }, ctx) };
    }),
  ),

  /** The day an answer is asked by, while a draft: no earlier than today. Code's letter says it again. */
  setAnswerBy: orgProcedure.input(rowInput.extend({ on: isoDate })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const pack = await draftOf(tx, input.id);
      if (pack.version !== input.version) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
      if (input.on < (await todayOf(tx, pack.project_id, ctx.config.ALMODEER_TODAY))) throw bad('dateInPast');
      await tx.execute(sql`update closure_pack set answer_by = ${input.on}::date, updated_at = now() where outgoing_id = ${pack.id}`);
      return { version: await rewrite(tx, { ...pack, answer_by: input.on }, ctx) };
    }),
  ),

  /** A line of sections 4 or 5 removed from the pack, or put back; the history copy keeps who removed it. */
  removeLine: orgProcedure.input(rowInput.extend({ lineId: z.uuid(), restore: z.boolean().default(false) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const pack = await draftOf(tx, input.id);
      const c = pack.content;
      const section = c.payments.some((p) => p.id === input.lineId) ? ('payments' as const) : c.open.some((l) => l.id === input.lineId) ? ('open' as const) : null;
      if (!section) throw bad('unknownItem');
      const me = (await tx.execute<{ name: string }>(sql`select name from app_user where id = app.user_id()`)).rows[0]!.name;
      const removed = input.restore ? c.removed.filter((r) => r.id !== input.lineId) : [...c.removed.filter((r) => r.id !== input.lineId), { section, id: input.lineId, by: me }];
      // A register entry removed is no longer held, so approval does not ask for it to be shared outside.
      return { version: await writeContent(tx, pack.id, input.version, { ...c, removed, entries: heldEntries({ open: c.open, removed }) }) };
    }),
  ),

  /**
   * A risk, an issue or a dependency that is still open, added to "Still open" by a manager; one not marked safe to
   * share outside is flagged, and goes only when included on purpose (section 4.3). A lesson, a decision or an
   * assumption is nothing that the party takes on, so it is never added.
   */
  includeEntry: orgProcedure.input(rowInput.extend({ entryId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const pack = await draftOf(tx, input.id);
      const entry = (
        await tx.execute<{ id: string; title: string; sharing: string; review_on: string | null; open: boolean }>(
          sql`select id, title, sharing::text as sharing, review_on::text, ${STILL_OPEN} as open from register_entry
              where id = ${input.entryId} and project_id = ${pack.project_id} and state = 'confirmed'`,
        )
      ).rows[0];
      const c = pack.content;
      const there = c.open.some((l) => l.id === input.entryId);
      if (!entry || (!there && !entry.open)) throw bad('unknownEntry');
      // Added again after it was removed, it is put back.
      const removed = c.removed.filter((r) => r.id !== entry.id);
      if (there && removed.length === c.removed.length) return { version: pack.version };
      const line = { type: 'entry' as const, id: entry.id, text: entry.title.slice(0, 500), on: entry.review_on, flagged: entry.sharing === 'internal' };
      const open = there ? c.open : [...c.open, line];
      return { version: await writeContent(tx, pack.id, input.version, { ...c, open, removed, entries: heldEntries({ open, removed }) }) };
    }),
  ),

  /** The register entries that are still open, which a manager may add to a pack, each with whether it would be flagged. */
  entries: orgProcedure.input(z.object({ id: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const pack = await mustReadPack(tx, input.id);
      await requireManager(tx, pack.project_id);
      const held = new Set(heldEntries(pack.content));
      return (
        await tx.execute<{ id: string; title: string; kind: string; sharing: string }>(
          sql`select id, title, kind::text as kind, sharing::text as sharing from register_entry
              where project_id = ${pack.project_id} and state = 'confirmed' and ${STILL_OPEN} order by kind, title`,
        )
      ).rows
        .filter((e) => !held.has(e.id))
        .map((e) => ({ id: e.id, title: e.title, kind: e.kind, flagged: e.sharing === 'internal' }));
    }),
  ),

  /** Why milestones were delivered after their day, as a manager words it for the party: under their days, in the pack and its files. No words take the reason out. */
  sayWhyLate: orgProcedure.input(rowInput.extend({ late: z.array(z.object({ milestoneId: z.uuid(), why: z.string().trim().max(PACK_LATE_WHY) })).min(1).max(200) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const pack = await draftOf(tx, input.id);
      const said = new Map(input.late.map((r) => [r.milestoneId, r.why]));
      if ([...said.keys()].some((id) => !pack.content.milestones.some((m) => m.id === id))) throw bad('unknownItem');
      const milestones = pack.content.milestones.map(({ lateWhy, ...m }) => {
        const why = said.has(m.id) ? said.get(m.id) : lateWhy;
        return why ? { ...m, lateWhy: why } : m;
      });
      return { version: await writeContent(tx, pack.id, input.version, { ...pack.content, milestones }) };
    }),
  ),

  /** Composes every line again from the records, keeping the picks and every hand edit (section 4.3). */
  composeAgain: orgProcedure.input(rowInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const pack = await draftOf(tx, input.id);
      if (pack.version !== input.version) throw new TRPCError({ code: 'CONFLICT', message: 'changedElsewhere' });
      return { version: await rewrite(tx, pack, ctx) };
    }),
  ),

  /** Asks Deputy for the letter again, as the manager asking (section 11.1). */
  draftLetter: orgProcedure.input(z.object({ id: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const pack = await draftOf(tx, input.id);
      if (!ctx.ai().available) throw bad('deputyOff');
      await deputyHasTime(tx, ctx.config);
      return { queued: await queueHandoverLetter(tx, pack.id) };
    }),
  ),

  /**
   * A manager's letter in one language: each sentence kept as it was, edited ("Edited by {name}") or added
   * ("Added by {name}"). `from` names the sentence it edits, by its place.
   */
  editLetter: orgProcedure
    .input(rowInput.extend({ language: z.enum(['en', 'ar']), sentences: z.array(z.object({ text: z.string().trim().min(1).max(800), from: z.number().int().min(0).max(7).nullable() })).min(1).max(8) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const pack = await draftOf(tx, input.id);
        if (!pack.content.letter[input.language]) throw bad('invalid');
        const before = pack.content.letter[input.language]!;
        const me = (await tx.execute<{ name: string }>(sql`select name from app_user where id = app.user_id()`)).rows[0]!.name;
        const sentences = input.sentences.map((s) => {
          const was = s.from !== null ? before.sentences[s.from] : undefined;
          if (!was) return { text: s.text, refs: [], origin: 'added' as const, by: me };
          if (was.text === s.text) return was;
          return { text: s.text, refs: was.refs, origin: 'edited' as const, by: me };
        });
        const letter = { ...pack.content.letter, [input.language]: { ...before, sentences } };
        const version = await writeContent(tx, pack.id, input.version, { ...pack.content, letter });
        await tx.execute(sql`update closure_pack set letter_from = 'manager', updated_at = now() where outgoing_id = ${pack.id}`);
        return { version };
      }),
    ),

  /**
   * The project manager approves. Every flagged item and entry must be included on purpose, which ticking
   * "Include these on purpose" writes into the content first; the database then checks every item's
   * identity as picked, and the approval's fingerprint covers them (E111). An item changed since it was
   * picked is named. The organisation's logo is written with it, so the pack keeps the one it was approved with.
   */
  approve: orgProcedure.input(rowInput.extend({ includeOnPurpose: z.boolean() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const pack = await mustReadPack(tx, input.id);
      await requireProjectManager(tx, pack.project_id);
      if (pack.status !== 'draft') throw bad('notDraft');
      const changed = await changedItem(tx, pack.id);
      if (changed) return { ok: false as const, problem: 'itemChanged' as const, item: changed };
      const flags = packFlags(pack.content);
      if (flags.length > 0 && !input.includeOnPurpose) return { ok: false as const, problem: 'flaggedNotIncluded' as const, item: null };
      const includedOnPurpose = [...new Set([...pack.content.includedOnPurpose, ...flags.map((f) => f.id)])];
      const version = await writeContent(tx, pack.id, input.version, { ...pack.content, includedOnPurpose, logo: await organisationLogo(tx) });
      const v = (await tx.execute<{ v: number }>(sql`select app.approve_outgoing(${pack.id}, ${version}) as v`)).rows[0]!.v;
      return { ok: true as const, version: v };
    }),
  ),

  /**
   * Back to a draft, to be changed and approved again, composed from the records as they stand now, as "Compose again" does: a pack
   * approved a while ago would otherwise hold what they said then, and could be approved so. Where that can't be done, it is a
   * draft as it was approved, and the page says so. The project manager only.
   */
  reopen: orgProcedure.input(rowInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const pack = await mustReadPack(tx, input.id);
      await requireProjectManager(tx, pack.project_id);
      const version = (await tx.execute<{ v: number }>(sql`select app.reopen_outgoing(${pack.id}, ${input.version}) as v`)).rows[0]!.v;
      const composed = await apart(tx, pack.project_id, 'closure_pack', (one) => rewrite(one, { ...pack, status: 'draft', version }, ctx));
      return { version: composed ?? version, composed: composed !== null };
    }),
  ),

  cancel: orgProcedure.input(rowInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const pack = await mustReadPack(tx, input.id);
      await requireProjectManager(tx, pack.project_id);
      return { version: (await tx.execute<{ v: number }>(sql`select app.cancel_outgoing(${pack.id}, ${input.version}) as v`)).rows[0]!.v };
    }),
  ),

  /**
   * A five-minute download link for the approved pack, PDF or Word, in English, Arabic or both side by side,
   * while the approval matches and every item holds; otherwise the item that changed, named. A mutation:
   * signing a link grants access.
   */
  exportLink: orgProcedure.input(z.object({ id: z.uuid(), format: z.enum(['pdf', 'docx']), language: languageInput })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const pack = await mustReadPack(tx, input.id);
      await requireProjectManager(tx, pack.project_id);
      if (!packApprovalMatches(pack)) throw bad(pack.status === 'draft' ? 'notApproved' : 'approvalStale');
      if (!(pack.language === 'both' || input.language === pack.language)) throw bad('invalid');
      const changed = await changedItem(tx, pack.id);
      if (changed) return { ok: false as const, item: changed };
      return { ok: true as const, url: signPackFile(ctx.config, { id: pack.id, projectId: pack.project_id, format: input.format, language: input.language }, { userId: ctx.userId, orgId: ctx.orgId }) };
    }),
  ),

  /** Asks for the package (section 4.5), the project manager only, built by the worker as them. */
  requestPackage: orgProcedure.input(z.object({ id: z.uuid(), language: languageInput })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const pack = await mustReadPack(tx, input.id);
      await requireProjectManager(tx, pack.project_id);
      const changed = await changedItem(tx, pack.id);
      if (changed) return { ok: false as const, item: changed };
      const id = (await tx.execute<{ id: string }>(sql`select app.request_pack_export(${pack.id}, ${input.language}::archive_export_language) as id`)).rows[0]!.id;
      return { ok: true as const, id };
    }),
  ),

  /** The packages this person asked for, with a download link for each that is ready and kept. */
  packages: orgProcedure.input(z.object({ id: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const pack = await mustReadPack(tx, input.id);
      await requireManager(tx, pack.project_id);
      const today = await todayOf(tx, pack.project_id, ctx.config.ALMODEER_TODAY);
      const rows = (
        await tx.execute<{ id: string; language: 'en' | 'ar' | 'both'; state: string; item_count: number | null; until: string | null; expired: boolean; error: string | null; problem: string | null }>(
          sql`select x.id, x.language::text as language, x.state::text as state, x.item_count, x.error, (x.expires_at at time zone p.time_zone)::date::text as until,
                     coalesce(x.expires_at <= now(), false) as expired, app.pack_export_problem(x.id) as problem
              from closure_pack_export x join project p on p.id = x.project_id where x.pack_id = ${pack.id} order by x.created_at desc limit 5`,
        )
      ).rows;
      return rows.map((r) => {
        // A package no longer serving the approval it was asked for, or holding an item changed since, is not offered (E111).
        const expired = r.state === 'expired' || (r.state === 'ready' && r.expired);
        const why = (r.state === 'failed' ? r.error : expired ? null : r.problem) as PackageProblem | null;
        const stale = !expired && (r.state === 'failed' ? why === 'approvalStale' : why !== null);
        const state = expired ? 'expired' : stale ? 'stale' : r.state;
        return {
          id: r.id,
          language: r.language,
          state: state as 'queued' | 'ready' | 'failed' | 'expired' | 'stale',
          items: r.item_count,
          problem: why === null ? null : PACKAGE_PROBLEMS.includes(why) ? why : ('failed' as const),
          until: onCalendar(r.until, pack.time_zone, today),
          download: state === 'ready' ? signPackage(ctx.config, r.id, { userId: ctx.userId, orgId: ctx.orgId }) : null,
        };
      });
    }),
  ),

  /** The pack links made, newest first, each with who made it and its openings, on the project's calendar (section 4.6). */
  links: orgProcedure.input(z.object({ id: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const pack = await mustReadPack(tx, input.id);
      await requireManager(tx, pack.project_id);
      const today = await todayOf(tx, pack.project_id, ctx.config.ALMODEER_TODAY);
      const on = (d: string | null) => onCalendar(d, pack.time_zone, today);
      const rows = (
        await tx.execute<{ id: string; made_by: string | null; made_on: string; expires_on: string; revoked_on: string | null; last_opened_on: string | null; open_count: number; download_count: number; expired: boolean }>(
          sql`select l.id, u.name as made_by, (l.created_at at time zone ${pack.time_zone})::date::text as made_on, (l.expires_at at time zone ${pack.time_zone})::date::text as expires_on,
                     (l.revoked_at at time zone ${pack.time_zone})::date::text as revoked_on, (l.last_opened_at at time zone ${pack.time_zone})::date::text as last_opened_on,
                     l.open_count, l.download_count, l.expires_at <= now() as expired
              from closure_pack_link l left join app_user u on u.id = l.created_by where l.pack_id = ${pack.id} order by l.created_at desc, l.id desc`,
        )
      ).rows;
      return {
        canManage: await isProjectManager(tx, pack.project_id),
        links: rows.map((l) => ({
          id: l.id,
          madeBy: l.made_by ?? '',
          madeOn: on(l.made_on)!,
          expiresOn: on(l.expires_on)!,
          revokedOn: on(l.revoked_on),
          lastOpenedOn: on(l.last_opened_on),
          opens: l.open_count,
          downloads: l.download_count,
          state: l.revoked_on ? ('revoked' as const) : l.expired ? ('expired' as const) : ('live' as const),
        })),
      };
    }),
  ),

  /** The project manager makes a pack link for 1 to 90 days, 30 by default; the token is shown this once. */
  makeLink: orgProcedure.input(z.object({ id: z.uuid(), days: z.number().int().min(PACK_LINK_DAYS.min).max(PACK_LINK_DAYS.max).default(PACK_LINK_DAYS.standard) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const pack = await mustReadPack(tx, input.id);
      await requireProjectManager(tx, pack.project_id);
      if (!packApprovalMatches(pack)) throw bad('notApproved');
      const changed = await changedItem(tx, pack.id);
      if (changed) return { ok: false as const, item: changed };
      const token = randomBytes(32).toString('base64url');
      const made = (await tx.execute<{ link_id: string; expires_on: string }>(sql`select link_id, (expires_at at time zone ${pack.time_zone})::date::text as expires_on from app.make_pack_link(${pack.id}, ${token}, ${input.days})`)).rows[0]!;
      const today = await todayOf(tx, pack.project_id, ctx.config.ALMODEER_TODAY);
      return { ok: true as const, linkId: made.link_id, url: `${ctx.config.APP_ORIGIN}/p/${token}`, expiresOn: onCalendar(made.expires_on, pack.time_zone, today)! };
    }),
  ),

  /** The project manager stops a link: it no longer opens. */
  revokeLink: orgProcedure.input(z.object({ linkId: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await tx.execute(sql`select app.revoke_pack_link(${input.linkId})`);
      return { ok: true as const };
    }),
  ),

  /**
   * What "Mark as sent" offers: the party's people it may have gone to, each role that may be ticked to read
   * it in the app with the database's reasons for those it refuses, and the days the form is bounded by.
   */
  sendOptions: orgProcedure.input(z.object({ id: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const pack = await mustReadPack(tx, input.id);
      await requireManager(tx, pack.project_id);
      const today = await todayOf(tx, pack.project_id, ctx.config.ALMODEER_TODAY);
      const all = (await tx.execute<{ role: RoleRefusal['role']; reason: string }>(sql`select role::text as role, reason from app.report_share_refusals(${pack.id})`)).rows;
      // An item the role does not read on its own is named, item by item, rather than said in a reason's words.
      const refusals: RoleRefusal[] = all.filter((r) => r.reason !== 'items').map((r) => ({ role: r.role, reason: r.reason as RoleRefusal['reason'] }));
      const unreadRows = (await tx.execute<{ role: RoleRefusal['role']; title: string }>(sql`select role::text as role, title from app.pack_items_unread(${pack.id})`)).rows;
      const unread = (['team', 'observer'] as const)
        .map((role) => ({ role, items: unreadRows.filter((u) => u.role === role).map((u) => u.title) }))
        .filter((u) => u.items.length > 0);
      const people = (
        await tx.execute<{ id: string; name: string; open: number; role: ProjectRole | null }>(
          sql`select pe.id, pe.name, ${OPEN_WORK} as open, ${ROLE_HERE} as role from person pe where pe.project_id = ${pack.project_id} and pe.party_id = ${pack.party_id} order by pe.name`,
        )
      ).rows;
      return {
        party: pack.party_name,
        version: pack.version,
        today,
        approvedOn: onCalendar(pack.approved_on, pack.time_zone, today),
        refusals,
        unread,
        /** Whom it is proposed as given to; nobody where the project's records don't say. */
        proposed: givenTo(people.map((p) => ({ id: p.id, open: p.open, represents: p.role === 'client_rep' }))),
        people: people.map(({ id, name }) => ({ id, name })),
      };
    }),
  ),

  /**
   * The project manager sent the approved pack themselves: the day, who of the party it went to, and who
   * else reads it in the app. A tick the pack's contents forbid is refused by the database (shareRefused),
   * and an item changed since approval is named.
   */
  markSent: orgProcedure
    .input(rowInput.extend({ sentOn: isoDate, share: z.array(z.enum(SHARE_ROLES)).max(3), recipients: z.array(z.uuid()).min(1).max(50) }))
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const pack = await mustReadPack(tx, input.id);
        await requireProjectManager(tx, pack.project_id);
        if (!packApprovalMatches(pack)) throw bad('notApproved');
        const today = await todayOf(tx, pack.project_id, ctx.config.ALMODEER_TODAY);
        if (input.sentOn > today) throw bad('dateInFuture');
        const approved = onCalendar(pack.approved_on, pack.time_zone, today);
        if (approved !== null && input.sentOn < approved) throw bad('beforeApproval');
        const changed = await changedItem(tx, pack.id);
        if (changed) return { ok: false as const, item: changed };
        const people = (
          await tx.execute<{ id: string; name: string }>(
            sql`select pe.id, pe.name from person pe where pe.project_id = ${pack.project_id} and pe.party_id = ${pack.party_id} and pe.id = any(${sql.param(input.recipients)}::uuid[])`,
          )
        ).rows;
        if (people.length !== new Set(input.recipients).size) throw bad('invalid');
        const frozen = input.recipients.map((id) => ({ name: people.find((p) => p.id === id)!.name, party: pack.party_name, personId: id, partyId: pack.party_id }));
        const version = (
          await tx.execute<{ v: number }>(
            sql`select app.mark_outgoing_sent(${pack.id}, ${input.version}, ${input.sentOn}::date, ${sql.param([...new Set(input.share)])}::project_role[], null, null, ${JSON.stringify(frozen)}::jsonb) as v`,
          )
        ).rows[0]!.v;
        return { ok: true as const, version };
      }),
    ),

  /** The project manager records an answer that came on paper: signed on a day, with its exceptions if it has any, or returned with the party's reason (section 4.8). */
  recordAnswer: orgProcedure.input(rowInput.extend({ signed: z.boolean(), on: isoDate, reason: PackReasonSchema.nullable() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const pack = await mustReadPack(tx, input.id);
      await requireProjectManager(tx, pack.project_id);
      if (!input.signed && !input.reason) throw bad('reasonNeeded');
      const version = (
        await tx.execute<{ v: number }>(sql`select app.record_pack_answer(${pack.id}, ${input.version}, ${input.signed}, ${input.on}::date, ${input.reason}) as v`)
      ).rows[0]!.v;
      return { version };
    }),
  ),

  /** The party's own answer in the app: accepted, with its exceptions if there are any, or returned with a reason (E114). */
  answer: orgProcedure.input(projectInput.extend({ id: z.uuid(), accept: z.boolean(), reason: PackReasonSchema.nullable() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      if (!input.accept && !input.reason) throw bad('reasonNeeded');
      await tx.execute(sql`select app.answer_closure_pack(${input.id}, ${input.accept}, ${input.reason})`);
      return { ok: true as const };
    }),
  ),

  /** A task of what the pack was accepted with, in the party's own words, for the managers to give to somebody. Deleted, the exceptions wait again. */
  exceptionsTask: orgProcedure.input(z.object({ projectId: z.uuid(), id: z.uuid() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const waits = (await packExceptions(tx, input.projectId)).find((p) => p.packId === input.id);
      if (!waits) throw new TRPCError({ code: 'BAD_REQUEST', message: 'noLongerValid' });
      const { id } = await addTask(tx, ctx, { projectId: input.projectId, name: taskName(waits.words), start: await todayOf(tx, input.projectId, ctx.config.ALMODEER_TODAY) });
      await tx.execute(sql`select app.make_exceptions_a_task(${input.id}, ${id})`);
      return { id };
    }),
  ),

  /**
   * The pack link's page, /p/[token], which needs no session (section 4.6): the approved pack it serves, its
   * document in its languages, and the pack's PDF and each item to download through a link signed for five
   * minutes. Opening counts, so it is a mutation, asked once by the page. A link that no longer serves gives
   * the organisation's name at most. The pack's id is where one of the party's own people signs in to answer.
   */
  openLink: publicProcedure.input(z.object({ token: z.string().max(100) })).mutation(async ({ ctx, input }) => {
    const unavailable = (organisation: string | null) => ({ available: false as const, organisation });
    if (!/^[A-Za-z0-9_-]{43}$/.test(input.token)) return unavailable(null);
    // A transaction acting for no one: the link is the only key, and app.pack_by_link the only door.
    const { row, held, answer } = await ctx.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', '', true), set_config('app.org_id', '', true)`);
      const held = await linkHolds(tx, input.token);
      const answer = await linkAnswer(tx, input.token);
      const row = (
        await tx.execute<{
          available: boolean;
          org_name: string | null;
          project_name: string | null;
          party_name: string | null;
          language: PackLanguage | null;
          content: unknown;
          items: { id: string; type: PackItem['type']; title: string; description: string | null; kind: string; label: string | null; lifecycle: string; datedOn: string; fileName: string | null; contentType: string | null }[] | null;
          approved_by_name: string | null;
          approved_on: string | null;
          expires_on: string | null;
          time_zone: string | null;
        }>(
          sql`select available, org_name, project_name, party_name, language::text as language, content, items, approved_by_name,
                     (approved_at at time zone time_zone)::date::text as approved_on, (expires_at at time zone time_zone)::date::text as expires_on, time_zone
              from app.pack_by_link(${input.token})`,
        )
      ).rows[0];
      return { row, held, answer };
    });
    if (!row) return unavailable(null);
    if (!held || !row.available || !row.language || !row.approved_on || !row.expires_on || !row.items || !row.time_zone) return unavailable(row.org_name);
    const content = ClosurePackContent.parse(row.content);
    // The days on the project's calendar, as its managers' pages give them.
    const realToday = todayIn(row.time_zone);
    const today = todayIn(row.time_zone, ctx.config.ALMODEER_TODAY);
    const languages: PackLanguage[] = row.language === 'both' ? ['en', 'ar', 'both'] : [row.language];
    const itemLanguage: PackLanguage = row.language === 'ar' ? 'ar' : 'en';
    const sheet = packSheet(content, { outside: true });
    const logo = await frozenLogo(ctx.files, content.logo, content.organisation).catch((error: unknown) => (log('error', 'files.not_read', fault(error)), null));
    return {
      available: true as const,
      id: held.pack_id,
      organisation: row.org_name ?? '',
      project: row.project_name ?? '',
      party: row.party_name ?? '',
      language: row.language,
      approvedBy: row.approved_by_name ?? '',
      // On a clock pinned for development and tests, the days read as given on the pinned calendar.
      approvedOn: dayOnCalendar(row.approved_on, realToday, today),
      expiresOn: dayOnCalendar(row.expires_on, realToday, today),
      today,
      answer,
      // No answer can be given while it is, so its reader is asked for none.
      archived: held.archived,
      // A link signed for a member would open nothing for whoever has no account, so the picture itself goes with the page.
      logo: logoIn(logo),
      sheet,
      covers: held.approver ? await handedCovers(ctx.db, { userId: held.approver, orgId: held.org_id }, held.project_id, sheet.items) : {},
      documents: languagesOf(row.language).map((l) => layoutPack(content, l, { outside: true, draft: false })),
      files: languages.map((l) => ({ language: l, url: signLinkFile(ctx.config, input.token, l) })),
      items: row.items.map((i) => ({ ...i, record: held.items[i.id]?.record ?? null, url: signLinkItem(ctx.config, input.token, { id: i.id, kind: i.kind }, itemLanguage) })),
    };
  }),

  /** A fresh address, good for five minutes, for the pack's own file or one of its items; null once the link serves nothing. */
  linkFile: publicProcedure.input(z.object({ token: z.string().max(100), language: languageInput, item: z.uuid().nullable() })).mutation(async ({ ctx, input }) => {
    if (!/^[A-Za-z0-9_-]{43}$/.test(input.token)) return null;
    const held = await ctx.db.transaction(async (tx) => {
      await tx.execute(sql`select set_config('app.user_id', '', true), set_config('app.org_id', '', true)`);
      return linkHolds(tx, input.token);
    });
    if (!held || !(held.language === 'both' || held.language === input.language)) return null;
    if (input.item === null) return { url: signLinkFile(ctx.config, input.token, input.language) };
    const item = held.items[input.item];
    return item ? { url: signLinkItem(ctx.config, input.token, { id: input.item, kind: item.kind }, input.language) } : null;
  }),
});

/** The pack that a live link serves, what each of its items is, who approved it and whether its project is archived, without counting anything. */
async function linkHolds(tx: Tx, token: string) {
  return (
    await tx.execute<{ org_id: string; project_id: string; pack_id: string; language: PackLanguage; items: Record<string, { kind: string; record: string }>; approver: string | null; archived: boolean }>(
      sql`select org_id, project_id, pack_id, language::text as language, items, approver, archived from app.pack_link_holds(${token})`,
    )
  ).rows[0];
}

/** The payment requests that a draft holds as not paid, and that a payment was recorded for since it was put together. */
async function paidSince(tx: Tx, content: ClosurePackContent): Promise<string[]> {
  const unpaid = content.payments.filter((p) => !p.paidOn).map((p) => p.id);
  if (!unpaid.length) return [];
  return (await tx.execute<{ id: string }>(sql`select id from outgoing where id = any(${sql.param(unpaid)}::uuid[]) and outcome = 'paid' order by sequence`)).rows.map((r) => r.id);
}

type Covers = Awaited<ReturnType<typeof coversOfPack>>;
/** The covers of what a pack hands over, read as whoever approved it. */
const handedCovers = (db: Db, approver: { userId: string; orgId: string }, projectId: string, items: Parameters<typeof coversOfPack>[2]): Promise<Covers> =>
  withContext(db, approver, (tx) => coversOfPack(tx, projectId, items));

/**
 * Prepares a pack in the caller's transaction: the database numbers it, asks the answer 10 working days
 * ahead and refuses a second live pack for the party; code picks what the party already had (or, after a
 * return, the same picks as the returned pack), composes the content, and queues Deputy's letter.
 */
async function prepareInTx(
  tx: Tx,
  ctx: { userId: string; config: { ALMODEER_TODAY?: string }; ai: () => { available: boolean } },
  a: { projectId: string; partyId: string; language: PackLanguage; from: PackRow | null },
): Promise<{ id: string; version: number }> {
  const party = (await tx.execute<{ name: string }>(sql`select name from party where id = ${a.partyId} and project_id = ${a.projectId}`)).rows[0];
  if (!party) throw bad('unknownParty');
  const number = ((await tx.execute<{ n: number }>(sql`select coalesce(max(number), 0) + 1 as n from closure_pack where project_id = ${a.projectId} and party_id = ${a.partyId}`)).rows[0]?.n ?? 1) as number;
  const titleLocale: Locale = a.language === 'ar' ? 'ar' : 'en';
  const title = packTitle(titleLocale, { number, party: party.name }).replace(/[\u2068\u2069]/g, '');
  const id = (await tx.execute<{ id: string }>(sql`select app.prepare_closure_pack(${a.projectId}, ${a.partyId}, ${title}, ${a.language}::document_language, ${a.from?.id ?? null}) as id`)).rows[0]!.id;
  let head = (await readPackHead(tx, id))!;
  // The database numbers the pack under its lock; the title says the number it gave.
  if (head.number !== number) {
    await tx.execute(sql`update outgoing set title = ${packTitle(titleLocale, { number: head.number, party: party.name }).replace(/[\u2068\u2069]/g, '')} where id = ${id} and status = 'draft'`);
    head = (await readPackHead(tx, id))!;
  }
  const offers = await packOffers(tx, a.projectId, a.partyId);
  const offered = new Set(offers.filter((o) => o.offer === 'proposed' || o.offer === 'offered').map((o) => o.id));
  const picks: { type: PackItem['type']; id: string }[] = a.from
    ? a.from.content.items.filter((i) => offered.has(i.id)).map((i) => ({ type: i.type, id: i.id }))
    : offers.filter((o) => o.offer === 'proposed').map((o) => ({ type: o.packType, id: o.id }));
  const version = await setPackItems(tx, id, head.version, picks);
  head = (await readPackHead(tx, id))!;
  const today = await todayOf(tx, a.projectId, ctx.config.ALMODEER_TODAY);
  const keep: ClosurePackContent | null = a.from ? { ...a.from.content, includedOnPurpose: [], letter: {} } : null;
  const content = await composeContent(tx, { ...head, version }, { userId: ctx.userId, pinned: ctx.config.ALMODEER_TODAY, today }, keep);
  const written = await writeContent(tx, id, version, { ...content, preparedOn: today });
  if (ctx.ai().available) await queueHandoverLetter(tx, id);
  return { id, version: written };
}
