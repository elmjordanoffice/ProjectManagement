/**
 * The plan's undo history, apart from React so it can be tested on its own.
 *
 * Each step reverts one change, and only while the task or link is still as that change left it:
 * the step carries the version the change produced and sends it, so the server refuses the undo
 * when anyone has changed the item since, rather than silently overwriting that later change. When
 * a step is reverted, the steps below it that expected the item as it was before now expect it as
 * it is after the undo, so undoing several changes to one task in a row still works.
 *
 * The history belongs to one project in one organisation. Changing either starts a new history, so
 * Ctrl+Z never changes a project that is not on screen.
 */

/** A task or a link at one version. */
export interface Ref {
  id: string;
  version: number;
}

export interface UndoStep {
  /** The item as it was before the change, or null when the change created it. */
  before: Ref | null;
  /** The item as the change left it, or null when the change removed it or keeps no version. */
  after: Ref | null;
  /**
   * Reverts the change, given the item as this step now expects to find it. Resolves with the item
   * that stands for `before` again (a removed link comes back with a new id), or null. Throws when
   * the server refuses.
   */
  revert: (after: Ref | null) => Promise<Ref | null>;
}

const LIMIT = 30;

export class UndoHistory {
  private steps: (UndoStep & { id: number })[] = [];
  private scope: string | null = null;
  private next = 1;

  /** Starts a new history when the project or organisation is not the one the history is for. */
  enter(scope: string): void {
    if (scope === this.scope) return;
    this.scope = scope;
    this.steps = [];
  }

  /**
   * Keeps a step for a change made in `scope` and returns its id. A change that finished after the
   * person moved to another project is not kept: its project is no longer on screen.
   */
  push(scope: string, step: UndoStep): number | null {
    if (scope !== this.scope) return null;
    const id = this.next++;
    this.steps = [...this.steps.slice(-(LIMIT - 1)), { ...step, id }];
    return id;
  }

  /** Takes out the newest step, or the step with this id (the one a toast names), if it is still here. */
  take(scope: string, id?: number): UndoStep | undefined {
    if (scope !== this.scope) return undefined;
    const at = id === undefined ? this.steps.length - 1 : this.steps.findIndex((s) => s.id === id);
    if (at < 0) return undefined;
    const [step] = this.steps.splice(at, 1);
    return step;
  }

  /**
   * After a step was reverted: the item is back as it was before that change, now as `now`, so the
   * steps that expected it as it was before expect `now` instead.
   */
  settle(before: Ref | null, now: Ref | null): void {
    if (!before || !now) return;
    this.steps = this.steps.map((s) =>
      s.after && s.after.id === before.id && s.after.version === before.version ? { ...s, after: now } : s,
    );
  }
}
