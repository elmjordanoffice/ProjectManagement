import { useMutation } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { interpolate, type CommitmentPageWords } from '@almodeer/i18n';
import { useTell, type Day } from '../../kit';
import { useTRPC } from '../../lib/trpc';
import type { PlanSnapshot } from '../../plan/data';
import { useSession } from '../../state/session';
import { useManages } from '../../status/data';
import { useRefreshCommitments } from '../data';
import type { SayFor } from './asks';
import { Say } from './Say';
import { SayWhen, type Tells } from './SayWhen';
import { standing, type Piece, type Pieces } from './view';

/** How far ahead a landing day can be given. */
const YEAR = 366;

export const later = (day: Day, days: number): Day => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
export const calendarOf = (working: readonly number[], holidays: readonly string[]) => ({ isWorkday: (day: Day) => working.includes(new Date(`${day}T00:00:00Z`).getUTCDay()) && !holidays.includes(day) });
/** The last day a landing can be given. */
export const lastDay = (today: Day): Day => later(today, YEAR);

/** Whom a day is given to: in words, and those who read it here. */
export interface GivenTo extends Tells {
  people: readonly string[];
}

interface Saying {
  /** Whose word a late piece waits for, where the page asks for it. */
  sayFor: SayFor;
  /** Whose word the reader may write down of any piece: their own, and for whoever runs the project that of an owner who has no account. */
  wordOf: SayFor;
  onSay: (id: string) => void;
  panel: ReactNode;
}

/** Saying when a piece will land, on any page that shows one. `givenTo`: whoever waits for it, where the day is given to them. */
export function useSayWhen(w: CommitmentPageWords, pieces: Pieces, plan: PlanSnapshot, givenTo?: (piece: Piece, owner: string) => GivenTo): Saying {
  const trpc = useTRPC();
  const tell = useTell();
  const refresh = useRefreshCommitments();
  const { project } = useSession();
  const manages = useManages();
  const [saying, setSaying] = useState<string | null>(null);
  const said = saying ? pieces.byId.get(saying) : undefined;
  const wordOf: SayFor = (c) => (project?.archivedOn ? null : c.owners.some((p) => p.id === pieces.me) ? pieces.me : manages ? (c.owners.find((p) => !p.account)?.id ?? null) : null);
  const sayFor: SayFor = (c) => (c.state === 'late' && c.group === 'own' ? wordOf(c) : null);
  const owner = said ? wordOf(said) : null;
  const to = said && owner && givenTo ? givenTo(said, owner) : null;
  const land = useMutation(
    trpc.commitments.expectLanding.mutationOptions({
      meta: { saysWhy: true },
      onSuccess: async (_kept, sent) => {
        await refresh();
        // Another may be asked about by now. Where a company waits for it too, the panel goes on to the message that tells them.
        setSaying((id) => (id === sent.taskId && !to?.letter ? null : id));
        tell(interpolate(w.land.expected, { date: w.longDay(sent.expectedOn) }));
      },
    }),
  );
  return {
    sayFor,
    wordOf,
    onSay: setSaying,
    panel: (
      <SayWhen
        w={w}
        about={said ? { id: said.id, name: said.name, who: said.owners.find((p) => p.id === owner) ?? null, state: <Say of={standing(w, said)} />, first: said.lands, expected: said.expected, tells: to } : null}
        today={pieces.today}
        last={lastDay(pieces.today)}
        calendar={calendarOf(plan.calendar.workingWeekdays, plan.calendar.holidays)}
        saving={land.isPending}
        error={land.error}
        onSay={({ on: day, note }, sent) => {
          if (project && said && owner) land.mutateAsync({ projectId: project.id, taskId: said.id, personId: owner, expectedOn: day, percent: null, note, draftId: null, ...(to?.people.length ? { tell: [...to.people] } : null) }).then(sent, () => undefined);
        }}
        onClose={() => {
          setSaying(null);
          land.reset();
        }}
      />
    ),
  };
}
