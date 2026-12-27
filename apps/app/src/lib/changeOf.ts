import { useRef, useState } from 'react';
import { useMutation, type UseMutationOptions } from '@tanstack/react-query';

/** What became of the last press for one record: it is on its way, it failed, or neither. */
export interface Became {
  isPending: boolean;
  error: unknown;
}
/** By record. `press` tells an answer to an earlier press from one to the press made since. */
type Each = Readonly<Record<string, Became & { press: number }>>;

const NOTHING: Became = { isPending: false, error: null };

export const sent = (each: Each, id: string, press: number): Each => ({ ...each, [id]: { press, isPending: true, error: null } });
/** An answer to an earlier press says nothing of what was sent since. */
export const ended = (each: Each, id: string, press: number, error: unknown = null): Each => (each[id]?.press === press ? { ...each, [id]: { press, isPending: false, error } } : each);
export const becameOf = (each: Each, id: string): Became => each[id] ?? NOTHING;
export const anySent = (each: Each): boolean => Object.values(each).some((one) => one.isPending);

interface Ends<T> {
  onSuccess?: (done: T) => void;
  onError?: (why: unknown) => void;
}

export interface ChangeOf<V, T> {
  mutate: (given: V, ends?: Ends<T>) => void;
  mutateAsync: (given: V, ends?: Ends<T>) => Promise<T>;
  of: (id: string) => Became;
  /** One of them is on its way: for parts that are kept at one version, such as the figures of a report, where the next waits for it. */
  isPending: boolean;
}

/**
 * A change that a page makes to whichever of its records a person presses, such as a correction. A mutation of its own knows
 * the last press alone: what it failed with would stand in the panel of the next record, and what failed for the one before
 * would be said nowhere. This one keeps what became of each record by itself, so a panel can only draw its own; and what a
 * press asks to happen at its end happens, whichever press came after it.
 */
export function useChangeOf<V, T>(change: UseMutationOptions<T, Error, V>, idOf: (given: V) => string): ChangeOf<V, T> {
  const { mutateAsync: send } = useMutation(change);
  const [each, setEach] = useState<Each>({});
  const presses = useRef(0);
  const mutateAsync = (given: V, { onSuccess, onError }: Ends<T> = {}) => {
    const id = idOf(given);
    const press = (presses.current += 1);
    setEach((was) => sent(was, id, press));
    return send(given).then(
      (done) => {
        setEach((was) => ended(was, id, press));
        onSuccess?.(done);
        return done;
      },
      (why: unknown) => {
        setEach((was) => ended(was, id, press, why));
        onError?.(why);
        throw why;
      },
    );
  };
  return { mutateAsync, mutate: (given, ends) => void mutateAsync(given, ends).catch(() => undefined), of: (id) => becameOf(each, id), isPending: anySent(each) };
}
