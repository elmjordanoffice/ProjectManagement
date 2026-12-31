import { errorCode } from '../../lib/trpc';
import type { Asked } from '../../ui/untilHere';
import type { Way } from '../hand';
import { Paper } from '../Paper';
import { Loading, NotLoaded, NotShared } from '../parts/States';

export interface PaperComingProps {
  name: string;
  back: Way;
  read: Asked;
  /** It isn't there for this person. The answer says so itself unless this does. */
  closed?: boolean;
  /** What is said then, where a paper has words of its own for it. */
  words?: string;
}

/**
 * A paper that is on its way, or that didn't come. Its sheet lies where it will from the first moment, and what went wrong is said on
 * it, so that the page round it is the same before and after.
 */
export function PaperComing({ name, back, read, closed, words }: PaperComingProps) {
  const lost = read.isError && read.data === undefined;
  return (
    <Paper name={name} back={back}>
      {(closed ?? (lost && errorCode(read.error) === 'notFound')) ? <NotShared back={back} words={words} /> : lost ? <NotLoaded error={read.error} onRetry={() => void read.refetch()} /> : <Loading blocks={[{ kind: 'title' }, { kind: 'words', count: 5 }]} />}
    </Paper>
  );
}
