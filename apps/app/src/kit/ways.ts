import { useEffect, useMemo, useRef } from 'react';

/** How near a press is: a pointer or the keyboard rests on a link, or it is being pressed. */
export type Near = 'rests' | 'down';

interface Ways {
  near: (href: string, how: Near) => void;
  go: (href: string, leave: (ready: boolean) => void) => void;
  /** Whether it is the page that is open, with something else asked of it: it is opened as a page of its own, which the way back returns from. */
  beside: (href: string) => boolean;
  /** Calls back once nobody is on the way to another page: at once, or when they are there. */
  arrived: (then: () => void) => void;
}

/** What is done for a link before and while it is pressed. Whoever knows the pages says so (`shell/ahead.ts`); by itself a link only leads there. */
export const ways: Ways = {
  near: () => undefined,
  go: (_, leave) => leave(false),
  beside: () => false,
  arrived: (then) => then(),
};

/** A pointer that stays this long on a link means it, and one that crosses it doesn't; the keyboard passes over more of them. */
const POINTER = 65;
const KEYBOARD = 150;

interface Rests {
  onHoverIn: () => void;
  onHoverOut: () => void;
  onFocus: () => void;
  onBlur: () => void;
  onPressIn: () => void;
}

/** What a link does as a press comes near: the page it leads to is fetched, so that it is there when the press is. Nothing for what isn't a link to a page. */
export function useNear(href: string | undefined): Rests | null {
  const wait = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const page = href === undefined || href.startsWith('#') ? null : href;
  useEffect(() => () => clearTimeout(wait.current), [page]);
  return useMemo(() => {
    if (page === null) return null;
    const leave = () => clearTimeout(wait.current);
    const rest = (ms: number) => () => {
      leave();
      wait.current = setTimeout(() => ways.near(page, 'rests'), ms);
    };
    return { onHoverIn: rest(POINTER), onHoverOut: leave, onFocus: rest(KEYBOARD), onBlur: leave, onPressIn: () => ways.near(page, 'down') };
  }, [page]);
}

/** What a link does as a press comes near, before whatever its page asked for of the same. */
export function both<P extends object>(near: Rests | null, rest: P): P {
  if (!near) return rest;
  const own = rest as Record<string, ((e: unknown) => void) | undefined>;
  const together = Object.entries(near).map(([name, does]) => {
    const asked = own[name];
    return [name, asked ? (e: unknown) => (does(), asked(e)) : does] as const;
  });
  return { ...rest, ...Object.fromEntries(together) };
}
