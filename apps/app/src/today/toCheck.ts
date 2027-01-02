import { termName, toCheckWords } from '@almodeer/i18n';
import { useLook, type Way } from '../kit';
import { useAskedOfMe } from '../knowledge/data';
import { itemHref } from '../knowledge/place';

/**
 * What colleagues asked the reader to check in the Library, as whoever keeps it (docs/knowledge-and-archive.md section 15). It
 * belongs to no project, so it stands with what can wait and is never one of the things a project needs. One line opens the item
 * asked about longest, at its question, and is gone once that is answered or taken back.
 */
export function useToCheck(): { id: string; count: number; words: string; /** Said by itself, where no number stands before it. */ foot: string; href: string } | null {
  const { locale } = useLook();
  const asked = useAskedOfMe();
  const [first] = asked;
  if (!first) return null;
  const { waits, foot } = toCheckWords(locale, asked.length, termName(locale, first));
  return { id: 'toCheck', count: asked.length, words: waits, foot, href: itemHref(first.id) };
}

/** The same where what can wait is a link, as at the foot of a page that has no list of it. */
export function useToCheckWay(): Way | null {
  const asked = useToCheck();
  return asked && { words: asked.foot, href: asked.href };
}
