import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type Dispatch, type RefObject, type SetStateAction } from 'react';
import type { ScrollView } from 'react-native';
import { useGlobalSearchParams, usePathname } from 'expo-router';
import { PUT } from '../kit/frame/folding';
import { AT_LAST, COMES, FRAMES, onHand, stays } from '../kit/parts/stays';
import { cameFrom } from '../kit/parts/wayBack';
import { onLeft } from '../lib/query';
import { isWeb } from '../ui/web';
import { Places, type Here, type Pressed } from './places';

const places = new Places({
  entry: () => (isWeb ? ((window.history.state as { id?: string } | null)?.id ?? null) : null),
  path: () => (isWeb ? window.location.pathname : ''),
  address: () => (isWeb ? window.location.pathname + window.location.search : ''),
});
onLeft(() => places.forget());
cameFrom.there = (href) => isWeb && places.cameFrom(href);
stays.of = (path) => places.at(path).own;

/** A page that has stood still for this many frames has all its rows above the place. */
const STANDS = 3;

const WRITES = 'input, textarea, [contenteditable="true"]';
const main = () => document.getElementById('main');
const lost = () => document.activeElement === document.body || document.activeElement === main();

function pressedOn(target: EventTarget | null): Pressed | null {
  const at = (target as HTMLElement | null)?.closest?.<HTMLElement>('[data-row], a[href], [aria-label]');
  const page = main();
  if (!at || !page?.contains(at)) return null;
  const by = at.dataset.row !== undefined ? 'data-row' : at.hasAttribute('href') ? 'href' : 'aria-label';
  const find = `[${by}="${CSS.escape(at.getAttribute(by)!)}"]`;
  return { find, nth: [...page.querySelectorAll(find)].indexOf(at), top: at.getBoundingClientRect().top };
}
const found = ({ find, nth }: Pressed) => main()?.querySelectorAll<HTMLElement>(find)[nth] ?? null;

/** Brings a page to where it was left, before it is painted where what it shows is kept on the device. A finger, a wheel or a key ends it. */
function bring({ y, pressed }: Here, page: () => HTMLElement | null, over: () => void): () => void {
  const began = performance.now();
  // A slow device draws few frames in that time, so it gets as many as a fast one, within reason.
  const late = () => {
    const took = performance.now() - began;
    return took >= AT_LAST || (took >= COMES && steps >= FRAMES);
  };
  let steps = 0;
  let frame = 0;
  let still = 0;
  let last = -1;
  let put: HTMLElement | null = null;
  const stop = () => {
    cancelAnimationFrame(frame);
    put?.removeAttribute(PUT);
    away();
    over();
  };
  const step = () => {
    const at = page();
    const row = pressed && found(pressed);
    if (at) {
      put = at;
      at.setAttribute(PUT, '');
      if (last < 0) at.scrollTop = y;
      // Rows that are drawn only now may be higher than they were reckoned: what was pressed is what stands where it stood.
      if (row && at.contains(row)) at.scrollTop += row.getBoundingClientRect().top - pressed.top;
      else at.scrollTop = y;
      still = Math.abs(at.scrollTop - last) < 1 && (row || !pressed) && (at.scrollTop > 0 || y === 0) ? still + 1 : 0;
      last = at.scrollTop;
    } else {
      // A table that fills its page has put itself where it was: only the row is waited for. A page that was scrolled is still to come.
      still = (row || !pressed) && y === 0 ? still + 1 : 0;
    }
    steps++;
    if (still < STANDS && !late()) {
      frame = requestAnimationFrame(step);
      return;
    }
    stop();
    // A field shows that it can be written in whoever comes to it, and on a tablet brings up the keys: nobody asked for that by coming back.
    if (lost()) (row && !row.matches(WRITES) ? row : main())?.focus({ preventScroll: true });
  };
  const away = onHand(stop);
  step();
  return stop;
}

/**
 * A page that is opened starts at its top, and takes the keyboard where what was pressed is gone with the page before it. One
 * that is come back to, with the way back or forward or from its space's tab, stands where it was left, with the keyboard on
 * what was pressed there.
 */
export function usePagePlace(scroller: RefObject<ComponentRef<typeof ScrollView> | null>, project: string | undefined): void {
  const pathname = usePathname();
  // Two entries may have one path, and differ in what is asked of it.
  useGlobalSearchParams();
  const here = places.at(pathname);
  const was = useRef(here);
  const bringing = useRef(false);
  const node = useCallback(() => (scroller.current?.getScrollableNode() as unknown as HTMLElement | undefined) ?? null, [scroller]);

  // The browser is there a moment after the page is drawn, and may be taken back before anything is scrolled or pressed on it.
  useEffect(() => {
    const there = setTimeout(() => places.at(pathname));
    return () => clearTimeout(there);
  }, [here, pathname]);

  // Another project's pages have places of their own.
  const of = useRef(project);
  useEffect(() => {
    if (of.current !== project && of.current !== undefined) places.forget();
    of.current = project;
  }, [project]);

  useLayoutEffect(() => {
    const before = was.current;
    if (before === here) return;
    was.current = here;
    if (isWeb && here.back) {
      bringing.current = true;
      return bring({ ...here, pressed: here.pressed && { ...here.pressed } }, node, () => {
        bringing.current = false;
      });
    }
    if (before.path === here.path) return;
    scroller.current?.scrollTo({ y: 0, animated: false });
    if (!isWeb) return;
    const later = requestAnimationFrame(() => {
      if (document.activeElement === document.body) main()?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(later);
  }, [here, scroller, node]);

  useEffect(() => {
    if (!isWeb) return;
    const keep = (pressed?: Pressed) => {
      if (!bringing.current) places.keep(node()?.scrollTop ?? null, pressed);
    };
    const scrolled = (e: Event) => {
      if (e.target === node()) keep();
    };
    const press = (e: Event) => keep(pressedOn(e.target) ?? undefined);
    const touch = () => keep();
    document.addEventListener('scroll', scrolled, { capture: true, passive: true });
    document.addEventListener('click', press, true);
    window.addEventListener('pointerdown', touch, true);
    window.addEventListener('keydown', touch, true);
    return () => {
      document.removeEventListener('scroll', scrolled, true);
      document.removeEventListener('click', press, true);
      window.removeEventListener('pointerdown', touch, true);
      window.removeEventListener('keydown', touch, true);
    };
  }, [node]);
}

/** Something a page keeps of itself for the way back, such as what is folded: `useState`, but a page that is come back to has it again. */
export function useHere<T>(key: string, first: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const { own } = places.at(usePathname());
  const [value, set] = useState<T>(() => (own.has(key) ? (own.get(key) as T) : first instanceof Function ? first() : first));
  useEffect(() => {
    own.set(key, value);
  }, [own, key, value]);
  return [value, set];
}

/** The same for what isn't drawn, such as how far a surface of the page's own is scrolled. */
export function useHereRef<T>(key: string, first: T): { current: T } {
  const { own } = places.at(usePathname());
  const [kept] = useState(() => ({
    get current(): T {
      return own.has(key) ? (own.get(key) as T) : first;
    },
    set current(value: T) {
      own.set(key, value);
    },
  }));
  return kept;
}

/** Notes the open page as the last of its space, and says where another space was left, for its tab. */
export function useSpaces(space: string | null): (id: string) => { href: string; before: () => void } | null {
  const pathname = usePathname();
  useEffect(() => {
    if (!space) return;
    places.at(pathname);
    places.inSpace(space);
  }, [space, pathname]);
  return useCallback((id) => {
    const href = places.lastIn(id);
    return href === null ? null : { href, before: () => places.goTo(id) };
  }, []);
}
