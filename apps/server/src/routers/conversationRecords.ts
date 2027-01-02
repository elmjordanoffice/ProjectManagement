/**
 * What is said in the project conversation, on its way to a record (docs/conversation.md sections 6, 12 and
 * 13.5): the cards that wait, the records that came from the channel, "Turn into…", "Link to this instead",
 * "Propose it", the first say of the person whose words Deputy read, and Deputy's run. Each runs as the person
 * asking, and answers "not found" to anyone who does not read the channel, as the conversation's own routes do.
 *
 * Nothing here is counted by person: the counts are of records, by kind (section 10).
 */
import { sql } from '@almodeer/db';
import { LinkMessageSchema, PrefillSchema, ProposeRecordSchema, RECORD_TABLES, RecordMessageSchema } from '@almodeer/domain';
import { z } from 'zod';
import { readerOf } from '../conversation/reader';
import { loadBecame, loadFromChannel, loadRecorded, loadWaiting } from '../conversationRecords/load';
import { prepareConversation } from '../conversationRecords/jobs';
import { prefill } from '../conversationRecords/prefill';
import { linkMessage, proposeRecord, recordMessage, undoRecord } from '../conversationRecords/record';
import { orgProcedure, router } from '../trpc';

const projectInput = z.object({ projectId: z.uuid() });
const cardInput = projectInput.extend({ proposalId: z.uuid() });
/** The messages of one page of the channel, with the replies shown under each. */
const MESSAGES_AT_ONCE = 1200;

export const conversationRecordsRouter = router({
  /** "Not recorded yet": the cards this reader may see, and what Deputy last did with the channel. */
  waiting: orgProcedure.input(projectInput).query(({ ctx, input }) => ctx.run(async (tx) => loadWaiting(tx, await readerOf(tx, ctx, input.projectId), ctx.ai()))),

  /** "Recorded": the records that came from the channel, of those the reader may open. */
  recorded: orgProcedure.input(projectInput).query(({ ctx, input }) => ctx.run(async (tx) => loadRecorded(tx, await readerOf(tx, ctx, input.projectId)))),

  /** What some messages became, for the line beneath each in the channel. */
  became: orgProcedure.input(projectInput.extend({ messageIds: z.array(z.uuid()).max(MESSAGES_AT_ONCE) })).query(({ ctx, input }) =>
    ctx.run(async (tx) => ({ records: await loadBecame(tx, await readerOf(tx, ctx, input.projectId), input.messageIds) })),
  ),

  /** "From the team channel", on a record's own page: null when it came from no message, or from one the reader may not read. */
  fromChannel: orgProcedure.input(projectInput.extend({ type: z.enum(RECORD_TABLES), recordId: z.uuid() })).query(({ ctx, input }) =>
    ctx.run(async (tx) => ({ from: await loadFromChannel(tx, await readerOf(tx, ctx, input.projectId), { type: input.type, id: input.recordId }) })),
  ),

  /** What the sheet of "Turn into…" opens filled with, for a message or a card that waits. */
  prefill: orgProcedure.input(PrefillSchema).query(({ ctx, input }) => ctx.run(async (tx) => prefill(tx, await readerOf(tx, ctx, input.projectId), input, input.kind))),

  /** Makes the record and its link in one step. For the managers. */
  record: orgProcedure.input(RecordMessageSchema).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      const acting = { orgId: ctx.orgId, userId: ctx.userId, pinned: ctx.config.ALMODEER_TODAY, deputy: ctx.ai().available };
      return recordMessage(tx, await readerOf(tx, ctx, input.projectId), acting, input);
    }),
  ),

  /** "Link to this instead". For the managers. */
  link: orgProcedure.input(LinkMessageSchema).mutation(({ ctx, input }) => ctx.run(async (tx) => linkMessage(tx, await readerOf(tx, ctx, input.projectId), input))),

  /** "Undo", with what `record` or `link` gave for it. */
  undo: orgProcedure.input(cardInput.extend({ version: z.number().int().min(1).nullable() })).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => undoRecord(tx, await readerOf(tx, ctx, input.projectId), input)),
  ),

  /** "Propose it": puts what a message says before the managers. */
  propose: orgProcedure.input(ProposeRecordSchema).mutation(({ ctx, input }) => ctx.run(async (tx) => proposeRecord(tx, await readerOf(tx, ctx, input.projectId), input))),

  /** "That's right", from the person in whose words Deputy read a commitment. */
  sayRight: orgProcedure.input(cardInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await readerOf(tx, ctx, input.projectId);
      await tx.execute(sql`select app.say_right(${input.proposalId})`);
    }),
  ),

  /** "Not a commitment", from the same person: the card leaves every list, and nobody is told. */
  notACommitment: orgProcedure.input(cardInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await readerOf(tx, ctx, input.projectId);
      await tx.execute(sql`select app.not_a_commitment(${input.proposalId})`);
    }),
  ),

  /** "Dismiss": a manager, on any card; the person who proposed one, on their own. */
  dismiss: orgProcedure.input(cardInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await readerOf(tx, ctx, input.projectId);
      await tx.execute(sql`select app.dismiss_proposal(${input.proposalId})`);
    }),
  ),

  /** Takes the words a record was made from off it, for a manager: the record and its link stay. */
  dropQuotes: orgProcedure.input(cardInput).mutation(({ ctx, input }) =>
    ctx.run(async (tx) => {
      await readerOf(tx, ctx, input.projectId);
      await tx.execute(sql`select app.drop_quotes(${input.proposalId})`);
    }),
  ),

  /** Asks Deputy to read what is new, when a manager opens the conversation or Today. Asks nothing for anyone else, and says so without refusing. */
  prepare: orgProcedure.input(projectInput.extend({ language: z.enum(['en', 'ar']) })).mutation(({ ctx, input }) =>
    ctx.run((tx) => prepareConversation(tx, { orgId: ctx.orgId, ai: ctx.ai, waitMinutes: ctx.config.ALMODEER_DEPUTY_WAIT_MINUTES, dayLimit: ctx.config.ALMODEER_DEPUTY_DAY_LIMIT }, input.projectId, input.language)),
  ),
});
