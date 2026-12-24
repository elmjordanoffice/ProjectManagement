import { nameWords } from '@almodeer/i18n';

/** A name's initials, without its title's. The direction marks Arabic text wraps a Latin name in are not letters, so they are left out. */
export function initialsOf(name: string): string {
  return nameWords(name.replace(/[\u200E\u200F\u2066-\u2069]/g, ''))
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}
