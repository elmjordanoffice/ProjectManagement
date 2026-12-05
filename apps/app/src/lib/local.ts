/** Small settings that must be known before sign-in (language) or survive reloads (chosen organisation). */
const has = typeof localStorage !== 'undefined';

export const local = {
  get(key: string): string | null {
    return has ? localStorage.getItem(`almodeer.${key}`) : null;
  },
  set(key: string, value: string | null): void {
    if (!has) return;
    if (value === null) localStorage.removeItem(`almodeer.${key}`);
    else localStorage.setItem(`almodeer.${key}`, value);
  },
};
