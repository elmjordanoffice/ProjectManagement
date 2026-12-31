import { isSoon, isUnseen, type Asked, type Counted } from './frame/smooth';

/** What was pressed last: what it opens comes from its side, and it stays lit for as long as that is open. */
interface Pressed {
  id: string;
  /** Where in the window, where that is known. */
  at: { x: number; y: number } | null;
  node: unknown;
  time: number;
  /** Whether it was open before the press, where the control says so. */
  was: boolean | null;
  /** What it opened has been shut again. */
  over: boolean;
  /** When what it opened had first been on the screen, asked of that itself. */
  drawn: (() => number | null) | null;
}

/** What a control says of what it opens: that it does, and whether that is open now. */
interface Opens {
  'aria-haspopup'?: unknown;
  'aria-expanded'?: boolean | null | undefined;
}

/** What opens later than this wasn't opened by that press. */
const RECENT = 1500;

let last: Pressed | null = null;
/** What is lit, and by how many open things. */
const lit = new Map<string, number>();
const told = new Set<() => void>();

const light = (id: string, by: 1 | -1) => {
  const now = (lit.get(id) ?? 0) + by;
  if (now > 0) lit.set(id, now);
  else lit.delete(id);
  for (const tell of told) tell();
};

export const pressed = {
  note(id: string, node: unknown, at: Pressed['at'], control: object = {}): void {
    last = { id, node, at, time: performance.now(), was: (control as Opens)['aria-expanded'] ?? null, over: false, drawn: null };
  },
  /**
   * Whether this is only the second half of a double press, on what the first half opened or shut: that is done once. What
   * it opened may not be there yet, so the control's own word is taken for it, and nobody means to shut what they have not
   * seen. Where the first press opened nothing, as on a table's cell, which it only came to, or where that has been shut
   * since, by Escape say, this one counts, however soon it comes; so does one that the browser counts as a press of its own.
   */
  twice(id: string, time: number, control: object, count: Counted = null): boolean {
    if (last?.id !== id || last.over) return false;
    const { 'aria-haspopup': opens, 'aria-expanded': open } = control as Opens;
    const drawn = last.drawn?.();
    const comes = drawn === undefined && !!opens && open === true && last.was === false && time - last.time < RECENT;
    if (comes || (drawn !== undefined && isUnseen(drawn, time))) return true;
    if (count === 'alone' || !isSoon(last.time, drawn ?? last.time, time, count)) return false;
    return lit.has(id) || (!!opens && (typeof open !== 'boolean' || open !== last.was));
  },
  /** What opens next is asked for with a key of the app's own, such as Ctrl K, so the press before that didn't open it. */
  byKey(): void {
    last = null;
  },
  /** Where what is opening now was opened from. */
  at(): Pressed['at'] {
    return last && performance.now() - last.time < RECENT ? last.at : null;
  },
  /** The press that opens what is opening now: where, and when. */
  asked(): Asked | null {
    return last?.at && performance.now() - last.time < RECENT ? { ...last.at, time: last.time } : null;
  },
  /** What it was, for a change that starts there. */
  node(): unknown {
    return last && performance.now() - last.time < RECENT ? last.node : null;
  },
  /** Keeps what was pressed lit until the returned is called. What it opened says when it had first been on the screen. */
  hold(drawn: Pressed['drawn'] = null): () => void {
    if (!last || performance.now() - last.time >= RECENT) return () => undefined;
    const by = last;
    [by.over, by.drawn] = [false, drawn];
    light(by.id, 1);
    return () => {
      by.over = true;
      light(by.id, -1);
    };
  },
  lit: (id: string) => lit.has(id),
  listen(tell: () => void): () => void {
    told.add(tell);
    return () => void told.delete(tell);
  },
};
