/** A name's initials. The direction marks Arabic text wraps a Latin name in are not letters, so they are left out. */
export function initialsOf(name: string): string {
  return name
    .replace(/[\u200E\u200F\u2066-\u2069]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
}
