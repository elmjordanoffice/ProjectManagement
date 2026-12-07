/**
 * The changes to tasks made in this app, so that the person's own changes to a task are not taken
 * for someone else's.
 *
 * A task's version goes up by one with every change. An edit is saved against the version the
 * person saw, so the server refuses it when someone else has changed the task since. The person's
 * own changes move the version too, often before the plan on screen has caught up with them; they
 * are not someone else's, so an edit is saved past them, and no further. Changes to one task are
 * also sent one at a time, each once the one before has landed, so a second change does not race
 * the first and get refused because of it.
 */
export class OwnChanges {
  private made = new Map<string, Set<number>>();
  private last = new Map<string, Promise<void>>();

  /** Notes that a change made here took the task to `version`. */
  record(id: string, version: number): void {
    const made = this.made.get(id) ?? new Set<number>();
    made.add(version);
    this.made.set(id, made);
  }

  /**
   * The version to save an edit made from `version` against: past the changes made here since, up
   * to the first change made by anyone else, which the server then refuses to overwrite.
   */
  rebase(id: string, version: number): number {
    const made = this.made.get(id);
    let at = version;
    while (made?.has(at + 1)) at += 1;
    return at;
  }

  /** Runs `send` once every change to this task sent before it has landed or been refused. */
  inTurn<T>(id: string, send: () => Promise<T>): Promise<T> {
    const run = (this.last.get(id) ?? Promise.resolve()).then(send);
    const settled = run.then(
      () => undefined,
      () => undefined,
    );
    this.last.set(id, settled);
    void settled.then(() => {
      if (this.last.get(id) === settled) this.last.delete(id);
    });
    return run;
  }
}

/** How many changes to one task's list are kept: far more than land before the plan catches up. */
const KEEP = 20;

/**
 * The same for what a change replaces whole and that carries no version: the people on a task and
 * the links into it. Each change made here is noted as the list it replaced, the list it saved and
 * when it landed. An edit made from a list the plan showed is saved past the changes made here since
 * that plan was fetched, in the order they landed. A change that did not start from the list reached
 * by then is passed over: the plan already showed it, or someone else changed the list in between,
 * and then the server refuses the edit. Changes the plan showed before it was fetched are never
 * replayed, so a teammate who later puts a list back as it was is not mistaken for the person.
 */
export class OwnLists<T> {
  private made = new Map<string, { from: string; to: readonly T[]; at: number }[]>();

  constructor(
    private readonly key: (item: T) => string,
    private readonly clock: () => number = Date.now,
  ) {}

  private sign(list: readonly T[]): string {
    return list.map(this.key).sort().join('\n');
  }

  /** Notes that a change made here replaced `from` with `to` on the task. */
  record(id: string, from: readonly T[], to: readonly T[]): void {
    const made = [...(this.made.get(id) ?? []), { from: this.sign(from), to, at: this.clock() }];
    this.made.set(id, made.slice(-KEEP));
  }

  /** The list to save an edit against, made from `seen` as shown by a plan fetched at `shownAt`. */
  rebase(id: string, seen: readonly T[], shownAt: number): readonly T[] {
    let at = seen;
    for (const change of this.made.get(id) ?? []) {
      if (change.at >= shownAt && change.from === this.sign(at)) at = change.to;
    }
    return at;
  }

  /** Whether two lists hold the same items, in any order. */
  same(a: readonly T[], b: readonly T[]): boolean {
    return this.sign(a) === this.sign(b);
  }
}
