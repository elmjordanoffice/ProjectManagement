import type { Confidence } from '@almodeer/domain';
import { useDraft } from '../drafts/useDraft';
import { holdsDay, nothingTyped, type DayTyped } from './answer';

/** What is pressed for an item at a stand-up. */
export type Said = Confidence | 'stuck';

/**
 * What is typed of one person's day at the stand-up and isn't sent yet, the same on its page and in the panel over Today. How
 * sure somebody is and what holds them up stay in this tab's memory (`drafts/names.ts`), and another day begins with nothing.
 */
export const useDay = (sprintId: string | null, personId: string, day: string) =>
  useDraft<DayTyped<Said>>('checkIn', `standup ${sprintId ?? 'flow'} ${personId}`, nothingTyped(day), { holds: holdsDay, brings: (was) => (was.day === day ? was : nothingTyped(day)) });
export type Day = ReturnType<typeof useDay>;
