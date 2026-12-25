/**
 * Where a person was on each page of this visit, so that the way back brings them there and not to the top (docs/architecture.md
 * section 7.2). A place belongs to one entry of the browser's history, not to an address: the same list opened twice has two, and
 * so do a list and one of its entries at the same address.
 * It is kept in memory, for this visit alone, and forgotten with whoever signs out. Apart from React, so that it can be tested.
 */

/** What had the keyboard, or was pressed to go on, and how to find it again: the same thing may stand on a page more than once. */
export interface Pressed {
  find: string;
  nth: number;
  /** How far down the window it stands, wherever the page is scrolled since. */
  top: number;
}

export interface Here {
  /** The browser's entry, once the browser is there. */
  entry: string | null;
  path: string;
  /** The path with how the page was read, as the browser has it. */
  address: string;
  /** How far the page was scrolled. */
  y: number;
  pressed: Pressed | null;
  /** What the page keeps of itself: what is folded, how it is read. */
  own: Map<string, unknown>;
  /** The person has been here, and has come back. */
  back: boolean;
  /** The page this one was opened from, which is the browser's entry before it. */
  from: string | null;
}

/** The entry that the browser is on: the router gives each one a name, and the browser goes there before the page is drawn. */
export interface Browser {
  entry: () => string | null;
  path: () => string;
  address: () => string;
}

const MOST = 60;
const fresh = (path: string, entry: string | null = null): Here => ({ entry, path, address: path, y: 0, pressed: null, own: new Map(), back: false, from: null });
const plain = (path: string) => {
  try {
    return decodeURI(path);
  } catch {
    return path;
  }
};

export class Places {
  private here = fresh('');
  private before = this.here;
  private readonly entries = new Map<string, Here>();
  /** The last place in each space, for its tab. */
  private readonly spaces = new Map<string, Here>();
  private next: Here | null = null;

  constructor(private readonly browser: Browser) {}

  /** The place of the page that is open now. Asked again for the same page, it is the same place. */
  at(path: string): Here {
    // Between a press and the page it opens, the browser is still on the page before.
    const entry = plain(this.browser.path()) === plain(path) ? this.browser.entry() : null;
    const kept = entry === null ? undefined : this.entries.get(entry);
    const known = kept && plain(kept.path) === plain(path) ? kept : undefined;
    if (plain(this.here.path) === plain(path)) {
      if (entry === null || entry === this.here.entry) return this.here;
      if (this.here.entry === null) {
        this.here.entry = entry;
        // It took the place of the page before, as a redirect does.
        if (entry === this.before.entry) this.here.from = this.before.from;
      } else this.here = known ? this.again(known, entry) : { ...fresh(path, entry), from: path };
      return this.here;
    }
    // Until the browser is on the next page, the one before it may be drawn once more.
    if (this.here.entry === null && entry !== null && entry === this.before.entry) return this.before;
    this.before = this.here;
    const { next } = this;
    this.next = null;
    // A page opened from its space's tab is where it was left, and from now on a place of its own.
    this.here = known ? this.again(known, entry) : next && plain(next.path) === plain(path) ? this.again(next, null) : fresh(path);
    if (!known) this.here.from = this.before.path || null;
    return this.here;
  }

  private again(kept: Here, entry: string | null): Here {
    return { ...kept, entry, pressed: kept.pressed && { ...kept.pressed }, own: new Map(kept.own), back: true };
  }

  /**
   * Notes how far the open page is scrolled, and what was pressed on it, once the browser is there. `null` where nothing scrolls the
   * page as a whole, as where a table fills it and keeps its own place: what the page keeps of itself is noted all the same.
   */
  keep(y: number | null, pressed?: Pressed): void {
    if (this.here.path === '' || plain(this.browser.path()) !== plain(this.here.path)) return;
    const here = this.at(this.here.path);
    if (here.entry === null) return;
    if (pressed) here.pressed = pressed;
    else if (here.pressed && y !== null) here.pressed.top -= y - here.y;
    if (y !== null) here.y = y;
    here.address = this.browser.address();
    this.entries.delete(here.entry);
    this.entries.set(here.entry, here);
    if (this.entries.size > MOST) this.entries.delete(this.entries.keys().next().value!);
  }

  /** Whether the browser's way back leads to this address, whatever was asked of it then. */
  cameFrom(href: string): boolean {
    return this.here.from !== null && plain(this.here.from) === plain(href.split(/[?#]/)[0]!);
  }

  /** The page that is open is the last one of this space. */
  inSpace(space: string): void {
    this.spaces.set(space, this.here);
  }

  /** The address this space was left at. */
  lastIn(space: string): string | null {
    return this.spaces.get(space)?.address ?? null;
  }

  /** Its tab was pressed: the page that opens next is where it was left. */
  goTo(space: string): void {
    this.next = this.spaces.get(space) ?? null;
  }

  /** Another project's pages, or nobody's: none of the places are theirs. */
  forget(): void {
    this.entries.clear();
    this.spaces.clear();
    this.next = null;
    this.here = this.before = fresh(this.here.path);
  }
}
