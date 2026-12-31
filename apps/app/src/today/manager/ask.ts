import type { Matter, MatterTask } from '@almodeer/domain';
import type { AskedHow } from '../../commitments/page/asks';
import { wroteKey } from '../../commitments/page/dateLetter';
import type { LeadFootProps, SecondProps } from '../../kit';
import { kept } from '../../lib/kept';
import { useSession } from '../../state/session';
import type { DayPage } from '../day';

export type LateMatter = Extract<Matter, { kind: 'chain' | 'late' }>;
export const isLate = (matter: Matter): matter is LateMatter => matter.kind === 'chain' || matter.kind === 'late';

interface Asking extends Pick<DayPage, 'projectId' | 'acts' | 'visit' | 'say' | 'today' | 'me'> {
  matter: LateMatter;
  /** Opens the letter to whoever has this piece, where the page has one. Elsewhere whoever the app can't reach is asked in person. */
  onWrite?: (taskId: string) => void;
}

/** Who each piece is asked of: whoever has it and can be asked here, or else its first owner. Each is named once. */
const askedOf = (tasks: readonly MatterTask[]) => [...new Set(tasks.flatMap((t) => t.reached[0] ?? t.owners[0]?.name ?? []))];

/** Asking for a date: whom the app can ask, who is written to or asked in person, and what was said of either. */
export function useAsk({ matter, projectId, acts, visit, say, today, me, onWrite }: Asking) {
  const { user } = useSession().me;
  const { did, busy, chosen, asked: sent, error } = visit.of(matter.key);
  const { tasks } = matter;
  /** By which letter each was asked, as this device remembers it. */
  const letterOf = (t: MatterTask) => wroteKey(user.id, projectId, t.taskId);
  const mine = (t: MatterTask) => t.owners.some((o) => o.name === me);
  /** On this visit it was asked about already; the list may not have been read again. */
  const now = did ? (sent?.tasks ?? []) : [];
  const isAsked = (t: MatterTask) => t.askedOn === today || now.includes(t.taskId);
  const asked = tasks.filter(isAsked);
  const toAsk = tasks.filter((t) => t.needsDay && !isAsked(t) && !mine(t) && t.owners.length > 0);
  const here = toAsk.filter((t) => t.reached.length > 0);
  const away = toAsk.filter((t) => t.reached.length === 0);
  /** The reader's own late work, which they say a day for themselves. */
  const yours = tasks.filter((t) => t.needsDay && mine(t));

  const sayOf = (of: readonly MatterTask[]) => {
    const wrote = of.filter((t) => kept.get(letterOf(t)) === today);
    return say.askedAndWrote(askedOf(of.filter((t) => !wrote.includes(t))), askedOf(wrote));
  };
  const send = (of: readonly MatterTask[], how: AskedHow, by: string = how) =>
    visit.act(
      matter.key,
      async () => {
        for (const t of of) kept.set(letterOf(t), how === 'letter' ? today : null);
        const reached = await acts.ask(of.map((t) => t.taskId), how !== 'here');
        if (!reached.asked.length) return null;
        const all = [...now, ...reached.asked];
        return { words: sayOf(tasks.filter((t) => t.askedOn === today || all.includes(t.taskId))), undo: reached.undo, asked: all, part: tasks.some((t) => t.needsDay && !all.includes(t.taskId)) };
      },
      by,
    );

  // Work that became late since the others were asked can still be asked about.
  const said = did ?? (asked.length > 0 ? { words: sayOf(asked), undo: visit.back(matter.key) } : null);
  const [to] = away;
  const inPerson: SecondProps = { children: say.inPerson, onPress: () => void send(away, 'person'), waiting: busy && chosen !== 'here', landing: matter.key };
  return {
    yours,
    away,
    isAsked,
    /** What is known of a piece beside whoever has it: the day they gave, that they were asked, or why the button leaves them out. */
    noteOf: (t: MatterTask) => say.known(t) ?? (!onWrite && here.length > 0 && away.includes(t) ? say.aside : undefined),
    /** Where it was asked about today: in the app or in person, or by a letter. */
    toldOf: (t: MatterTask) => (isAsked(t) ? say.askedToday(kept.get(letterOf(t)) === today) : null),
    /** What was said of asking, with the way back where it was done on this visit. */
    said,
    /** How many pieces of work that is. */
    saidOf: asked.length,
    /** The one question to those the app can ask. */
    ask: here.length > 0 ? ({ children: say.askFor(askedOf(here)), onPress: () => void send(here, 'here'), waiting: busy && chosen === 'here', landing: matter.key } satisfies SecondProps) : null,
    /** The letter to the first of those it can't, and to the others from there. */
    write: to && onWrite ? ({ children: say.writeTo([to.owners[0]!.name]), onPress: () => onWrite(to.taskId), waiting: busy && chosen !== 'here', landing: `${matter.key}:write` } satisfies SecondProps) : null,
    /** What can be asked of one piece alone, in the list of them: its owner here, or by a letter. */
    askOne: (t: MatterTask): SecondProps | null =>
      here.includes(t)
        ? { children: say.askFor(askedOf([t])), onPress: () => void send([t], 'here', t.taskId), waiting: busy && chosen === t.taskId }
        : away.includes(t) && onWrite
          ? { children: say.writeTo([t.owners[0]!.name]), onPress: () => onWrite(t.taskId) }
          : null,
    /** Without a letter, that they were asked in person, and why. */
    inPerson: away.length > 0 && !onWrite ? inPerson : null,
    apart: (away.length > 0 && here.length === 0 && !onWrite ? { note: say.unreached(askedOf(away)), ...(said || yours.length > 0 ? { act: inPerson } : null) } : undefined) satisfies LeadFootProps['apart'],
    /** One who was written to, or asked in person sooner. */
    onAsked: (taskId: string, how: Exclude<AskedHow, 'here'>) => void send(tasks.filter((t) => t.taskId === taskId), how),
    error,
  };
}
