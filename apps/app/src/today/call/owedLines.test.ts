import { describe, expect, it } from 'vitest';
import type { CallOwed } from '@almodeer/domain';
import { dayOf, owedNote, owedOnPaper, shortOf } from './owedLines';

const today = '2027-03-10';
const owed = (id: string, on: string, over: Partial<CallOwed> = {}): CallOwed => ({ id, kind: 'task', name: id, label: null, on, other: null, from: { kind: 'contract', source: 'Annex B, M2' }, ...over });
const bare = (s: string | null) => s?.replace(/[\u2066-\u2069]/g, '').replaceAll('\u00a0', ' ') ?? null;

describe('what each side owes, on the brief for a call', () => {
  it('stands whole up to five', () => {
    const five = ['a', 'b', 'c', 'd', 'e'].map((id, i) => owed(id, `2027-04-0${i + 1}`));
    expect(shortOf(five)).toEqual(five);
  });

  it('keeps the contract’s next three dates and its last of a longer list, in the order of their days', () => {
    const plan = { from: { kind: 'schedule' } } as const;
    const list = [owed('a', '2027-03-07'), owed('b', '2027-04-30'), owed('x', '2027-05-01', plan), owed('c', '2027-06-15'), owed('d', '2027-07-01'), owed('y', '2027-08-03', plan), owed('e', '2027-08-31')];
    expect(shortOf(list).map((o) => o.id)).toEqual(['a', 'b', 'c', 'e']);
  });

  it('fills what the contract leaves with the soonest of the rest', () => {
    const plan = { from: { kind: 'schedule' } } as const;
    const list = [owed('x', '2027-03-20', plan), owed('y', '2027-04-01', plan), owed('z', '2027-05-01', plan), owed('w', '2027-05-02', plan), owed('v', '2027-05-03', plan), owed('a', '2027-08-31')];
    expect(shortOf(list).map((o) => o.id)).toEqual(['x', 'y', 'z', 'a']);
  });

  it('says where a day comes from, and never how late it is', () => {
    const late = owedNote('en', today, owed('a', '2027-02-01'));
    expect([late.words, late.source]).toEqual(['In the contract', 'Annex B, M2']);
    expect(owedNote('en', today, owed('a', '2027-02-01', { from: { kind: 'schedule' } })).words).toBe('In the Schedule');
    expect(owedNote('en', today, owed('a', '2027-06-15', { other: { on: '2027-06-22', source: 'Annex B, B.2' } })).words).toBe('The contract holds both dates');
    expect(dayOf(owed('a', '2027-06-15', { other: { on: '2027-06-22', source: 'Annex B, B.2' } }))).toEqual({ on: '2027-06-15', or: '2027-06-22' });
  });

  it('gives the contract’s own day where that is a day off, and on paper the working day before it beside it', () => {
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    const o = owed('Production environment ready', '2027-05-13', { off, from: { kind: 'contract', source: 'Annex B, B.5' } });
    expect(dayOf(o)).toEqual({ on: '2027-05-13', or: null, off });
    const { day, note } = owedOnPaper('en', today, { o, ...dayOf(o), ...owedNote('en', today, o) });
    expect([bare(day), bare(note)]).toEqual(['15 May', 'A Saturday, so by 13 May. In the contract (Annex B, B.5)']);
    // Once it was delivered it stands on that day alone.
    expect(dayOf({ ...o, delivered: { on: '2027-03-09', daysAfter: 0, to: 'client' } })).toEqual({ on: '2027-03-09', or: null });
  });

  it('counts the days to something they owe, and gives only the day once it has passed', () => {
    const entry = (on: string) => owed('d1', on, { kind: 'entry', label: 'D1', from: { kind: 'register' } });
    const soon = owedNote('en', today, entry('2027-03-15'));
    expect([bare(soon.words), bare(soon.source)]).toEqual(['Needed in 5 days', 'Dependency D1']);
    expect(bare(owedNote('en', today, entry('2027-03-05')).words)).toBe('Needed by 5 March');
    expect(bare(owedNote('ar', today, entry('2027-03-05')).words)).toBe('مطلوب بحلول 5 مارس');
  });

  it('says a day that isn’t the contract’s as first agreed, and nothing under what has no day', () => {
    expect([owedNote('en', today, owed('a', '2027-07-18', { from: { kind: 'agreed' } })).words, owedNote('ar', today, owed('a', '2027-07-18', { from: { kind: 'agreed' } })).words]).toEqual(['As first agreed', 'وفق الاتفاق الأول']);
    const undated = owed('a', '', { on: null, from: { kind: 'undated' } });
    const { words, source } = owedNote('en', today, undated);
    expect([dayOf(undated), words, source]).toEqual([{ on: null, or: null }, '', null]);
    expect(owedOnPaper('en', today, { o: undated, on: null, or: null, words, source })).toEqual({ day: 'No date', name: 'a', note: '' });
    expect(owedOnPaper('ar', today, { o: undated, on: null, or: null, words, source, who: 'Dana Yassin' })).toEqual({ day: 'بلا موعد', name: 'a', note: 'Dana Yassin' });
  });

  it('says to the client that it was delivered and by when to answer, on the contract’s own day', () => {
    const o = owed('a', '2027-03-07', { asked: { on: '2027-03-10', answerBy: '2027-03-24' } });
    expect(dayOf(o)).toEqual({ on: '2027-03-07', or: null });
    expect(['en', 'ar'].map((l) => bare(owedNote(l as 'en' | 'ar', today, o).words))).toEqual(['Delivered on 10 March, answer by 24 March', 'سُلِّم في 10 مارس، والرد بحلول 24 مارس']);
    expect(bare(owedNote('en', today, { ...o, asked: { on: '2027-03-10', answerBy: null } }).words)).toBe('Delivered on 10 March');
  });

  it('puts what was delivered, among ourselves, on its delivery day, waiting for the client, and doesn’t count the days after its date', () => {
    const o = owed('a', '2027-03-07', { delivered: { on: '2027-03-10', daysAfter: 3, to: 'client' } });
    expect(dayOf(o)).toEqual({ on: '2027-03-10', or: null });
    expect(bare(owedNote('en', today, o).words)).toBe('Delivered 10 Mar, waiting for the client');
    expect(owedNote('ar', today, o).words).not.toMatch(/3|متأخر|فات/);
  });
});
