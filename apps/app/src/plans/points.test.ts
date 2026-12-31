import { describe, expect, it } from 'vitest';
import type { PlanContent } from '@almodeer/domain';
import type { Point } from './data';
import { filledIn, pointCards, promised, roundBlank, theNumber, toRegister, wordsFor } from './points';

const entry = { origin: 'deputy' as const, refs: [], why: null, check: null };
const content = {
  language: 'en',
  sections: {
    summary: { block: 'text', text: 'A portal.', ...entry },
    included: { block: 'list', items: [{ id: 'i1', text: 'One', ...entry }, { id: 'i2', text: 'Two', ...entry }] },
    excluded: { block: 'list', items: [] },
    deliverables: { block: 'table', rows: [{ id: 'd1', cells: { deliverable: 'Design', acceptance: '', due: '' }, ...entry }, { id: 'd2', cells: { deliverable: 'Release', acceptance: '', due: '' }, ...entry }] },
    acceptance: { block: 'text', text: '', ...entry },
    assumptions: { block: 'list', items: [] },
    constraints: { block: 'list', items: [] },
    changes: { block: 'text', text: '', ...entry },
  },
} as PlanContent;
const point = (id: string, over: Partial<Point>): Point => ({ id, rowVersion: 1, origin: 'deputy', section: 'summary', entryId: null, code: null, subject: null, weakness: 'Weak', why: 'Why', usually: null, fix: 'Fix', words: null, refs: [], unverified: [], response: 'open', reason: null, respondedBy: null, respondedOn: null, ...over });
const gap = (id: string, entryId: string) => point(id, { origin: 'check', section: 'deliverables', code: 'deliverable_without_acceptance', entryId, weakness: null });

describe('the second opinion beside a plan', () => {
  it('leads to the register once, and to a risk or a person from its own note', () => {
    const row = (id: string) => ({ id, activity: id, cells: {}, ...entry });
    const matrix = { language: 'en', sections: { matrix: { block: 'matrix', columns: [], rows: [row('r1'), row('r2')] } } } as unknown as PlanContent;
    const lacks = (id: string, entryId: string, over: Partial<Point> = {}) => point(id, { origin: 'check', section: 'matrix', code: 'row_without_accountable', entryId, ...over });
    const cards = pointCards('responsibilities', matrix, [lacks('c1', 'r1'), lacks('c2', 'r2'), point('p1', { section: 'matrix' })], true);
    const by = toRegister('responsibilities', cards);
    expect(cards.map((c) => [c.id, c.asks, c.id === by])).toEqual([['matrix.row_without_accountable', 'register', true], ['p1', 'register', false]]);
    expect(toRegister('responsibilities', pointCards('responsibilities', matrix, [lacks('c1', 'r1', { response: 'dismissed' })], true))).toBeNull();
    const register = { language: 'en', sections: { register: { block: 'table', rows: [{ id: 'k1', cells: {}, ...entry }] } } } as unknown as PlanContent;
    expect(toRegister('risks', pointCards('risks', register, [point('p2', { section: 'register', entryId: 'k1' })], true))).toBeNull();
  });

  it('puts checks of one kind in one section on one card, in the sheet’s own order', () => {
    const cards = pointCards('scope', content, [gap('c1', 'd1'), gap('c2', 'd2'), point('p1', { section: 'acceptance' }), point('p2', { section: 'included', words: 'Three' }), point('p3', { origin: 'check', section: 'included', entryId: 'i2', code: 'number_not_in_sources' })], false);
    expect(cards.map((c) => [c.id, c.asks, c.open])).toEqual([
      ['p2', 'words', 1],
      ['p3', 'number', 1],
      ['deliverables.deliverable_without_acceptance', 'gap', 2],
      ['p1', 'change', 1],
    ]);
    expect(cards[1]!.entryId).toBe('i2');
    expect(cards[2]!.entryId).toBeNull();
  });
  it('sends every gap of a plan drawn from a register there', () => {
    expect(pointCards('scope', content, [gap('c1', 'd1')], true)[0]!.asks).toBe('register');
  });
  it('names a number only where the line has one', () => {
    expect(theNumber('The client provides at least 12 testers.')).toBe('12');
    expect(theNumber('يوفر العميل ١٢٫٥٪ من المختبِرين')).toBe('١٢٫٥٪');
    expect(theNumber('Between 5 and 12 testers')).toBeNull();
    expect(theNumber('Testers are provided.')).toBeNull();
    expect(theNumber('Paid within 45 days, and 45 days again')).toBe('45');
  });
  it('fills the gap in the ready words', () => {
    expect(roundBlank('At least ____% of appointments')).toEqual({ before: 'At least ', after: '% of appointments' });
    expect(roundBlank('No gap')).toBeNull();
    expect(filledIn('At least ____% of appointments', ' 30 ')).toBe('At least 30% of appointments');
  });
  it('names what was marked settled while nothing changed', () => {
    const settled = [point('a', { response: 'accepted' }), point('b', { response: 'dismissed' }), { ...gap('c', 'd1'), response: 'accepted' as const }];
    expect(promised(settled, false).map((p) => p.id)).toEqual(['a']);
    expect(promised(settled, true)).toEqual([]);
  });
  it('asks for one figure at a time: ready words with two missing are written by hand', () => {
    const [card] = pointCards('scope', content, [point('p', { section: 'included', words: '____ testers for ____ days' })], false);
    expect(card?.asks).toBe('change');
  });
  it('offers the contract’s words for a deliverable first, then those for all of them', () => {
    const words = (id: string, deliverable: string | null) => ({ id, deliverable, text: id, label: 'Clause 7.3' });
    const acceptance = [words('all', null), words('design', 'Solution design document'), words('release', 'Release for testing')];
    expect(wordsFor('Solution design', acceptance).map((a) => a.id)).toEqual(['design', 'all']);
    expect(wordsFor(null, acceptance).map((a) => a.id)).toEqual(['all']);
  });
});
