/**
 * The person's own changes that the answers on screen don't show yet, drawn over those answers. An answer itself is never
 * touched: so one that was already on its way, a live update or a reload can't make anything flash back, what this device
 * keeps never holds something unsaved, and a refusal is one line taken off the list.
 *
 * Changes to one record go one at a time, each past the ones before it (`OwnChanges`). Of the presses that haven't left yet
 * only the newest goes, so ten quick ones are at most two requests. Everything is read again once, after the last has landed.
 */
import { OwnChanges } from '../../plan/versions';
import { goesAgain } from '../felt';
import type { AnyKind, Drawn, DrawnPath, Kind, Made, Outcome, Pending, Seen } from './types';

/** What the list needs of the app round it. */
export interface Around {
  client: Parameters<AnyKind['send']>[0];
  /** The answer on this device that holds what the input names, as the server gave it. */
  answer: (kind: AnyKind, input: object) => Drawn[DrawnPath] | null;
  /** Asks for that answer again, and gives the record in it. */
  fresh: (kind: AnyKind, input: object) => Promise<Seen | null>;
  /** Whether the server refused because the record has changed since. */
  changed: (error: unknown) => boolean;
  /** Told when somebody else's change to the same thing stands in the way of one. */
  lost: () => void;
  /** Asks again for all that these kinds change. */
  reread: (kinds: ReadonlySet<AnyKind>) => Promise<unknown>;
  /** Told of each change in its press; what it gives back is called once that change has landed or was refused. */
  goes: () => () => void;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const under = (p: Pending) => p.standing !== 'saved';

export class Changes {
  private list: readonly Pending[] = [];
  private drawn: readonly Pending[] = [];
  private next = 1;
  private readonly heard = new Set<() => void>();
  private readonly owing = new Set<AnyKind>();
  /** When what a kind changes was last asked for again. */
  private readonly readAt = new Map<AnyKind['reread'], number>();

  constructor(
    private readonly around: Around,
    readonly own = new OwnChanges(),
  ) {}

  subscribe = (hear: () => void): (() => void) => {
    this.heard.add(hear);
    return () => this.heard.delete(hear);
  };

  /** Whether one of them has no answer yet. */
  waits = (): boolean => this.list.some(under);
  /** Every change, for how it stands. */
  all = (): readonly Pending[] => this.list;
  /** The same, given anew only when what is drawn changes. */
  over = (): readonly Pending[] => this.drawn;

  private put(next: readonly Pending[]): void {
    this.list = next;
    if (next.length !== this.drawn.length || next.some((p, at) => p.id !== this.drawn[at]!.id || p.reached !== this.drawn[at]!.reached)) this.drawn = next;
    for (const hear of this.heard) hear();
  }
  private set(id: number, to: Partial<Pending>): void {
    this.put(this.list.map((p) => (p.id === id ? { ...p, ...to } : p)));
  }

  /** The answer with the person's own changes in it, but for those it already shows. */
  draw = <P extends DrawnPath>(path: P, answer: Drawn[P]): Drawn[P] =>
    this.list.reduce((now, p) => (p.kind.home !== path || this.shows(p, answer) ? now : (p.kind.draw(now, p.input) as Drawn[P])), answer);

  private shows(p: Pending, answer: Drawn[DrawnPath]): boolean {
    const version = p.reached === null ? null : p.kind.see(answer, p.input)?.version;
    return p.reached !== null && version !== null && version !== undefined && version >= p.reached;
  }

  /** Draws a change in the press itself and sends it in its turn. `was` is what it finds there, where that isn't what is on screen. */
  make<I extends object, O, P extends DrawnPath>(kind: Kind<I, O, P>, input: I, saw: number, was?: unknown): Made<O> {
    const answer = this.around.answer(kind, input) as Drawn[P] | null;
    const before = answer && this.draw(kind.home, answer);
    const after = before && kind.draw(before, input);
    const back = before && kind.back(before, input);
    // Begun on an older answer than the one on screen, it isn't sure what it replaces: refused, it is never sent again over a change it hasn't seen.
    const seen = before && kind.see(before, input);
    const older = !!seen && this.own.rebase(kind.record(input), saw) < seen.version;
    const one: Pending = {
      id: this.next++,
      kind,
      record: kind.record(input),
      input,
      saw,
      was: was === undefined && !older ? seen?.set : was,
      at: Date.now(),
      standing: 'queued',
      reached: null,
    };
    // One that hasn't left yet goes only if this one sets everything it would have set.
    const instead = (p: Pending) => p.standing === 'queued' && p.kind === kind && p.record === one.record && Object.keys(p.input).every((key) => key in input);
    this.put([...this.list.filter((p) => !instead(p)), one]);
    const landed = this.around.goes();
    const done = this.own.inTurn(one.record, () => this.send<O>(one));
    void done.then(landed, landed);
    const made = after && kind.see(after, input)?.set;
    return { done, back: back ? () => this.make(kind, back, saw, made) : null };
  }

  private async send<O>(one: Pending, again = false): Promise<Outcome<O>> {
    if (!this.list.some((p) => p.id === one.id)) return { standing: 'replaced' };
    const { kind } = one;
    this.set(one.id, { standing: 'sending' });
    try {
      const from = this.own.rebase(one.record, one.saw);
      const out = (await kind.send(this.around.client, one.input, from, again ? undefined : goesAgain)) as O;
      const reached = kind.reached(out);
      this.own.record(one.record, reached);
      this.set(one.id, { standing: 'saved', reached });
      this.settle(kind);
      return { standing: 'saved', from, reached, out };
    } catch (error) {
      if (!again && this.around.changed(error)) {
        // Somebody changed the record. While what this press sets still reads as it did, only something beside it changed: it goes once more.
        const now = await this.around.fresh(kind, one.input);
        if (now && same(now.set, one.was)) return this.send({ ...one, saw: now.version }, true);
        this.around.lost();
      }
      this.put(this.list.filter((p) => p.id !== one.id));
      this.settle(kind);
      return { standing: 'refused', error };
    }
  }

  /** Asks again once, after the last of them, and only then lets go of what has landed. What an answer doesn't show yet stays drawn. */
  private settle(kind: AnyKind): void {
    this.owing.add(kind);
    if (this.waits()) return;
    const landed = new Set(this.list.map((p) => p.id));
    const kinds = new Set(this.owing);
    this.owing.clear();
    for (const { reread } of kinds) this.readAt.set(reread, Date.now());
    const shown = (p: Pending) => {
      const answer = this.around.answer(p.kind, p.input);
      return !answer || this.shows(p, answer);
    };
    const over = () => this.put(this.list.filter((p) => !landed.has(p.id) || !shown(p)));
    this.around.reread(kinds).then(over, over);
  }

  /** Once nothing is on its way, or `most` has passed. */
  quiet(most: number): Promise<void> {
    if (!this.waits()) return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(wait);
        stop();
        resolve();
      };
      const wait = setTimeout(done, most);
      const stop = this.subscribe(() => {
        if (!this.waits()) done();
      });
    });
  }

  /** Whether all that this asks for has been asked for again since. */
  readSince = (at: number, reread: AnyKind['reread']): boolean => (this.readAt.get(reread) ?? -Infinity) >= at;
}
