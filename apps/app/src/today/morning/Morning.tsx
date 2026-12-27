import { useEffect } from 'react';
import { useLook } from '../../kit';
import { kept, keptKey } from '../../lib/kept';
import { useSession } from '../../state/session';
import { isWeb } from '../../ui/web';
import { useDayPage } from '../day';

/** Later than this, in milliseconds, somebody is reading already, and nothing passes over what they read. */
const LATE = 700;
/** So does whoever has pressed something. */
const READS = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;

/**
 * Stands on a person's Today once it has something to read. The first time on a new day, in a browser, a clear lens passes
 * over the page (`passing.ts`, which is fetched for it). The day is remembered on this device whether it was seen or not. With
 * less motion, and in the apps, the page is simply there.
 */
export function Morning({ opens = false }: { /** The address asks for something that opens over the page. */ opens?: boolean }) {
  const { today } = useDayPage();
  const { appearance, layout, rtl, still } = useLook();
  const { user } = useSession().me;
  useEffect(() => {
    if (!isWeb) return;
    const key = keptKey(user.id, 'today', 'morning');
    if (kept.get(key) === today) return;
    kept.set(key, today);
    if (still || opens || document.visibilityState !== 'visible') return;
    const since = performance.now();
    let ends = () => undefined as void;
    let on = true;
    const reads = () => {
      on = false;
      for (const what of READS) window.removeEventListener(what, reads, true);
    };
    for (const what of READS) window.addEventListener(what, reads, { capture: true, passive: true });
    void import('./passing')
      .then(({ passes }) => {
        if (on && performance.now() - since < LATE) ends = passes({ look: appearance, phone: layout === 'phone', rtl });
      })
      .catch(() => undefined)
      .finally(reads);
    return () => {
      reads();
      ends();
    };
  }, [user.id, today, opens, appearance, layout, rtl, still]);
  return null;
}
