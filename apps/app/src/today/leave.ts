import type { Matter } from '@almodeer/domain';
import type { DayWords } from '@almodeer/i18n';
import type { DayActs } from './dayData';
import type { Doing } from './visit';

/** What is asked for afresh every day. */
const isDaily = (matter: Matter): boolean => matter.kind === 'sprint' && (matter.card.kind === 'standup' || matter.card.kind === 'standup_summary');

/** Leaving a matter for now: this week, or today alone where tomorrow asks for it again. Null where there is nothing of it to leave. */
export function leaving(matter: Matter, { acts, say }: { acts: Pick<DayActs, 'putOff'>; say: DayWords }): { words: string; does: Doing } | null {
  if (!matter.parts.length) return null;
  const daily = isDaily(matter);
  const words = daily ? say.notToday : say.notNow;
  return { words: words.act, does: async () => ({ words: words.done, undo: await acts.putOff(matter.parts, daily ? 1 : undefined), later: daily ? 'day' : 'week' }) };
}
