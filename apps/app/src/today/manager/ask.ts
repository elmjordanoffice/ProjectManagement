import type { Matter, MatterTask } from '@almodeer/domain';
import type { LeadFootProps, SecondProps } from '../../kit';
import type { DayPage } from '../day';

export type LateMatter = Extract<Matter, { kind: 'chain' | 'late' }>;

/** Who each piece is asked of: whoever has it and can be asked here, or else its first owner. Each is named once. */
const askedOf = (tasks: readonly MatterTask[]) => [...new Set(tasks.flatMap((t) => t.reached[0] ?? t.owners[0]?.name ?? []))];

/** Asking for a date: whom the app can ask, who has to be asked in person, and what was said of either. */
export function useAsk({ matter, acts, visit, say, today, me }: { matter: LateMatter } & Pick<DayPage, 'acts' | 'visit' | 'say' | 'today' | 'me'>) {
  const { did, busy, error } = visit.of(matter.key);
  const { tasks } = matter;
  const mine = (t: MatterTask) => t.owners.some((o) => o.name === me);
  const toAsk = tasks.filter((t) => t.needsDay && !mine(t) && t.owners.length > 0);
  const here = toAsk.filter((t) => t.reached.length > 0);
  const away = toAsk.filter((t) => t.reached.length === 0);
  const asked = tasks.filter((t) => t.askedOn === today);
  /** On this visit those the app can ask were asked, or else those it can't, in person; the list may not have been read again. */
  const isAsked = (t: MatterTask) => asked.includes(t) || (did !== null && (here.length ? here : toAsk).includes(t));
  /** The reader's own late work, which they say a day for themselves. */
  const yours = tasks.filter((t) => t.needsDay && mine(t));

  const send = (of: readonly MatterTask[], inPerson: boolean) =>
    visit.act(matter.key, async () => {
      const sent = await acts.ask(of.map((t) => t.taskId), inPerson);
      if (!sent.asked.length) return null;
      return { words: say.asked(askedOf(tasks.filter((t) => asked.includes(t) || sent.asked.includes(t.taskId)))), undo: sent.undo, asked: sent.asked, part: tasks.some((t) => t.needsDay && !sent.asked.includes(t.taskId)) };
    });

  // Work that became late since the others were asked can still be asked about.
  const said = did ?? (asked.length > 0 && here.length + yours.length === 0 ? { words: say.asked(askedOf(asked)), undo: visit.back(matter.key) } : null);
  const inPerson: SecondProps = { children: say.inPerson, onPress: () => void send(away, true), waiting: busy, landing: matter.key };
  const first = here.length ? { ...inPerson, children: say.askFor(askedOf(here)), onPress: () => void send(here, false) } : away.length && !yours.length ? inPerson : null;
  /** Whoever can only be asked in person, once nothing else is asked before them. */
  const apart: LeadFootProps['apart'] = away.length && !here.length && (!did || busy) ? { note: say.unreached(askedOf(away)), ...(said || yours.length ? { act: inPerson } : null) } : undefined;
  return {
    yours,
    isAsked,
    /** What is known of a piece beside whoever has it: the day they gave, that they were asked, or why the button leaves them out. */
    noteOf: (t: MatterTask) => say.known(t) ?? (here.length && away.includes(t) ? say.aside : undefined),
    /** What was said of asking, with the way back where it was done on this visit. */
    said,
    /** How many pieces of work that is. */
    saidOf: did ? tasks.length - (here.length ? away.length : 0) : asked.length,
    /** The one question to those the app can ask, or, where it can ask nobody, that they were asked in person. */
    ask: first,
    apart,
    error,
  };
}
