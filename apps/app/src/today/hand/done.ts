import { useQuery } from '@tanstack/react-query';
import type { Matter } from '@almodeer/domain';
import { joinList } from '@almodeer/i18n';
import { useLook } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import { useDayPage, useSays } from '../day';
import { questionTitle } from '../manager/asking';
import { spoken } from '../says';
import type { Handled } from '../visit';
import { recordOf } from './record';

/** One thing that was done on this visit, as the page's line has it. */
export interface DoneThing {
  key: string;
  /** What the server did. */
  words: string;
  /** What it was done with, where the words don't name it: read in the list of all that was done, since the line is one line. */
  about?: string;
  /** It isn't settled, and comes back. */
  later?: boolean;
  undo?: () => void;
  /** Why there is no way back, where there is none. */
  kept?: string;
}

/** What the reader's own page says otherwise. */
type Own = (matter: Matter, was: Handled) => Partial<Pick<DoneThing, 'words' | 'about' | 'kept'>>;

/** A reminder is kept beside the matter it reminds of. */
export const reminding = (key: string): string => `${key}:reminded`;
/** So is another day by which it is to be answered. */
export const dating = (key: string): string => `${key}:dated`;
const matterOf = (key: string): string => key.replace(/:(reminded|dated)$/, '');

/** What was done on this visit, in the order it was done. */
export function useDone(own?: Own): DoneThing[] {
  const { locale } = useLook();
  const { hand, say, visit } = useDayPage();
  const says = useSays();
  const answered = useAnswered(visit.done.some((one) => one.asked !== null));
  return visit.done.map(({ key, ...was }): DoneThing => {
    const did = was.did!;
    const question = visit.questions.find((q) => q.key === key);
    if (question) {
      // An answer to what the contract left open is a paper of the project's now: it is changed there, and not taken back here.
      const settled = was.kept !== null;
      return { key, words: settled ? say.recordedAs(was.kept!) : did.words, about: questionTitle(locale, say, question), later: !settled, ...(did.undo ? { undo: did.undo } : settled ? { kept: hand.done.kept } : {}) };
    }
    const matter = visit.shown.find((one) => one.key === matterOf(key));
    if (!matter) return { key, words: did.words, ...(did.undo ? { undo: did.undo } : {}) };
    const { words = did.words, about = aboutOf(matter), kept } = own?.(matter, was) ?? {};
    if (was.later) {
      // Put off, it says what was put off: the words of the press alone would name nothing.
      const name = about ?? spoken(says(matter));
      const what = matter.kind === 'questions' ? { of: 'questions' as const, who: matter.for?.person?.name ?? null } : matter.kind === 'replan' || matter.kind === 'past_contract' || matter.kind === 'unlinked' || matter.kind === 'unassigned' ? { of: matter.kind } : matter.kind === 'chain' || matter.kind === 'late' ? { of: 'late' as const } : { of: 'named' as const, name };
      return { key, words: hand.putOff(what, was.later === 'day'), later: true, ...(did.undo ? { undo: did.undo } : {}) };
    }
    const people = answered(matter, was);
    const met = matter.kind === 'accepted' && words === did.words;
    const why = kept ?? (people.length ? hand.haveAnswered(people) : undefined);
    return { key, words: met ? hand.markedMet(matter.milestone.name) : words, ...(about && !met ? { about } : {}), ...(why ? { kept: why } : did.undo ? { undo: did.undo } : {}) };
  });

  function aboutOf(matter: Matter): string | undefined {
    if (matter.kind === 'chain' || matter.kind === 'late') return joinList(locale, matter.tasks.map((t) => t.name));
    return recordOf(matter)?.name;
  }
}

/** Who has said something since they were asked for a day on this visit: what was asked of them can't be taken back any more. */
function useAnswered(asks: boolean): (matter: Matter, was: Handled) => string[] {
  const { projectId } = useDayPage();
  const read = useQuery(useTRPC().notHeard.askedForDate.queryOptions({ projectId }, { enabled: asks }));
  return (matter, { asked }) => {
    // What was read before the ask doesn't have it, and says nothing of who has answered.
    if (!asked || !read.data || read.dataUpdatedAt < asked.at || (matter.kind !== 'chain' && matter.kind !== 'late')) return [];
    const waits = new Set(read.data.map((one) => one.taskId));
    return [...new Set(matter.tasks.filter((t) => asked.tasks.includes(t.taskId) && !waits.has(t.taskId)).flatMap((t) => t.reached[0] ?? t.owners[0]?.name ?? []))];
  };
}
