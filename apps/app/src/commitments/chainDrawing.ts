/**
 * A chain of commitments as the avatar chain draws it (docs/redesign.md section 3, Commitments;
 * docs/design-system.md section 14.4, chains): each commitment at risk that holds the path up, the
 * steps from it to where the paths meet, then the shared path, joined in the order they wait on one
 * another. A commitment past its due date is late, but the reader's own that earlier work holds up is
 * told to them as waiting, as on every list; a link from late work into work that it makes late, or that
 * the plan now lands late, is the one drawn red.
 */
import type { MergedChain, RiskReason } from '@almodeer/domain';
import { pluralise, type Locale, type Messages } from '@almodeer/i18n';
import { joinList, taskName, taskNames } from '../plan/format';

export interface ChainSource {
  taskId: string;
  kept: boolean;
  overdue: boolean;
  heldUp: boolean;
  reasons: readonly RiskReason[];
  owners: readonly { personId: string }[];
}

export interface ChainDrawing {
  /** Every commitment on the chain, the ones holding it up first. */
  ids: string[];
  /** `to` waits on `from`. */
  links: { from: string; to: string; late: boolean }[];
  /** What a commitment's box says of it: late, past its due date and not done; or waiting, the reader's own held up by earlier work. */
  told: Map<string, 'late' | 'waiting'>;
}

/** Late, or landing after its due date in the plan: what late work before it does to it. */
function madeLate(c: ChainSource): boolean {
  return !c.kept && (c.overdue || c.reasons.includes('lands_late'));
}

/** The word on one commitment's box, by the rule every list of trouble reads (`troubleFlag`). */
function toldAs(c: ChainSource, me: string | null): 'late' | 'waiting' | null {
  if (c.kept) return null;
  if (c.heldUp && me !== null && c.owners.some((o) => o.personId === me)) return 'waiting';
  return c.overdue ? 'late' : null;
}

export function chainDrawing(chain: MergedChain, index: ReadonlyMap<string, ChainSource>, me: string | null = null): ChainDrawing {
  const ids: string[] = [];
  const links: ChainDrawing['links'] = [];
  const seen = new Set<string>();
  const add = (id: string) => {
    if (!index.has(id) || ids.includes(id)) return;
    ids.push(id);
  };
  const join = (from: string, to: string) => {
    const a = index.get(from);
    const b = index.get(to);
    if (!a || !b || seen.has(`${from}>${to}`)) return;
    seen.add(`${from}>${to}`);
    links.push({ from, to, late: !a.kept && a.overdue && madeLate(b) });
  };
  for (const root of chain.roots) {
    const path = [root.taskId, ...root.via].filter((id) => index.has(id));
    path.forEach(add);
    path.slice(1).forEach((id, i) => join(path[i]!, id));
    const first = chain.steps.find((id) => index.has(id));
    const last = path[path.length - 1];
    if (first && last) join(last, first);
  }
  const steps = chain.steps.filter((id) => index.has(id));
  steps.forEach(add);
  steps.slice(1).forEach((id, i) => join(steps[i]!, id));
  const told = new Map(ids.flatMap((id) => {
    const word = toldAs(index.get(id)!, me);
    return word ? [[id, word] as const] : [];
  }));
  return { ids, links, told };
}

/**
 * The chain's sentence: "Write the solution design document holds up 19 commitments." The names are
 * task names, quoted and isolated on an Arabic page (docs/design-system.md section 11). Two or more
 * are quoted in English too, so a name with its own "and" ("UX design and clickable prototype") is
 * never read as two: "“Write the solution design document” and “UX design” hold up 19 commitments."
 */
export function chainSentence(locale: Locale, m: Messages, chain: MergedChain, nameOf: (id: string) => string): string {
  const roots = chain.roots.map((r) => nameOf(r.taskId));
  return roots.length === 1
    ? pluralise(locale, m.commitments.chainHoldsUp, chain.downstream, { name: taskName(locale, roots[0]!) })
    : pluralise(locale, m.commitments.chainsHoldUp, chain.downstream, { names: locale === 'ar' ? taskNames(locale, roots) : joinList(locale, roots.map((r) => `“${r}”`)) });
}
