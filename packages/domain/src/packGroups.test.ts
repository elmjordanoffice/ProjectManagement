import { describe, expect, it } from 'vitest';
import type { PackItem } from './closurePack';
import { packGroups } from './packGroups';

const of = (type: PackItem['type'], kind: string, lifecycle = 'approved') => ({ type, kind, lifecycle });

describe('a closure pack’s files by what they are for', () => {
  it('put what the party can use first, and what it was billed after what both signed', () => {
    const items = [of('outgoing', 'payment_request', 'sent'), of('outgoing', 'change_request', 'signed'), of('file', 'signed_copy', 'signed'), of('file', 'deliverable'), of('outgoing', 'report', 'sent'), of('task_file', 'photo', 'received'), of('plan', 'schedule')];
    expect(packGroups(items).map((g) => [g.group, g.items.map((i) => i.kind)])).toEqual([
      ['use', ['deliverable', 'photo']],
      ['signed', ['change_request', 'signed_copy', 'schedule']],
      ['billed', ['payment_request']],
      ['sent', ['report']],
    ]);
  });

  it('keep every file once, whatever its kind', () => {
    const items = [of('source', 'contract', 'signed'), of('source', 'annex'), of('source', 'message', 'received'), of('file', 'other', 'received'), of('file', 'correspondence', 'received'), of('file', 'a kind of later')];
    expect(packGroups(items).flatMap((g) => g.items)).toHaveLength(items.length);
    expect(packGroups(items).map((g) => [g.group, g.items.map((i) => i.kind)])).toEqual([
      ['use', ['other', 'a kind of later']],
      ['signed', ['contract', 'annex']],
      ['sent', ['message', 'correspondence']],
    ]);
  });

  it('are no group where there is nothing', () => {
    expect(packGroups([])).toEqual([]);
  });
});
