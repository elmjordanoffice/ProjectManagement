import { useRef, type ReactNode, type RefObject } from 'react';
import { partsWords } from '@almodeer/i18n';
import { useLook } from '../kit';
import type { TableHold } from '../kit/parts/contract';
import { useHeard } from '../plan/said';
import { SaidBar } from '../schedule/Bars';

/**
 * A table whose cells are changed says what was done last in one bar at its foot, with its Undo, and not in a pile of
 * messages over its rows. `hold` goes on the table, so that the keyboard comes back to it from the bar.
 */
export function useTableSaid(): { said: ReactNode; hold: RefObject<TableHold | null> } {
  const { layout, locale } = useLook();
  const hold = useRef<TableHold>(null);
  const [said, hush] = useHeard(layout !== 'phone');
  return { hold, said: said ? <SaidBar said={said} w={{ letGo: partsWords(locale).close }} onGone={hush} onBack={() => hold.current?.back()} /> : null };
}
