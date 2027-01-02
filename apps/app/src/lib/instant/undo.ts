/**
 * The app's one undo and redo history, apart from React so it can be tested on its own.
 *
 * Each step reverts one change, and only while the task or link is still as that change left it:
 * the step carries the version the change produced and sends it, so the server refuses the undo
 * when anyone has changed the item since, rather than silently overwriting that later change. When
 * a step is reverted, the steps below it that expected the item as it was before now expect it as
 * it is after the undo, so undoing several changes to one task in a row still works.
 *
 * A reverted step waits to be made again (redo), newest first, until the person makes a new change.
 * Redoing works the same way round: the step expects the item as the undo left it, and once made
 * again, the steps that expected the item as the change left it expect it as it is now. An item an
 * undo removed may come back with a new id (a link added again); the steps that named the old id
 * name the new one, so later steps reach the item under its new id.
 *
 * The history belongs to one project in one organisation. Changing either starts a new history, so
 * Ctrl+Z never changes a project that is not on screen. A step knows the page it was made on, so that Ctrl+Z never changes
 * a page that is out of sight either (History.tsx).
 *
 * A change that is drawn before the server has answered (`drawn`) keeps its step at once and learns its versions when it lands.
 */

/** A task or a link at one version. */
export interface Ref {
  id: string;
  version: number;
}

/** Tasks the plan got, each at the version it has. */
export type Rows = { taskId: string; version: number }[];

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
  /**
   * Makes the change again once it has been reverted, given the item as the revert left it.
   * Resolves with the item as the change leaves it (an added task comes back with a new id), or
   * null. Throws when the server refuses. A change that cannot be made again has none.
   */
  reapply?: (before: Ref | null) => Promise<Ref | null>;
  /** The change, and putting it back, are on screen in the press itself: neither waits for the ones before it. */
  drawn?: true;
  /** The page it was made on. */
  page?: string;
  /** What it did, in the words said of it. */
  words?: string;
  /** The rows it brought into the plan, as they are now, where taking them out again undoes it: that can be done after the page is loaded again too (lasting.ts). */
  rows?: () => Rows;
}

export type KeptStep = UndoStep & {
  id: number;
  /** Its place: of those that wait to be undone, or to be made again, the newest is the last. */
  at: number;
  /** It was pressed before and no answer came, so the server may have done it then. */
  unsure?: boolean;
};

export type Side = 'undo' | 'redo';

const LIMIT = 30;

const same = (a: Ref | null, b: Ref | null) => !!a && !!b && a.id === b.id && a.version === b.version;

export class UndoHistory {
  private steps: KeptStep[] = [];
  private redos: KeptStep[] = [];
  private scope: string | null = null;
  private next = 1;
  private places = 0;
  /** The place of the newest change: whatever was undone before it can't be made again. */
  private newest = 0;
  private readonly dropped = new Set<number>();
  private readonly heard = new Set<() => void>();

  /** Hears of every change to what can be undone or redone, for the buttons that do. */
  subscribe = (hear: () => void): (() => void) => {
    this.heard.add(hear);
    return () => this.heard.delete(hear);
  };

  private changed(): void {
    for (const hear of this.heard) hear();
  }

  canUndo = (): boolean => this.steps.length > 0;
  canRedo = (): boolean => this.redos.length > 0;

  /** Starts a new history when the project or organisation is not the one the history is for. */
  enter(scope: string): void {
    if (scope === this.scope) return;
    this.scope = scope;
    this.steps = [];
    this.redos = [];
  }

  /**
   * Keeps a step for a change made in `scope` and returns its id. A change that finished after the
   * person moved to another project is not kept: its project is no longer on screen. A new change
   * ends what could be redone, as in every editor.
   */
  push(scope: string, step: UndoStep): number | null {
    if (scope !== this.scope) return null;
    const id = this.next++;
    this.newest = ++this.places;
    this.steps = [...this.steps.slice(-(LIMIT - 1)), { ...step, id, at: this.newest }];
    this.redos = [];
    this.changed();
    return id;
  }

  /** The newest step, or the step with this id, left where it is. */
  look(scope: string, id?: number): KeptStep | undefined {
    if (scope !== this.scope) return undefined;
    return id === undefined ? this.steps.at(-1) : this.steps.find((s) => s.id === id);
  }

  /** The step that would be made again next, left where it is. */
  lookRedo(scope: string): KeptStep | undefined {
    return scope === this.scope ? this.redos.at(-1) : undefined;
  }

  /** What a step did, once it has been said. */
  name(id: number, words: string): void {
    this.fix((s) => (s.id === id ? { ...s, words } : s));
    this.changed();
  }

  /** A drawn change has landed: its step now knows the item before it and after it, wherever the step waits. */
  landed(id: number, before: Ref, after: Ref): void {
    this.fix((s) => (s.id === id ? { ...s, before, after } : s));
  }

  /** A drawn undo (`before`) or redo (`after`) has landed: the steps that expected the item as it was then expect it as `now`. */
  landedAgain(id: number, side: 'before' | 'after', now: Ref): void {
    this.settle([...this.steps, ...this.redos].find((s) => s.id === id)?.[side] ?? null, now);
    this.fix((s) => (s.id === id ? { ...s, [side]: now } : s));
  }

  /** A step whose change was refused, or whose undo was: there is nothing to undo or make again. */
  drop(id: number): void {
    this.dropped.add(id);
    this.takeOut(id);
    this.changed();
  }

  /**
   * A step that was pressed and came to nothing, so that it can be pressed again: it waits where it was before the press, among
   * those to undo or those to make again. False where it can't: its change was refused, a new one ended what could be made again, or
   * another project is open.
   */
  waits(scope: string, step: KeptStep, side: Side, unsure: boolean): boolean {
    if (scope !== this.scope || this.dropped.has(step.id) || (side === 'redo' && step.at < this.newest)) return false;
    // One that is drawn has changed sides in its press, and may have learned its versions there.
    const now = [...this.steps, ...this.redos].find((s) => s.id === step.id) ?? step;
    const again = { ...now, at: step.at, unsure: unsure || !!step.unsure };
    this.takeOut(step.id);
    const put = (into: KeptStep[]) => [...into.filter((s) => s.at < again.at), again, ...into.filter((s) => s.at > again.at)];
    if (side === 'undo') this.steps = put(this.steps);
    else this.redos = put(this.redos);
    this.changed();
    return true;
  }

  private takeOut(id: number): void {
    this.steps = this.steps.filter((s) => s.id !== id);
    this.redos = this.redos.filter((s) => s.id !== id);
  }

  /** Takes out the newest step, or the step with this id (the one a toast names), if it is still here. */
  take(scope: string, id?: number): KeptStep | undefined {
    if (scope !== this.scope) return undefined;
    const at = id === undefined ? this.steps.length - 1 : this.steps.findIndex((s) => s.id === id);
    if (at < 0) return undefined;
    const [step] = this.steps.splice(at, 1);
    this.changed();
    return step;
  }

  /** Takes out the step undone most recently, to make it again. */
  takeRedo(scope: string): KeptStep | undefined {
    if (scope !== this.scope) return undefined;
    const step = this.redos.pop();
    this.changed();
    return step;
  }

  /**
   * After a step was reverted: the item is back as it was before that change, now as `now`. The
   * steps that expected it as it was before expect `now` instead, and the step waits to be redone.
   */
  reverted(scope: string, step: KeptStep, now: Ref | null): void {
    if (scope !== this.scope) return;
    this.settle(step.before, now);
    if (step.reapply) this.redos = [...this.redos.slice(-(LIMIT - 1)), { ...step, before: now ?? step.before, at: ++this.places, unsure: false }];
    this.changed();
  }

  /**
   * After a step was made again: the item is as that change left it, now as `again`. The steps that
   * expected it as the change left it expect `again` instead, and the step can be undone once more.
   */
  reapplied(scope: string, step: KeptStep, again: Ref | null): void {
    if (scope !== this.scope) return;
    this.settle(step.after, again);
    this.steps = [...this.steps.slice(-(LIMIT - 1)), { ...step, after: again, at: ++this.places, unsure: false }];
    this.changed();
  }

  /** `from` and `to` are the same item in the same state: every step that names one names the other. */
  private settle(from: Ref | null, to: Ref | null): void {
    if (!from || !to || same(from, to)) return;
    const rename = (r: Ref | null) => (same(r, from) ? to : r);
    this.fix((s) => ({ ...s, before: rename(s.before), after: rename(s.after) }));
  }

  private fix(to: (step: KeptStep) => KeptStep): void {
    this.steps = this.steps.map(to);
    this.redos = this.redos.map(to);
  }
}
