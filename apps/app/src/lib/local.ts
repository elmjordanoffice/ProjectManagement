/**
 * Small settings that must be known before sign-in (language) or survive reloads (chosen
 * organisation and project). On the web they are kept in localStorage. iOS and Android have no
 * synchronous store in the app yet, so there they are held in memory: choices work while the app
 * runs and start again from the defaults when it is reopened.
 */
const storage = typeof localStorage !== 'undefined' ? localStorage : null;
const memory = new Map<string, string>();

export const local = {
  get(key: string): string | null {
    const k = `almodeer.${key}`;
    return storage ? storage.getItem(k) : (memory.get(k) ?? null);
  },
  set(key: string, value: string | null): void {
    const k = `almodeer.${key}`;
    if (storage) {
      if (value === null) storage.removeItem(k);
      else storage.setItem(k, value);
    } else if (value === null) memory.delete(k);
    else memory.set(k, value);
  },
};
