/**
 * Work that takes much of the server's memory stands in a line: as much goes on at once as there is room for, and the
 * rest waits before it takes any. Everybody has a fair share of it. Of those who wait, whoever was let in longest ago
 * goes first, and nobody holds more than half of the room while it is more than one piece of work, so one person who
 * asks for a hundred files, or one link that everybody opens, keeps the others waiting for a piece of work and not for
 * a hundred.
 */
import { AsyncLocalStorage } from 'node:async_hooks';

/** The line is too long: whoever asked is told to try again in a moment. */
export class Busy extends Error {
  constructor() {
    super('busy');
  }
}

interface Waiting {
  who: string;
  size: number;
  begin: () => void;
}

export interface LineRules {
  /** How much goes on at once, in whatever the sizes count. */
  room: number;
  /** How many of one person's, and of everybody's, may wait. */
  each: number;
  all: number;
}

export class Line {
  private held = 0;
  private readonly holds = new Map<string, number>();
  /** When somebody who still has work here was last let in. */
  private readonly letIn = new Map<string, number>();
  private turn = 0;
  private waiting: Waiting[] = [];
  /** For whatever is done within a turn, which needs no other turn of its own. What it began and left behind does, once the turn is over. */
  private readonly within = new AsyncLocalStorage<{ over: boolean }>();

  constructor(private readonly rules: LineRules) {}

  /** Does the work in its turn. */
  async take<T>(who: string, size: number, waitMs: number, work: () => Promise<T>): Promise<T> {
    if (this.within.getStore()?.over === false) return work();
    const leave = await this.enter(who, size, waitMs);
    const turn = { over: false };
    try {
      return await this.within.run(turn, work);
    } finally {
      turn.over = true;
      leave();
    }
  }

  /** Waits for a turn for as long as `waitMs`, and gives what ends it. Larger than all the room is the same as all of it. Throws Busy. */
  async enter(who: string, size: number, waitMs: number): Promise<() => void> {
    const wants = Math.min(size, this.rules.room);
    if (this.waiting.length === 0 && this.fits(who, wants)) this.begin(who, wants);
    else await this.wait(who, wants, waitMs);
    let left = false;
    return () => {
      if (left) return;
      left = true;
      this.end(who, wants);
    };
  }

  private fits(who: string, size: number): boolean {
    return this.held + size <= this.rules.room && !this.hasShare(who, size);
  }

  private hasShare(who: string, size: number): boolean {
    const own = this.holds.get(who) ?? 0;
    return own > 0 && own + size > this.rules.room / 2;
  }

  private wait(who: string, size: number, waitMs: number): Promise<void> {
    if (this.waiting.length >= this.rules.all || this.waiting.filter((w) => w.who === who).length >= this.rules.each) throw new Busy();
    return new Promise((resolve, reject) => {
      const asked: Waiting = {
        who,
        size,
        begin: () => {
          clearTimeout(late);
          resolve();
        },
      };
      const late = setTimeout(() => {
        this.waiting = this.waiting.filter((w) => w !== asked);
        this.forget(who);
        reject(new Busy());
        this.next();
      }, waitMs);
      this.waiting.push(asked);
      this.next();
    });
  }

  private begin(who: string, size: number): void {
    this.held += size;
    this.holds.set(who, (this.holds.get(who) ?? 0) + size);
    this.letIn.set(who, ++this.turn);
  }

  private end(who: string, size: number): void {
    this.held -= size;
    const own = (this.holds.get(who) ?? 0) - size;
    if (own > 0) this.holds.set(who, own);
    else this.holds.delete(who);
    this.next();
    this.forget(who);
  }

  private forget(who: string): void {
    if (!this.holds.has(who) && !this.waiting.some((w) => w.who === who)) this.letIn.delete(who);
  }

  /** Lets in as many as there is room for. Whoever's turn it is isn't passed over for somebody smaller. */
  private next(): void {
    for (;;) {
      let first: Waiting | undefined;
      for (const w of this.waiting) {
        if (this.hasShare(w.who, w.size)) continue;
        if (!first || (this.letIn.get(w.who) ?? 0) < (this.letIn.get(first.who) ?? 0)) first = w;
      }
      if (!first || this.held + first.size > this.rules.room) return;
      const chosen = first;
      this.waiting = this.waiting.filter((w) => w !== chosen);
      this.begin(chosen.who, chosen.size);
      chosen.begin();
    }
  }
}
