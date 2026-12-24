/**
 * Lines typed one after another: each goes when the one before it has, while the next is typed. One that is refused stays,
 * with its reason, until it goes through or is left out, also once the page was left (`drafts/sending.ts`).
 */
import { useRef } from 'react';
import { uuidv7 } from '@almodeer/domain';
import { sendings } from '../drafts/sending';
import { useDraftName } from '../drafts/useDraft';

export interface TypedOne {
  id: string;
  line: string;
  /** What goes with it: the kind it is, or who said it. */
  as: string | null;
  /** Why it was refused; nothing while it is on its way. `closed`: the app was closed over it, so it may be there or not. */
  why: { words: string } | 'closed' | null;
}

export interface TypedLines {
  sending: readonly TypedOne[];
  refused: readonly TypedOne[];
  put: (line: string, as?: string | null) => void;
  again: (id: string) => void;
  drop: (id: string) => void;
}

export const typedLines = sendings<TypedOne>((one) => (one.why ? one : { ...one, why: 'closed' }));

/** `list` is what they are added to. */
export function useTypedLines(list: string, send: (line: string, as: string | null) => Promise<unknown>, why: (error: unknown) => string): TypedLines {
  const place = useDraftName('typedLine', `${list} sent`);
  const all = typedLines.useAll(place);
  const turn = useRef(Promise.resolve());
  const drop = (id: string) => typedLines.take(place, id);
  const go = (one: TypedOne) => {
    typedLines.put(place, { ...one, why: null });
    turn.current = turn.current
      .then(() => send(one.line, one.as))
      .then(
        () => drop(one.id),
        (error: unknown) => typedLines.put(place, { ...one, why: { words: why(error) } }),
      );
  };
  return {
    sending: all.filter((one) => one.why === null),
    refused: all.filter((one) => one.why !== null),
    put: (line, as = null) => go({ id: uuidv7(), line, as, why: null }),
    again: (id) => {
      const one = all.find((each) => each.id === id);
      if (one?.why) go(one);
    },
    drop,
  };
}
