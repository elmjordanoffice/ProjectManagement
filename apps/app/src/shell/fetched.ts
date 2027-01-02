/** The code of the pages, fetched once each, and what is on its way. Kept free of the browser and of React, so it can be tested. */
import type { OrgRole } from '@almodeer/domain';
import { PartLost } from '../lib/part';
import { ORGANISATION_HOME, organisationLeadsTo } from '../organisation/pages';

/** A press on the page that is open already leads nowhere, and is over by then. */
const OVER = 1000;
/** One that leads somewhere else is over when that page is there. A slow phone can take seconds to draw it; one that has not come by then won't. */
const GIVEN_UP = 15_000;
/** A page that has its code opens without its first answers once a press has waited for them this long. Until then the page before it stays. */
export const WITHOUT = 300;
/** The app leads a person on from an address that is only a way to another (`leadsOn`). Where it can't, because that part of it didn't come, a press leads on after this long. */
const LED = 5000;

/**
 * An address that only leads on: the app's own, to each person's first page once their projects are known, and the
 * organisation's, to the first of its pages.
 */
export const leadsOn = (pathname: string, role: OrgRole, phone: boolean): boolean => pathname === '/' || (pathname === ORGANISATION_HOME && organisationLeadsTo(role, phone) !== null);

interface One {
  is: 'coming' | 'there' | 'lost';
  why?: PartLost;
  done: Promise<void>;
}

export class Fetched {
  private readonly pages = new Map<string, One>();
  private readonly tells = new Set<() => void>();
  /** The press that hasn't arrived yet. */
  private going: { page: string; waits: boolean; gone: boolean } | null = null;
  /** The page the last press left for. It may still open while a newer press waits, however long that takes. */
  private led: string | null = null;
  /** The page that is open. */
  private open: string | null = null;
  /** An address is open that has yet to lead the person on: the app's own, or the organisation's. */
  private landing = false;
  /** A press that has all it needs, and waits for that. */
  private held: (() => void) | null = null;

  constructor(private readonly code: (page: string) => Promise<unknown>) {}

  there(page: string): boolean {
    return this.pages.get(page)?.is === 'there';
  }

  /** Its code is not here yet. One whose code couldn't be reached isn't coming: the page is opened and says itself what is wrong. */
  coming(page: string): boolean {
    return (this.pages.get(page)?.is ?? 'coming') === 'coming';
  }

  /** Why it couldn't be had. */
  lost(page: string): PartLost | null {
    return this.pages.get(page)?.why ?? null;
  }

  /** The page that a press is on its way to. */
  onTheWay(): string | null {
    return this.going?.page ?? null;
  }

  /** That press has to wait for the page's code. */
  readonly waits = (): boolean => this.going?.waits ?? false;

  fetch(page: string): Promise<void> {
    const known = this.pages.get(page);
    // What was lost is asked for again.
    if (known && known.is !== 'lost') return known.done;
    const one: One = {
      is: 'coming',
      done: this.code(page).then(
        () => {
          one.is = 'there';
          this.tell();
        },
        (error: unknown) => {
          one.is = 'lost';
          one.why = error instanceof PartLost ? error : new PartLost('ours', error);
          this.tell();
        },
      ),
    };
    this.pages.set(page, one);
    // One that is asked for again is on its way once more.
    if (known) this.tell();
    return one.done;
  }

  /**
   * Leaves for a page once its code is there, or can't be reached. Until then the person is on the page the press was made on,
   * and the router with them: a page that is opened without its code is a blank. The last press is the one that counts.
   * One made while the app opens leaves when the person's first page is there, which would otherwise open over where it led.
   * `answers`: what the page asks first, where some of it has still to come. It is waited for as well, for a moment and no longer.
   */
  go(page: string | null, leave: (ready: boolean) => void, answers?: Promise<unknown> | null): void {
    if (page === null) {
      this.stay();
      return leave(false);
    }
    const mine = { page, waits: !this.there(page), gone: false };
    this.going = mine;
    this.tell();
    const now = () => {
      if (this.going !== mine) return;
      if (this.landing) {
        this.held = now;
        setTimeout(() => {
          if (this.held === now) this.arrive(null);
        }, LED);
        return;
      }
      mine.gone = true;
      this.led = page;
      setTimeout(() => this.going === mine && this.stay(), page === this.open ? OVER : GIVEN_UP);
      leave(this.there(page));
    };
    const first = answers ? Promise.race([answers, new Promise((over) => setTimeout(over, WITHOUT))]) : null;
    if (mine.waits || first) void Promise.all([this.fetch(page), first]).then(now);
    else now();
  }

  /**
   * A page is open. That ends the press on its way, unless it is only where the press before it led, or where the app itself
   * led someone from an address that only leads on (`leadsOn`): a press made while that page was still to come is not taken
   * back by it. Nor is it by the page it was made on, which writes in its own address what was typed on it (`lib/typed.ts`).
   */
  arrive(page: string | null, own = false): void {
    const landed = this.landing && !own;
    const same = page !== null && page === (this.led ?? this.open);
    this.open = page;
    this.landing = own;
    if (landed && this.going && !this.going.gone) {
      const leave = this.held;
      this.held = null;
      this.led = null;
      leave?.();
      return;
    }
    if (!same) this.led = null;
    else if (this.going && !this.going.gone) return;
    this.stay();
  }

  /** The person is there, or went somewhere else meanwhile. */
  readonly stay = (): void => {
    if (!this.going) return;
    this.going = null;
    this.tell();
  };

  /** Calls back once no press is on its way: at once, or when it has ended. */
  readonly arrived = (then: () => void): void => {
    if (!this.going) return then();
    const stop = this.listen(() => {
      if (this.going) return;
      stop();
      then();
    });
  };

  readonly listen = (tell: () => void): (() => void) => {
    this.tells.add(tell);
    return () => void this.tells.delete(tell);
  };

  private tell(): void {
    this.tells.forEach((tell) => tell());
  }
}
