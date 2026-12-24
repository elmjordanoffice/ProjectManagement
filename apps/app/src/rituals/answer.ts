/**
 * What was said at today's stand-up, and what is being typed over it (docs/delivery-and-agile.md section 10.1). An answer is
 * saved whole, and two people can write one down: a field nobody typed in follows the answer as it is now, and what was typed
 * stays, with what somebody else wrote there meanwhile beside it, so that nobody's words are saved over unseen.
 */
export interface SaidToday {
  /** The answer this was read from, which a change is saved over; null where nothing was said yet. */
  version: number | null;
  todayLine: string | null;
  stuck: readonly { taskId: string; line: string }[];
}

/** What was typed and not saved yet: the line for the day, and what holds an item up, null where it was said not to be stuck. */
export interface Typed {
  line: string | null;
  stuck: Readonly<Record<string, string | null>>;
}

export const NOTHING_SAID: SaidToday = { version: null, todayLine: null, stuck: [] };

/** What holds an item up, as it was said today. */
export const whyOf = (today: SaidToday, taskId: string): string | null => today.stuck.find((x) => x.taskId === taskId)?.line ?? null;

/** The answer to save: what was typed over what stands now, without the empty lines. */
export function withTyped(today: SaidToday, typed: Typed): SaidToday {
  const items = [...new Set([...today.stuck.map((x) => x.taskId), ...Object.keys(typed.stuck)])];
  return {
    version: today.version,
    todayLine: (typed.line ?? today.todayLine)?.trim() || null,
    stuck: items.flatMap((taskId) => {
      const line = (typed.stuck[taskId] === undefined ? whyOf(today, taskId) : typed.stuck[taskId])?.trim();
      return line ? [{ taskId, line }] : [];
    }),
  };
}

/** What somebody else wrote in a field since the typing in it began. Null where nobody typed, nobody wrote, or both say the same. */
export const saidMeanwhile = (now: string | null, before: string | null, typed: string | null): string | null =>
  now === null || typed === null || now === before || now === typed.trim() ? null : now;
