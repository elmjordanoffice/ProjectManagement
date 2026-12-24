import { TAKES, type Asked } from './frame/smooth';

/** What was pressed last: what it opens comes from its side, and it stays lit for as long as that is open. */
interface Pressed {
  id: string;
  /** Where in the window, where that is known. */
  at: { x: number; y: number } | null;
  node: unknown;
  time: number;
  /** What it opened has been shut again. */
  over: boolean;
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
  note(id: string, node: unknown, at: Pressed['at']): void {
    last = { id, node, at, time: performance.now(), over: false };
  },
  /**
   * Whether this is only the second half of a double press on what opened something: it doesn't close it again. What
   * `opens` for sure needs no waiting for what it opened to be there. Once that has been shut, by Escape say, a press
   * opens it again, however soon it comes.
   */
  twice: (id: string, time: number, opens: boolean): boolean => (opens || lit.has(id)) && last?.id === id && !last.over && time - last.time < TAKES,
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
  /** Keeps what was pressed lit until the returned is called. */
  hold(): () => void {
    if (!last || performance.now() - last.time >= RECENT) return () => undefined;
    const by = last;
    by.over = false;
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
