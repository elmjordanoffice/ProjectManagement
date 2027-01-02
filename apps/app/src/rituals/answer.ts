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

/** Whether an answer holds nothing to save: no line, nothing stuck, and nothing said that day of how sure they are. That there is nothing is said as a line of its own. */
export const saysNothing = ({ todayLine, stuck }: SaidToday, sure: boolean): boolean => !sure && todayLine === null && !stuck.length;

/** What somebody else wrote in a field since the typing in it began. Null where nobody typed, nobody wrote, or both say the same. */
export const saidMeanwhile = (now: string | null, before: string | null, typed: string | null): string | null =>
  now === null || typed === null || now === before || now === typed.trim() ? null : now;

/** One field as it is being typed, and what stood in it when that began. */
export interface Typing {
  words: string;
  over: string | null;
}

/** What is typed of one person's day and isn't sent: over the answer, and under an item with the word that was pressed for it. */
export interface DayTyped<Said extends string = string> {
  day: string;
  line: Typing | null;
  stuck: Readonly<Record<string, Typing>>;
  rows: Readonly<Record<string, { said: Said | null; words: string }>>;
}

export const nothingTyped = <Said extends string>(day: string): DayTyped<Said> => ({ day, line: null, stuck: {}, rows: {} });

/** A field typed in further keeps what it began from. */
export const typing = (was: Typing | null | undefined, words: string, stands: string | null): Typing => ({ words, over: was ? was.over : stands });

/** That something is stuck waits for its words; of a risk only the words wait, for the risk itself is saved as it is pressed. */
export const rowWaits = (row: { said: string | null; words: string } | undefined): boolean => !!row && (row.said === 'stuck' || ((row.said === 'at_risk' || row.said === 'will_miss') && row.words.trim() !== ''));

export const holdsDay = ({ line, stuck, rows }: DayTyped): boolean => line !== null || Object.keys(stuck).length > 0 || Object.values(rows).some(rowWaits);

/** Without the line for the day that was sent. What was typed since stands over that one. */
export const lineSent = <Said extends string>(typed: DayTyped<Said>, sent: string): DayTyped<Said> => ({ ...typed, line: !typed.line || typed.line.words === sent ? null : { words: typed.line.words, over: sent.trim() || null } });

/** Without what was sent of a row, unless something else is typed there by now. */
export function rowSent<Said extends string>(typed: DayTyped<Said>, taskId: string, sent: string): DayTyped<Said> {
  if (typed.rows[taskId]?.words.trim() !== sent.trim()) return typed;
  return { ...typed, rows: Object.fromEntries(Object.entries(typed.rows).filter(([id]) => id !== taskId)) };
}
