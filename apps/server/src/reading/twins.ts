/**
 * Whether what Deputy read is what somebody already added by hand, so that it never stands twice. It is the same where its kind and its
 * name are the same, whatever the spelling of a letter. No database here, so it is tested alone.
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
