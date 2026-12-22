/**
 * The project conversation's routes (docs/conversation.md section 13.5): the team channel, its messages,
 * announcements, pins, files and search. Each runs as the person asking, and answers "not found" to anyone
 * who does not read the channel, whichever route they call (apps/server/src/conversation/reader.ts).
 *
 * No answer here says who has read, who is there or who is writing, or counts anything by person (section
 * 10, decision E152); apps/server/test/conversation-privacy.test.ts reads every answer for it. The router is
 * a quiet one (status/afterChange.ts): the status rule does not run at a message, which would leave a time.
 */
import { sql, withContext } from '@almodeer/db';
import { classifyArchiveFile } from '@almodeer/documents';
import {
  AddSaidSchema,
  AnnounceSchema,
  ARCHIVE_FILE_KINDS,
  ChannelChangesSchema,
  CONVERSATION_LIMITS,
  EditMessageSchema,
  FILE_LIFECYCLES_SET,
  FileTagsSchema,
  MAX_DESCRIPTION,
  PostMessageSchema,
  RecordRefSchema,
} from '@almodeer/domain';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import { requireManager } from '../access';
import { recordable, recordCards } from '../conversation/cards';
import { loadChannels, loadDetails, loadMarks, loadNewer, loadPage, loadReplies, mentionable, mentionedOn, readersOf, searchMessages } from '../conversation/load';
import { conversationPaths } from '../conversation/paths';
import { addSaid, announce, counted, editMessage, postMessage, removeMessage, setDetails } from '../conversation/post';
import { notFound, readerAt, readerOf, type Asking } from '../conversation/reader';
import { inTurns } from '../conversation/turns';
import { waitingFor } from '../conversationRecords/load';
import { authedProcedure, orgProcedure, router } from '../trpc';

const projectInput = z.object({ projectId: z.uuid() });
/** A channel of the project; null is the team's, there or not yet written in. */
const channelInput = projectInput.extend({ channelId: z.uuid().nullable().default(null) });
const messageInput = z.object({ messageId: z.uuid() });
const fileInput = z.object({ fileId: z.uuid() });
const numberSchema = z.number().int().min(0).max(2_147_483_647);
const typedSchema = z.string().max(200);

/** How many of the server's ten database connections the open browsers' questions about what is newer may hold at once. */
const newerInTurn = inTurns(5);

export const conversationRouter = router({
  /** The channels the reader reads, with who reads each and a dot for what is new, never a number. */
  channels: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const who = await readerOf(tx, ctx, input.projectId);
      return { archived: who.archived, channels: await loadChannels(tx, who) };
    }),
  ),

  /** A page of a channel: the newest 50 messages, 50 around one, or the 50 before or after a number, each with its newest replies. */
  page: orgProcedure
    .input(channelInput.extend({ around: z.uuid().optional(), before: numberSchema.optional(), after: numberSchema.optional() }))
    .query(({ ctx, input }) => ctx.run(async (tx) => loadPage(tx, await readerOf(tx, ctx, input.projectId), input.channelId, input))),

  /**
   * What was written, edited, removed, pinned or announced since a browser last read the channel. Asked when
   * the live stream says something changed, by every open browser at once, so it is one transaction, in turns
   * with the others: whoever is not of the organisation reads no channel of it, and is answered so.
   */
  newer: authedProcedure
    .input(z.object({ channelId: z.uuid(), after: numberSchema, asOf: z.iso.datetime(), photos: z.array(z.uuid()).max(100).default([]) }))
    .query(({ ctx, input }) => {
      if (!ctx.orgId) throw new TRPCError({ code: 'BAD_REQUEST', message: 'organisationRequired' });
      const ask: Asking = { userId: ctx.userId, orgId: ctx.orgId, config: ctx.config };
      return newerInTurn(() => withContext(ctx.db, ask, (tx) => loadNewer(tx, ask, input)));
    }),

  /** Earlier replies to a message than the page shows with it. */
  replies: orgProcedure.input(messageInput.extend({ before: numberSchema.nullable().default(null) })).query(({ ctx, input }) =>
    ctx.run(async (tx) => loadReplies(tx, await readerAt(tx, ctx, 'message', input.messageId), input.messageId, input.before)),
  ),

  /** Posts a message, or a reply to one. The id is the app's own, so sending it twice keeps it once. */
  post: orgProcedure.input(PostMessageSchema).mutation(({ ctx, input }) =>
    counted(ctx.userId, input.id, () => ctx.run(async (tx) => postMessage(tx, await readerOf(tx, ctx, input.projectId), input))),
  ),

  /** Adds what was said elsewhere to the team channel, with who said it, where and the day. */
  addSaid: orgProcedure.input(AddSaidSchema).mutation(({ ctx, input }) =>
    counted(ctx.userId, input.id, () => ctx.run(async (tx) => addSaid(tx, await readerOf(tx, ctx, input.projectId), input))),
  ),

  /** Changes the words of one's own message. */
  edit: orgProcedure.input(EditMessageSchema).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => editMessage(tx, await readerAt(tx, ctx, 'message', input.messageId), input)),
  ),

  /** Removes a message: its writer, the person it quotes, or the project manager. Says which of them it was. */
  remove: orgProcedure.input(messageInput).mutation(({ ctx, input }) => ctx.run(async (tx) => ({ how: await removeMessage(tx, input.messageId) }))),

  pin: orgProcedure.input(messageInput.extend({ pinned: z.boolean() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await tx.execute(sql`select app.pin_message(${input.messageId}, ${input.pinned})`);
    }),
  ),

  /** The project manager's announcement to the team, on top for each reader until their "Got it" or its last day. */
  announce: orgProcedure.input(AnnounceSchema).mutation(({ ctx, input }) =>
    counted(ctx.userId, input.id, () => ctx.run(async (tx) => announce(tx, await readerOf(tx, ctx, input.projectId), input))),
  ),

  endAnnouncement: orgProcedure.input(messageInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await tx.execute(sql`select app.end_announcement(${input.messageId})`);
    }),
  ),

  /** "Got it", for the person pressing it alone: nothing comes back, and nobody else can know. */
  gotIt: orgProcedure.input(messageInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await tx.execute(sql`select app.got_it(${input.messageId})`);
    }),
  ),

  /** Where the reader left off, for their own "New" line. */
  keepPlace: orgProcedure.input(z.object({ channelId: z.uuid(), number: numberSchema })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await tx.execute(sql`select app.keep_place(${input.channelId}, ${input.number})`);
    }),
  ),

  /** Who reads the channel, its settings, its pins and its files. */
  details: orgProcedure.input(channelInput).query(({ ctx, input }) => ctx.run(async (tx) => loadDetails(tx, await readerOf(tx, ctx, input.projectId), input.channelId))),

  /** The project manager's changes to the channel: whether Deputy reads it, and its Teams link. */
  setDetails: orgProcedure.input(channelInput.extend({ changes: ChannelChangesSchema })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => ({ channelId: await setDetails(tx, await readerOf(tx, ctx, input.projectId), input.channelId, input.changes) })),
  ),

  /** The people "@" offers: those who read the channel and have an account. */
  mentionable: orgProcedure.input(channelInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => ({ people: mentionable(await readersOf(tx, await readerOf(tx, ctx, input.projectId), input.channelId)) })),
  ),

  /** The records "#" offers for what was typed, each one the writer reads. */
  recordable: orgProcedure.input(projectInput.extend({ query: typedSchema })).query(({ ctx, input }) =>
    ctx.run(async (tx) => ({ records: await recordable(tx, await readerOf(tx, ctx, input.projectId), input.query) })),
  ),

  /** The cards of records, as this reader may see them; one they cannot open says so and nothing more. */
  previews: orgProcedure.input(projectInput.extend({ records: z.array(RecordRefSchema).max(CONVERSATION_LIMITS.records) })).query(({ ctx, input }) =>
    ctx.run(async (tx) => ({ records: await recordCards(tx, await readerOf(tx, ctx, input.projectId), input.records) })),
  ),

  /** The five latest messages that name a record, for the record's own page: "In the conversation". */
  mentionedOn: orgProcedure.input(projectInput.extend({ record: RecordRefSchema })).query(({ ctx, input }) =>
    ctx.run(async (tx) => ({ messages: await mentionedOn(tx, await readerOf(tx, ctx, input.projectId), input.record) })),
  ),

  /** Messages found by their words or a file's name, the newest first. By words only: there is no filter by person here or anywhere. */
  search: orgProcedure.input(projectInput.extend({ query: typedSchema })).query(({ ctx, input }) =>
    ctx.run(async (tx) => searchMessages(tx, await readerOf(tx, ctx, input.projectId), input.query)),
  ),

  /** A link to a file, signed for this person for five minutes. A photo is shown unless `save` asks for the file itself; any other file is only ever downloaded. */
  fileLink: orgProcedure.input(fileInput.extend({ save: z.boolean().default(false) })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const who = await readerAt(tx, ctx, 'message_file', input.fileId);
      return { url: who.link(conversationPaths.file(input.fileId), input.save ? { save: '1' } : {}) };
    }),
  ),

  /** Takes back a file the person attached and has not sent. */
  dropFile: orgProcedure.input(fileInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await tx.execute(sql`select app.drop_message_file(${input.fileId})`);
    }),
  ),

  /** What a sent file's bytes are, for "Keep in the archive", which asks for a description of a scan or a picture. */
  fileText: orgProcedure.input(fileInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const f = await sentFile(tx, ctx, input.fileId);
      const kind = await classifyArchiveFile(await ctx.files.get(f.file_key));
      return { textState: kind.ok ? kind.textState : ('none' as const) };
    }),
  ),

  /** "Keep in the archive": a file of its own that points to the same stored file, and outlives the message (section 7.2). The managers'. */
  keepFile: orgProcedure
    .input(
      fileInput.extend({
        kind: z.enum(ARCHIVE_FILE_KINDS),
        title: z.string().trim().min(1).max(200),
        lifecycle: z.enum(FILE_LIFECYCLES_SET),
        description: z.string().trim().max(MAX_DESCRIPTION).nullable(),
        tags: FileTagsSchema,
        roles: z.array(z.enum(['team', 'sponsor', 'observer'])).max(3),
      }),
    )
    .mutation(({ ctx, input }) =>
      ctx.run(async (tx) => {
        const f = await sentFile(tx, ctx, input.fileId);
        // What the bytes are, never what the name says, as for a task's file (routers/archive.ts).
        const sniffed = await classifyArchiveFile(await ctx.files.get(f.file_key));
        const contentType = sniffed.ok ? sniffed.contentType : null;
        const textState = sniffed.ok ? sniffed.textState : 'none';
        if ((textState === 'image' || textState === 'scan') && !input.description) throw new TRPCError({ code: 'BAD_REQUEST', message: 'descriptionNeeded' });
        const kept = (
          await tx.execute<{ id: string }>(sql`select id from source_document where project_id = ${f.project_id} and purpose = 'archive' and file_key = ${f.file_key} and lifecycle is distinct from 'replaced' limit 1`)
        ).rows[0];
        if (kept) throw new TRPCError({ code: 'CONFLICT', message: 'duplicate' });
        const file = {
          fileKey: f.file_key,
          sha256: f.sha256,
          fileName: f.file_name,
          size: f.file_size,
          contentType,
          textState,
          kind: input.kind,
          title: input.title,
          lifecycle: input.lifecycle,
          description: input.description,
          tags: input.tags,
          roles: input.roles,
          parties: [],
          // Written on the conversation's side alone: nothing the archive's readers get says where the file came from.
          fromMessageFile: input.fileId,
        };
        const id = (await tx.execute<{ id: string }>(sql`select app.add_archive_file(${f.project_id}, ${JSON.stringify(file)}::jsonb) as id`)).rows[0]!.id;
        const queue = (kind: 'read_archive_text' | 'make_thumbnail') =>
          tx.execute(sql`insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), ${ctx.orgId}, ${kind}, ${id}, app.user_id())`);
        if (textState === 'text') await queue('read_archive_text');
        if (contentType === 'image/png' || contentType === 'image/jpeg' || contentType === 'application/pdf') await queue('make_thumbnail');
        return { id };
      }),
    ),

  /**
   * What waits for the reader alone, for Today and the page's badge: messages that mention them, announcements,
   * a dot, and how many things said wait to be recorded: every one for a manager, their own words for the team.
   */
  marks: orgProcedure.input(projectInput).query(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const who = await readerOf(tx, ctx, input.projectId);
      return { ...(await loadMarks(tx, who)), waiting: await waitingFor(tx, who) };
    }),
  ),
});

/** A file sent in the conversation, for the managers, who keep files in the archive. */
async function sentFile(tx: Parameters<typeof readerOf>[0], ask: Asking, fileId: string) {
  const f = (
    await tx.execute<{ project_id: string; file_key: string; sha256: string; file_name: string; file_size: number }>(
      sql`select project_id, file_key, sha256, file_name, file_size from message_file where id = ${fileId} and message_id is not null`,
    )
  ).rows[0];
  if (!f) throw notFound();
  await readerOf(tx, ask, f.project_id);
  await requireManager(tx, f.project_id);
  return f;
}
