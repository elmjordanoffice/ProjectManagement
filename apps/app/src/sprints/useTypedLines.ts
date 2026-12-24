/** Lines typed one after another: each goes when the one before it has, while the next is typed. One that is refused stays, with its reason, until it goes through or is left out. */
import { useRef, useState } from 'react';

export interface TypedOne {
  id: number;
  line: string;
  /** Why it was refused; nothing while it is on its way. */
  why: string | null;
}

export interface TypedLines {
  sending: readonly TypedOne[];
  refused: readonly TypedOne[];
  put: (line: string, send: () => Promise<unknown>) => void;
  again: (id: number) => void;
  drop: (id: number) => void;
}

export function useTypedLines(why: (error: unknown) => string): TypedLines {
  const [all, setAll] = useState<readonly (TypedOne & { send: () => Promise<unknown> })[]>([]);
  const turn = useRef(Promise.resolve());
  const last = useRef(0);
  const change = (id: number, to: string | null) => setAll((now) => now.map((one) => (one.id === id ? { ...one, why: to } : one)));
  const drop = (id: number) => setAll((now) => now.filter((one) => one.id !== id));
  const go = (id: number, send: () => Promise<unknown>) => {
    turn.current = turn.current.then(send).then(
      () => drop(id),
      (error: unknown) => change(id, why(error)),
    );
  };
  return {
    sending: all.filter((one) => one.why === null),
    refused: all.filter((one) => one.why !== null),
    put: (line, send) => {
      last.current += 1;
      const id = last.current;
      setAll((now) => [...now, { id, line, why: null, send }]);
      go(id, send);
    },
    again: (id) => {
      const one = all.find((each) => each.id === id);
      if (!one || one.why === null) return;
      change(id, null);
      go(id, one.send);
    },
    drop,
  };
}
