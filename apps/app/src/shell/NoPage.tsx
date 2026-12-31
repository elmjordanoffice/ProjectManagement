import { Brief, NotShared, useInFrame } from '../kit';
import { BackTo } from '../kit/parts/BackTo';

/**
 * What stands in the place of a page this person can't open, and of a page about something that isn't there. The words are
 * the same everywhere, so they never say which of the two it is.
 */
export function NoPage({ name, back }: { /** The page's own name, as its links give it. */ name: string; back: { words: string; href: string } }) {
  useInFrame({ name, back });
  return <Brief name={name} back={<BackTo {...back} />} waiting top={<NotShared back={back} />} />;
}
