/**
 * What one tab keeps to itself, also over being loaded again: the organisation and the project it is on, and a language or a look
 * that was chosen and that no account has yet (`chosen.ts`). What is kept for a person is named as all of it is (`keptKey` in
 * kept.ts), and all of it goes when they sign out. The apps for iPhone and Android hold it in memory.
 */
import type { KeptKey } from './local';

export type TabKey = KeptKey | 'chosen';

const store = typeof sessionStorage === 'undefined' ? null : sessionStorage;
const memory = new Map<string, string>();
const APP = 'almodeer.';

export const tab = {
  get: (key: TabKey): string | null => (store ? store.getItem(`${APP}${key}`) : (memory.get(key) ?? null)),
  set(key: TabKey, value: string): void {
    if (!store) return void memory.set(key, value);
    try {
      store.setItem(`${APP}${key}`, value);
    } catch {
      // Without room for it, a tab that is loaded again opens where the person was last.
    }
  },
  /** Forgets it, but for what is spared. */
  forget(spared: (key: string) => boolean = () => false): void {
    if (!store) return [...memory.keys()].forEach((key) => spared(key) || memory.delete(key));
    for (const name of Array.from({ length: store.length }, (_, i) => store.key(i)!)) {
      const theirs = name === `${APP}chosen` || name.startsWith(`${APP}kept.`);
      if (theirs && !spared(name.slice(APP.length))) store.removeItem(name);
    }
  },
};
