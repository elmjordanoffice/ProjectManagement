/**
 * Whether what Deputy read is what somebody already added by hand, so that it never stands twice. It is the same where its kind and its
 * name are the same, whatever the spelling of a letter. And which fact of the reading before a new one stands in the place of, where the
 * contract now puts it otherwise. No database here, so it is tested alone.
 */
import { foldPlain } from '@almodeer/documents';
import { itemTitle, type AnyItem, type ContractItemKind } from '@almodeer/domain';

const plain = (words: string): string =>
  foldPlain(words)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** The field that names each kind, which is compared apart from the rest. */
const NAMED_BY: Record<ContractItemKind, string> = {
  scope: 'statement', deliverable: 'title', acceptance_criterion: 'criterion', milestone: 'title', payment_term: 'trigger', penalty: 'trigger', obligation: 'description', party: 'name', agreement: 'subject',
};

/** What makes two facts of one name different ones: two instalments on delivery, each with its own share, or one duty on each side. */
const TOLD_APART: Partial<Record<ContractItemKind, readonly string[]>> = {
  scope: ['boundary'],
  acceptance_criterion: ['deliverable'],
  payment_term: ['amount', 'percentage'],
  penalty: ['kind', 'ratePercent'],
  obligation: ['owedBy'],
};

/** What nobody types of a fact: Deputy's own judgement of its words. */
const JUDGED = new Set(['measurable']);

const same = (a: unknown, b: unknown) => (typeof a === 'string' && typeof b === 'string' ? plain(a) === plain(b) : a === b);

/**
 * `other`: they are two facts. `same`: what was read says nothing that isn't there already. `more`: it is the same thing, with something
 * that was typed differently or not at all, which a person has to look at.
 */
export function compare(read: AnyItem, typed: AnyItem): 'other' | 'same' | 'more' {
  if (read.kind !== typed.kind) return 'other';
  const [a, b] = [read.fields as Record<string, unknown>, typed.fields as Record<string, unknown>];
  // A contract is one agreement, whether or not it names what it is for.
  if (read.kind !== 'agreement') {
    const name = plain(itemTitle(read));
    if (!name || name !== plain(itemTitle(typed))) return 'other';
  }
  const said = (value: unknown) => value !== null && value !== undefined && value !== '';
  if (TOLD_APART[read.kind]?.some((key) => said(a[key]) && said(b[key]) && !same(a[key], b[key]))) return 'other';
  const skip = read.kind === 'agreement' ? null : NAMED_BY[read.kind];
  return Object.entries(a).every(([key, value]) => key === skip || JUDGED.has(key) || !said(value) || same(value, b[key])) ? 'same' : 'more';
}

/** The fact that this one says again, of those given: one that needs nothing more before one that does. */
export function twinOf<T extends { item: AnyItem }>(read: AnyItem, typed: readonly T[]): { twin: T; adds: boolean } | null {
  const found = typed.map((twin) => ({ twin, how: compare(read, twin.item) }));
  const it = found.find(({ how }) => how === 'same') ?? found.find(({ how }) => how === 'more');
  return it ? { twin: it.twin, adds: it.how === 'more' } : null;
}

/** A fact as one reading found it. */
export interface ReadFact {
  id: string;
  item: AnyItem;
  /** The key of what was read (`itemKey`). */
  read: string;
  /** The key that what rests on it finds it by: that of what was read first, where the contract has put it otherwise since. */
  key: string;
  clauses: readonly string[];
}

/**
 * The facts of a new reading that go by another key than that of what was read: the one of the fact they stand in the place of. What
 * reads the same is the same fact. Of the rest, a fact of the same kind takes the place of the one with its name, and then of the one read
 * in the same clause; only where there is one on each side, since between two nobody could say which became which. A contract is one
 * agreement, whatever it is named for.
 */
export function inPlaceOf(now: readonly ReadFact[], before: readonly ReadFact[]): Map<string, string> {
  const found = new Map<string, string>();
  let [news, olds] = [[...now], [...before]];
  const pair = (alike: (a: ReadFact, b: ReadFact) => boolean) => {
    const taken = news.flatMap((a) => {
      const like = olds.filter((b) => alike(a, b));
      return like.length === 1 && news.filter((one) => alike(one, like[0]!)).length === 1 ? [{ a, b: like[0]! }] : [];
    });
    for (const { a, b } of taken) if (b.key !== a.read) found.set(a.id, b.key);
    news = news.filter((a) => !taken.some((one) => one.a === a));
    olds = olds.filter((b) => !taken.some((one) => one.b === b));
  };
  const named = ({ item }: ReadFact) => (item.kind === 'agreement' ? '' : plain(itemTitle(item)));
  pair((a, b) => a.read === b.read);
  pair((a, b) => a.read === b.key);
  pair((a, b) => a.item.kind === b.item.kind && named(a) === named(b));
  pair((a, b) => a.item.kind === b.item.kind && a.clauses.some((clause) => b.clauses.includes(clause)));
  return found;
}
