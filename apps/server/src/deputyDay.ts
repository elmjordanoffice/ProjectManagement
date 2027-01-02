/**
 * What Deputy may use in a day for one organisation (docs/architecture.md section 5.6). Everything Deputy does is paid for by whoever
 * hosts Almodeer, who sets the most in ALMODEER_DEPUTY_DAY_LIMIT. It is counted where a model is asked, so no task goes round it, and
 * looked at once more where a person asks for something that Deputy alone does, so that they are told.
 */
import { TRPCError } from '@trpc/server';
import { sql, type Db, type Tx } from '@almodeer/db';
import { AiError, type AiSetup, type Usage } from '@almodeer/ai';

/**
 * What a token costs beside one that the model reads: one it writes, one it reads again from its cache, which newer models ask less for,
 * and one it keeps there.
 */
const COSTS = { outputTokens: 5, cacheReadTokens: 0.1, cacheWriteTokens: 1.25 } as const;
const paidFor = (u: Usage) => Math.ceil(u.inputTokens + u.outputTokens * COSTS.outputTokens + u.cacheReadTokens * COSTS.cacheReadTokens + u.cacheWriteTokens * COSTS.cacheWriteTokens);

const MILLION = 1_000_000;

/** Deputy as one organisation has it: each answer is counted, and once the day's are used it stops before the next. */
export function withinTheDay(db: Db, ai: AiSetup, orgId: string, millions: number): AiSetup {
  if (!ai.available) return ai;
  const { provider } = ai;
  const uses = async (more: number) => Number((await db.execute<{ used: string }>(sql`select app.deputy_uses(${orgId}, ${more}) as used`)).rows[0]!.used);
  return {
    ...ai,
    provider: {
      name: provider.name,
      model: provider.model,
      complete: async (request) => {
        if ((await uses(0)) >= millions * MILLION) throw new AiError('day_done');
        try {
          const answer = await provider.complete(request);
          if (!answer.replayed) await uses(paidFor(answer.usage));
          return answer;
        } catch (error) {
          // An answer that couldn't be used is paid for all the same.
          if (error instanceof AiError && error.usage) await uses(paidFor(error.usage));
          throw error;
        }
      },
    },
  };
}

/** Whether the reader's organisation has used today's. */
export async function deputyDayDone(tx: Tx, millions: number): Promise<boolean> {
  const used = Number((await tx.execute<{ used: string }>(sql`select app.deputy_used() as used`)).rows[0]!.used);
  return used >= millions * MILLION;
}

/** Refuses what only Deputy can do once the organisation's day is used. */
export async function deputyHasTime(tx: Tx, config: { ALMODEER_DEPUTY_DAY_LIMIT: number }): Promise<void> {
  if (await deputyDayDone(tx, config.ALMODEER_DEPUTY_DAY_LIMIT)) throw new TRPCError({ code: 'BAD_REQUEST', message: 'deputyDayDone' });
}

/** How many questions a person may have waiting for Deputy. */
export const QUESTIONS_WAITING = 5;

/** Refuses one more question while that many of theirs wait for an answer. */
export async function roomForAQuestion(tx: Tx): Promise<void> {
  const waiting = (await tx.execute<{ n: number }>(sql`select app.questions_waiting() as n`)).rows[0]!.n;
  if (waiting >= QUESTIONS_WAITING) throw new TRPCError({ code: 'BAD_REQUEST', message: 'questionsWaiting' });
}
