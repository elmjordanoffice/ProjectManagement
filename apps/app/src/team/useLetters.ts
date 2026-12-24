import { useCallback, useRef, useState } from 'react';
import { RACI, type RaciLetter } from '@almodeer/domain';
import { interpolate, type TeamPageWords } from '@almodeer/i18n';
import { useLook } from '../kit';
import { saveErrorText } from '../lib/readErrorText';
import { useSaid } from '../plan/said';
import { useDid } from '../state/history';
import { useDutyActs } from './useTeam';
import { changesOf, withLetter, type Duty, type PartIds } from './view';

const none: ReadonlyMap<string, PartIds> = new Map();
const idsOf = (duty: Duty) => Object.fromEntries(RACI.map((l) => [l, duty.parts[l].map((p) => p.id)])) as Record<RaciLetter, string[]>;
const named = (parts: PartIds) => Object.fromEntries(RACI.map((l) => [l, parts[l].map((id) => ({ id }))])) as Record<RaciLetter, { id: string }[]>;

/**
 * Letters given in the table itself. One is on screen in the press; they are kept in the order they were given, and what
 * is shown is the server's again once the last of them has landed or was refused.
 */
export function useLetters(w: TeamPageWords) {
  const { m } = useLook();
  const say = useSaid();
  const did = useDid();
  const { mutateAsync: keep } = useDutyActs().give;
  const [given, setGiven] = useState(none);
  const now = useRef(given);
  const turn = useRef<{ last: Promise<unknown>; owed: number }>({ last: Promise.resolve(), owed: 0 });
  const show = useCallback((next: ReadonlyMap<string, PartIds>) => {
    now.current = next;
    setGiven(next);
  }, []);
  const partsOf = useCallback((duty: Duty) => given.get(duty.key) ?? idsOf(duty), [given]);
  const give = useCallback(
    (duty: Duty, personId: string, letter: RaciLetter | null): Promise<boolean> => {
      const before = now.current.get(duty.key) ?? idsOf(duty);
      const after = withLetter(before, personId, letter);
      show(new Map(now.current).set(duty.key, after));
      const put = (from: PartIds, to: PartIds) => () => keep({ of: duty, changes: changesOf(named(from), to) });
      turn.current.owed += 1;
      const kept = turn.current.last
        .then(put(before, after))
        .then(
          () => {
            const words = interpolate(w.of, { act: w.duties.saved, name: duty.name });
            say.success(words, { label: m.plan.undo, run: did(words, put(after, before), put(before, after)) });
            return true;
          },
          (error: unknown) => {
            say.error(saveErrorText({ m }, error));
            return false;
          },
        )
        .finally(() => {
          turn.current.owed -= 1;
          if (!turn.current.owed) show(none);
        });
      turn.current.last = kept;
      return kept;
    },
    [keep, show, say, did, m, w],
  );
  return { partsOf, give };
}
