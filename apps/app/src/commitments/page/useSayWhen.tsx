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
import { SayWhen } from './SayWhen';
import { standing, type Pieces } from './view';

/** How far ahead a landing day can be given. */
const YEAR = 366;

export const later = (day: Day, days: number): Day => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
export const calendarOf = (working: readonly number[], holidays: readonly string[]) => ({ isWorkday: (day: Day) => working.includes(new Date(`${day}T00:00:00Z`).getUTCDay()) && !holidays.includes(day) });
/** The last day a landing can be given. */
export const lastDay = (today: Day): Day => later(today, YEAR);

/** Saying when a late piece will land, on any page that shows one: whose word it is, what opens the panel, and the panel. */
export function useSayWhen(w: CommitmentPageWords, pieces: Pieces, plan: PlanSnapshot): { sayFor: SayFor; onSay: (id: string) => void; panel: ReactNode } {
  const trpc = useTRPC();
  const tell = useTell();
  const refresh = useRefreshCommitments();
  const { project } = useSession();
  const manages = useManages();
  const [saying, setSaying] = useState<string | null>(null);
  const said = saying ? pieces.byId.get(saying) : undefined;
  // A late piece's owner says when it lands; the project manager says it for an owner who has no account.
  const sayFor: SayFor = (c) => {
    if (c.state !== 'late' || c.group !== 'own' || project?.archivedOn) return null;
    if (c.owners.some((p) => p.id === pieces.me)) return pieces.me;
    return manages ? (c.owners.find((p) => !p.account)?.id ?? null) : null;
  };
  const land = useMutation(
    trpc.commitments.expectLanding.mutationOptions({
      meta: { saysWhy: true },
      onSuccess: async (_kept, sent) => {
        await refresh();
        // Another may be asked about by now.
        setSaying((id) => (id === sent.taskId ? null : id));
        tell(interpolate(w.land.expected, { date: w.longDay(sent.expectedOn) }));
      },
    }),
  );
  return {
    sayFor,
    onSay: setSaying,
    panel: (
      <SayWhen
        w={w}
        about={said ? { id: said.id, name: said.name, who: said.owners.find((p) => p.id === sayFor(said)) ?? null, state: <Say of={standing(w, said)} />, first: said.lands, expected: said.word?.expected ?? null } : null}
        today={pieces.today}
        last={lastDay(pieces.today)}
        calendar={calendarOf(plan.calendar.workingWeekdays, plan.calendar.holidays)}
        saving={land.isPending}
        error={land.error}
        onSay={({ on: day, note }, sent) => {
          const owner = said && sayFor(said);
          if (project && said && owner) land.mutateAsync({ projectId: project.id, taskId: said.id, personId: owner, expectedOn: day, percent: null, note, draftId: null }).then(sent, () => undefined);
        }}
        onClose={() => {
          setSaying(null);
          land.reset();
        }}
      />
    ),
  };
}
