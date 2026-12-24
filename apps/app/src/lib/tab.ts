/**
 * What one tab keeps to itself, also over being loaded again: the organisation and the project it is on. It is named as all that
 * is kept for a person is (`keptKey` in kept.ts), and goes with them when they sign out.
 */
import type { KeptKey } from './local';

const store = typeof sessionStorage === 'undefined' ? null : sessionStorage;
const APP = 'almodeer.';

export const tab = {
  get: (key: KeptKey): string | null => store?.getItem(`${APP}${key}`) ?? null,
  set(key: KeptKey, value: string): void {
    try {
      store?.setItem(`${APP}${key}`, value);
    } catch {
      // Without room for it, a tab that is loaded again opens where the person was last.
    }
  },
  /** Forgets it, but for what is spared. */
  forget(spared: (key: string) => boolean = () => false): void {
    if (!store) return;
    for (const key of Array.from({ length: store.length }, (_, i) => store.key(i)!)) if (key.startsWith(`${APP}kept.`) && !spared(key.slice(APP.length))) store.removeItem(key);
  },
};
