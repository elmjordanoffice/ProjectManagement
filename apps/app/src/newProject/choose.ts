/** Choosing the contract of a project that is being started, on its own page and on the one before it. */
import { interpolate, isolate, newProjectPageWords } from '@almodeer/i18n';
import { useLook } from '../kit';
import { pickDocument, type PickedFile } from '../lib/files';
import { useSaid } from '../plan/said';
import { useSession } from '../state/session';
import { sendsTo, useKeeps } from './data';
import { draftKey } from './draft';
import { risingOf, send, type Rising } from './rising';

/** Rows are there again after the app was closed, so what is made from then on isn't named as they are. */
const opened = Date.now().toString(36);
let made = 0;
/** A key for a row that has no id yet. */
export const nextKey = () => `new-${opened}-${++made}`;

/** Sends files, the first of them as the contract unless one is `there`. `instead`: the file whose place it takes. */
export function useSendsFiles(there = false): (files: readonly PickedFile[], instead?: Rising) => void {
  const { locale } = useLook();
  const w = newProjectPageWords(locale);
  const { org, me } = useSession();
  const key = draftKey(org.id, me.user.id);
  const say = useSaid();
  const keeps = useKeeps();
  return (files, instead) => {
    const contract = there || risingOf(key).some((f) => f.kind === 'contract');
    files.forEach((file, i) =>
      send(
        key,
        { key: nextKey(), file, kind: instead?.kind ?? (i === 0 && !contract ? 'contract' : 'annex') },
        sendsTo(org.id),
        ({ kept, added }) => {
          keeps(kept);
          if (!added) say.error(interpolate(w.file.notAdded, { name: isolate(file.name) }));
        },
        instead?.key,
      ),
    );
  };
}

/** Opens the system's own chooser, and sends what is chosen. */
export function useChooses(there = false): (instead?: Rising, onChosen?: () => void) => void {
  const sends = useSendsFiles(there);
  return (instead, onChosen) =>
    void pickDocument().then((file) => {
      if (!file) return;
      sends([file], instead);
      onChosen?.();
    });
}
