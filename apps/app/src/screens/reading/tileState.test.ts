import { describe, expect, it } from 'vitest';
import { ar, en } from '@almodeer/i18n';
import { tileState, type TileDocument, type TileReading } from './tileState';

const contract: TileDocument = { kind: 'contract', status: 'parsed', access: 'content', facts: { total: 0, confirmed: 0 } };
const reading = (run: TileReading['run']): TileReading => ({ canManage: true, run });

describe('the state on a document’s thumbnail', () => {
  it('puts where Deputy’s reading stands on the contract, for the managers', () => {
    expect(tileState('en', en, contract, reading(null), true)).toEqual({ word: 'Not read yet', tone: 'grey' });
    expect(tileState('en', en, contract, reading({ status: 'running' }), true)).toEqual({ word: 'Reading the documents', tone: 'grey' });
    expect(tileState('en', en, contract, reading({ status: 'failed' }), true)).toEqual({ word: 'The reading stopped', tone: 'red' });
    expect(tileState('ar', ar, contract, reading(null), true)!.word).toBe(ar.documents.notRead);
  });

  it('counts each file’s own facts once the reading is done, never the whole reading’s', () => {
    // The reading found 33 facts: 27 in the contract and 6 in Annex B.
    const read = reading({ status: 'succeeded' });
    const ownContract = { ...contract, facts: { total: 27, confirmed: 0 } };
    const annex: TileDocument = { ...contract, kind: 'annex', facts: { total: 6, confirmed: 0 } };
    expect(tileState('en', en, ownContract, read, true)).toEqual({ word: '27 facts to review', tone: 'ink' });
    expect(tileState('en', en, annex, read, false)).toEqual({ word: '6 facts to review', tone: 'ink' });
    // Partly reviewed: what is left of this file, not of the reading.
    expect(tileState('en', en, { ...contract, facts: { total: 27, confirmed: 3 } }, read, true)).toEqual({ word: '24 facts to review', tone: 'ink' });
    // All reviewed: the same words as the file's row in the list.
    expect(tileState('en', en, { ...contract, facts: { total: 27, confirmed: 27 } }, read, true)).toEqual({ word: '27 of 27 facts confirmed', tone: 'green' });
    expect(tileState('en', en, { ...annex, facts: { total: 5, confirmed: 5 } }, read, false)).toEqual({ word: '5 of 5 facts confirmed', tone: 'green' });
  });

  it('gives every other file what is known of it, and the contract the same for those who do not manage the reading', () => {
    const facts = { ...contract, facts: { total: 12, confirmed: 3 } };
    expect(tileState('en', en, facts, { canManage: false, run: null }, true)).toEqual({ word: '3 of 12 facts confirmed', tone: 'grey' });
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
