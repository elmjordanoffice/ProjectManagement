import { asksAsClient, type ChangeOrigin } from '@almodeer/domain';
import type { Asker } from './contract';

/**
 * Who a request can be said to come from (docs/spaces-and-registers.md section 6.5): the client's people alone where it is
 * the client's, and anyone where it is ours. Whom an older request names already stays among them. Someone picked who can't
 * have asked it is taken out, and is there again when it is said to be ours after all.
 */
export function askedBy({ askers, origin, picked, was }: { askers: readonly Asker[]; origin: ChangeOrigin; picked: string | null; /** Whom the request names now. */ was: { id: string; name: string } | null }): {
  offered: Asker[];
  named: string | null;
  takenOut: Asker | null;
} {
  const all = was && !askers.some(({ id }) => id === was.id) ? [...askers, { ...was, party: null, side: null }] : askers;
  const offered = all.filter(({ id, side }) => origin === 'our_side' || asksAsClient(side) || id === was?.id);
  const named = offered.some(({ id }) => id === picked) ? picked : null;
  return { offered, named, takenOut: named === picked ? null : (all.find(({ id }) => id === picked) ?? null) };
}
