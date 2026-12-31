import { describe, expect, it } from 'vitest';
import { commitmentPageWords, partyPageWords } from '@almodeer/i18n';
import type { Between, PagePerson, Piece } from '../commitments/page/view';
import { partyHeadline, sidesOf } from './partyView';

const today = '2027-03-10';
const at = { locale: 'en', today } as const;
const us = { id: 'yousef', name: 'Yousef Karim', ours: true } as PagePerson;
const them = { id: 'salma', name: 'Salma Rahman', ours: false } as PagePerson;
const piece = (id: string, of: Partial<Piece>): Piece => ({ id, name: id, due: '2027-04-01', otherDue: null, state: 'open', delivered: null, lateBy: 0, before: [], owners: [us], ...of }) as Piece;
const delivered = { on: '2027-03-09', to: 'client', party: null } as unknown as Piece['delivered'];
const between = (they: Piece[], we: Piece[]): Between => ({ id: 'qamar', name: 'Qamar Health Cluster', they, we });
const w = partyPageWords('en', today);
const cw = commitmentPageWords('en', today);
const drawn = (they: Piece[], we: Piece[], rest: Piece[] = []) => new Map(sidesOf(between(they, we), new Map([...they, ...we, ...rest].map((p) => [p.id, p])), w, cw).map((p) => [p.id, p]));

describe('what a party’s page says over it', () => {
  const said = (of: Between | null) => partyHeadline(at, of).lines.join(' ').replace(/\s+/g, ' ');

  it('counts what each side still owes: what is done, or delivered and waiting for the other, is owed by nobody', () => {
    const we = [piece('kick-off', { state: 'done' }), piece('design', { delivered }), piece('go-live', {})];
    expect(said(between([piece('review', { owners: [them] }), piece('data', { owners: [them] })], we))).toBe('They owe us two, we owe them one');
  });

  it('says when one side owes nothing, when all of it is done, and when there never was any', () => {
    expect(said(between([], [piece('go-live', {})]))).toMatch(/^We owe them one/);
    expect(said(between([], [piece('kick-off', { state: 'done' })]))).toBe('Everything owed is done');
    expect(said(null)).toBe('Nothing owed on either side yet');
  });
});

describe('what stands beside each piece', () => {
  it('says how late ours is, and never that theirs is', () => {
    const of = drawn([piece('data', { owners: [them], state: 'late', lateBy: 9 })], [piece('design', { state: 'late', lateBy: 3 })]);
    expect(of.get('design')?.stands).toEqual({ words: cw.lateBy(3, false), tone: 'late' });
    expect(of.get('data')?.stands).toBeNull();
  });

  it('says that theirs waits for our work, for as long as any of it is open', () => {
    const review = piece('review', { owners: [them], state: 'late', before: ['portal', 'app', 'signed'] });
    const ours = [piece('portal', { state: 'late' }), piece('app', {}), piece('signed', { state: 'done' })];
    expect(drawn([review], [], ours).get('review')?.stands).toEqual({ words: 'Waits for two pieces of our work', tone: 'risk' });
    expect(drawn([review], [], ours.map((p) => ({ ...p, state: 'done' as const }))).get('review')?.stands).toBeNull();
  });

  it('gives both dates while the contract has two, and says what is done and what was delivered', () => {
    const of = drawn([], [piece('release', { due: '2027-06-15', otherDue: '2027-06-22' }), piece('kick-off', { state: 'done' }), piece('design', { delivered })]);
    expect(of.get('release')?.due).toEqual({ on: '2027-06-15', or: '2027-06-22' });
    expect(of.get('kick-off')).toMatchObject({ done: true, stands: { words: 'done', tone: 'mute' } });
    expect(of.get('design')).toMatchObject({ done: false, stands: { words: 'delivered', tone: 'mute' } });
  });
});
