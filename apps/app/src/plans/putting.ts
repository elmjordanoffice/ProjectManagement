/** What a press puts into a plan's words and takes out of them, and how that is taken back. No screen here, so it is tested alone. */
import type { ListItem, SectionValue } from '@almodeer/domain';

/** What a press on a point put into the plan, so that taking it back takes that out too. */
export type Put = { section: string; id: string } | { section: string; words: string } | { section: string; id: string; was: string };

/**
 * The section with these words in it: a line of its list, or a further sentence of its text. Where a press before this one put
 * them there and its answer wasn't kept, they are there already, by what it left (`before`) or, once the page was left, by
 * what they say: they are written anew, never a second time beside themselves.
 */
export function withWords(section: string, value: SectionValue | undefined, words: string, newItem: (text: string) => ListItem, before?: Put): { value: SectionValue; put: Put | null } | null {
  if (value?.block === 'list') {
    const mine = before && 'id' in before ? value.items.find((i) => i.id === before.id) : undefined;
    const there = mine ?? value.items.find((i) => i.text.trim() === words.trim());
    if (!there) {
      const item = newItem(words);
      return { value: { ...value, items: [...value.items, item] }, put: { section, id: item.id } };
    }
    return { value: { ...value, items: value.items.map((i) => (i === there ? { ...i, text: words } : i)) }, put: mine ? { section, id: mine.id } : null };
  }
  if (value?.block === 'text') {
    const text = value.text.trimEnd();
    if (before && 'words' in before && text.endsWith(before.words)) {
      const added = `${before.words.startsWith(' ') ? ' ' : ''}${words}`;
      return { value: { ...value, text: `${text.slice(0, -before.words.length)}${added}` }, put: { section, words: added } };
    }
    if (text === words || text.endsWith(` ${words}`)) return { value, put: null };
    const added = text ? ` ${words}` : words;
    return { value: { ...value, text: `${text}${added}` }, put: { section, words: added } };
  }
  return null;
}

type Entry = { id: string };
const entriesOf = (value: SectionValue): readonly Entry[] => (value.block === 'list' ? value.items : value.block === 'table' ? value.rows : []);
const withEntries = (value: SectionValue, entries: readonly Entry[]) => ({ ...value, ...(value.block === 'list' ? { items: entries } : { rows: entries }) }) as SectionValue;

/** A list or a table without one of its lines, and what puts it back where it was, whatever was written in the others since. */
export function without(value: SectionValue, id: string): { value: SectionValue; back: (now: SectionValue) => SectionValue } {
  const entries = entriesOf(value);
  const at = entries.findIndex((e) => e.id === id);
  const others = (of: SectionValue) => entriesOf(of).filter((e) => e.id !== id);
  return {
    value: withEntries(value, others(value)),
    back: (now) => (at < 0 ? now : withEntries(now, [...others(now).slice(0, at), entries[at]!, ...others(now).slice(at)])),
  };
}
