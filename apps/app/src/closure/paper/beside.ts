/** What stands beside a closure pack, worked out from what was read. Pure, so each is tested. */
import type { ShareRefusal } from '@almodeer/domain';
import { closurePaperWords, interpolate, joinList, pluralise, type Locale } from '@almodeer/i18n';
import { itemName, shortName, type Covers, type SheetItem } from './facts';

/** Why a role can't read the pack here, in one line: the kinds of thing it holds that the role doesn't see, and how many files. */
export function holdsFor(locale: Locale, role: 'team' | 'observer', kinds: readonly ShareRefusal[], files: number): string | null {
  const w = closurePaperWords(locale).how;
  const what = [...kinds.map((kind) => w.kinds[kind]), ...(files ? [pluralise(locale, w.files, files)] : [])];
  return what.length ? interpolate(w.holds[role], { what: joinList(locale, what) }) : null;
}

/** The server names a file by its description where it has one (app.pack_changed_item); the page calls it what its sheet does. */
export const calledHere = (locale: Locale, items: readonly SheetItem[], said: string): string => {
  const item = items.find((i) => (i.description ?? i.title) === said);
  return item ? shortName(locale, item) : said.replace(/[.\s]+$/, '');
};

/** What a pack that was made from a returned one says of it: the file that the words speak of, by its name, while that same file is still in, and what is in now that wasn't then. */
export function sinceReturned(locale: Locale, reason: string, items: readonly SheetItem[], before: readonly SheetItem[], covers: Covers): { about: SheetItem | null; fresh: string[] } {
  const said = reason.toLocaleLowerCase();
  const had = new Set(before.map((i) => i.id));
  const names = (i: SheetItem) => (['en', 'ar'] as const).map((l) => shortName(l, i).toLocaleLowerCase());
  return {
    about: items.find((i) => had.has(i.id) && names(i).some((name) => name.length > 3 && said.includes(name))) ?? null,
    fresh: items.filter((i) => !had.has(i.id)).map((i) => itemName(locale, i, covers[i.id])),
  };
}
