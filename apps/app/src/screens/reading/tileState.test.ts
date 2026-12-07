import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import { tileState, type TileDocument, type TileReading } from './tileState';

const contract: TileDocument = { kind: 'contract', status: 'parsed', access: 'content', facts: { total: 0, confirmed: 0 } };
const reading = (run: TileReading['run'], counts: TileReading['counts'] = null): TileReading => ({ canManage: true, run, counts });

describe('the state on a document’s thumbnail', () => {
  it('puts where Deputy’s reading stands on the contract, for the managers', () => {
    expect(tileState('en', en, contract, reading(null), true)).toEqual({ word: 'Not read yet', tone: 'grey' });
    expect(tileState('en', en, contract, reading({ status: 'running' }), true)).toEqual({ word: 'Reading the documents', tone: 'grey' });
    expect(tileState('en', en, contract, reading({ status: 'failed' }), true)).toEqual({ word: 'The reading stopped', tone: 'red' });
    const read = reading({ status: 'succeeded' }, { proposed: 12, confirmed: 3, corrected: 1, rejected: 0 });
    expect(tileState('en', en, contract, read, true)).toEqual({ word: '12 facts to review', tone: 'ink' });
    const reviewed = reading({ status: 'succeeded' }, { proposed: 0, confirmed: 14, corrected: 1, rejected: 1 });
    expect(tileState('en', en, contract, reviewed, true)).toEqual({ word: '16 facts reviewed', tone: 'green' });
    expect(tileState('ar', ar, contract, reading(null), true)!.word).toBe(ar.documents.notRead);
  });

  it('gives every other file what is known of it, and the contract the same for those who do not manage the reading', () => {
    const facts = { ...contract, facts: { total: 12, confirmed: 3 } };
    expect(tileState('en', en, facts, { canManage: false, run: null, counts: null }, true)).toEqual({ word: '3 of 12 facts confirmed', tone: 'grey' });
    expect(tileState('en', en, { ...facts, kind: 'annex', facts: { total: 2, confirmed: 2 } }, reading(null), false)).toEqual({ word: '2 of 2 facts confirmed', tone: 'green' });
    expect(tileState('en', en, { ...contract, kind: 'annex' }, reading(null), false)).toBeNull();
  });

  it('says first that a file is being processed, could not be read, or is not shared with the reader', () => {
    expect(tileState('en', en, { ...contract, status: 'parsing' }, reading(null), true)).toEqual({ word: 'Processing the file', tone: 'grey' });
    expect(tileState('en', en, { ...contract, status: 'refused' }, reading(null), true)).toEqual({ word: 'Couldn’t be read', tone: 'red' });
    expect(tileState('en', en, { ...contract, status: 'failed' }, reading(null), true)).toEqual({ word: 'Processing failed', tone: 'red' });
    expect(tileState('en', en, { ...contract, access: 'metadata' }, null, true)).toEqual({ word: 'Text not shared with you', tone: 'grey' });
  });
});
