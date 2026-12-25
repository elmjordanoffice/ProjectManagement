import type { RaciLetter } from '@almodeer/domain';
import { interpolate, type TeamPageWords } from '@almodeer/i18n';
import { useLook } from '../kit';
import { useDid } from '../state/history';
import { useSaid } from '../plan/said';
import { useDutyActs } from './useTeam';
import { changesOf, type Duty } from './view';

/** Keeps who does what in a piece of work as somebody left it, with the way to undo it. `then` runs once it is kept, or at once where nothing changed. */
export function useGiving(w: TeamPageWords) {
  const { m } = useLook();
  const say = useSaid();
  const did = useDid();
  const { give } = useDutyActs();
  return {
    giving: give,
    save: (duty: Duty, parts: Record<RaciLetter, readonly string[]>, then: () => unknown) => {
      const changes = changesOf(duty.parts, parts);
      if (!changes.length) return then();
      const put = (of: typeof changes) => () => give.mutateAsync({ of: duty, changes: of });
      // Said with its Undo also to somebody who has another duty open by then.
      void give.mutateAsync({ of: duty, changes }).then(
        () => {
          const words = interpolate(w.of, { act: w.duties.saved, name: duty.name });
          const undo = did(words, put(changesOf(named(parts), ids(duty.parts))), put(changes));
          then();
          say.success(words, { label: m.plan.undo, run: undo });
        },
        () => undefined,
      );
    },
  };
}

type Ids = Record<RaciLetter, string[]>;
const each = <T,>(of: (letter: RaciLetter) => T) => ({ A: of('A'), R: of('R'), C: of('C'), I: of('I') });
const ids = (parts: Duty['parts']): Ids => each((l) => parts[l].map((p) => p.id));
const named = (parts: Record<RaciLetter, readonly string[]>) => each((l) => parts[l].map((id) => ({ id })));
