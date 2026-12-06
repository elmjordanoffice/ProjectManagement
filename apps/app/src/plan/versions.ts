/**
 * The changes to tasks made in this app, so that a person's own changes are never taken for
 * someone else's.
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
