/**
 * The order in which a closure pack hands over its files (docs/closure-and-portfolio.md section 4.3): what the party can use, what
 * both sides agreed and signed, what was billed, and the reports and letters that went between them. The page, the pack's own file
 * and the index of its package all keep it, so a file has one number in each.
 */
import type { PackItem } from './closurePack';

export const PACK_GROUPS = ['use', 'signed', 'billed', 'sent'] as const;
export type PackGroup = (typeof PACK_GROUPS)[number];

const LETTERS: readonly string[] = ['minutes', 'message', 'answer', 'other', 'correspondence'];

export function packGroupOf({ type, kind, lifecycle }: Pick<PackItem, 'type' | 'kind' | 'lifecycle'>): PackGroup {
  switch (type) {
    case 'outgoing':
      return kind === 'payment_request' ? 'billed' : kind === 'change_request' || lifecycle === 'signed' ? 'signed' : 'sent';
    case 'plan':
      return 'signed';
    case 'source':
      return LETTERS.includes(kind) ? 'sent' : 'signed';
    case 'file':
    case 'task_file':
      return kind === 'signed_copy' || kind === 'approval' ? 'signed' : kind === 'correspondence' ? 'sent' : 'use';
  }
}

/** A pack's files by what they are for, each group that has any, and within it in the pack's own order. */
export function packGroups<T extends Pick<PackItem, 'type' | 'kind' | 'lifecycle'>>(items: readonly T[]): { group: PackGroup; items: T[] }[] {
  return PACK_GROUPS.map((group) => ({ group, items: items.filter((i) => packGroupOf(i) === group) })).filter((g) => g.items.length > 0);
}
