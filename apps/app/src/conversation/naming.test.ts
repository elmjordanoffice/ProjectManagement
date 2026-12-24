import { describe, expect, it } from 'vitest';
import { RECORD_MARK } from '@almodeer/domain';
import { recordQuery, toField, toSend, type Named } from './naming';

const task = (title: string, id = title): Named => ({ title, ref: { type: 'plan_task', id } });

describe('naming a record while writing', () => {
  it('looks for one only after a "#" that starts a word', () => {
    expect(recordQuery('This holds #set up', 18)).toEqual({ start: 11, query: 'set up' });
    expect(recordQuery('Room 4#2', 8)).toBeNull();
    expect(recordQuery('This #', 6)).toBeNull();
    expect(recordQuery('#one two three four five six seven', 34)).toBeNull();
    expect(recordQuery('#setup\nand then', 15)).toBeNull();
  });

  it('sends a mark for each record and never its title', () => {
    const sent = toSend('  Held by #Set up test environments, and #Hosting approval. ', [task('Hosting approval'), task('Set up test environments')]);
    expect(sent.words).toBe(`Held by ${RECORD_MARK}, and ${RECORD_MARK}.`);
    expect(sent.records).toEqual([{ type: 'plan_task', id: 'Set up test environments' }, { type: 'plan_task', id: 'Hosting approval' }]);
  });

  it('takes the longest title, and one that was changed since is words', () => {
    const named = [task('Design'), task('Design review')];
    expect(toSend('#Design review', named)).toEqual({ words: RECORD_MARK, records: [{ type: 'plan_task', id: 'Design review' }] });
    expect(toSend('#Designs', named)).toEqual({ words: '#Designs', records: [] });
  });

  it('gives each of two records called the same its own place', () => {
    expect(toSend('#Review and #Review', [task('Review', 'a'), task('Review', 'b')]).records).toEqual([
      { type: 'plan_task', id: 'a' },
      { type: 'plan_task', id: 'b' },
    ]);
  });

  it('takes out a mark that was pasted, which would stand for no record', () => {
    expect(toSend(`Here ${RECORD_MARK}it is`, [])).toEqual({ words: 'Here it is', records: [] });
  });

  it('puts a message back in the field as it was written, one that can no longer be opened by its place', () => {
    const { text, named } = toField(`See ${RECORD_MARK} and ${RECORD_MARK}.`, [task('Hosting approval'), { title: 'A record you can’t open.', ref: { keep: 1 } }]);
    expect(text).toBe('See #Hosting approval and #A record you can’t open..');
    expect(toSend(text, named)).toEqual({ words: `See ${RECORD_MARK} and ${RECORD_MARK}.`, records: [{ type: 'plan_task', id: 'Hosting approval' }, { keep: 1 }] });
  });
});
