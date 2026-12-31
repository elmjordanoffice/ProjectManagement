import { describe, expect, it } from 'vitest';
import { calledHere, headingLine, opensWith, partsOf, type Passage } from './beside';

const passage = (id: string, clauseRef: string | null, heading: string | null, text: string) => ({ id, clauseRef, heading, text }) as Passage;
const told = (passages: Passage[]) => partsOf(passages).map((p) => [p.heading, p.passages.map((x) => x.id), headingLine(p)?.id ?? null]);

describe('the parts of a document', () => {
  it('are its headings, each with what stands under it', () => {
    const parts = [passage('a', null, 'Agreement', 'It is made today.'), passage('b', '1.1', 'Fees', 'The fee is fixed.'), passage('c', '1.2', 'Fees', 'It is paid monthly.')];
    expect(told(parts)).toEqual([['Agreement', ['a'], null], ['Fees', ['b', 'c'], null]]);
    expect(opensWith(partsOf(parts))?.id).toBe('a');
  });

  it('say a heading once that is a line of the document too', () => {
    const phases = [
      passage('a', '1', 'Scope', 'The Supplier keeps a plan.'),
      passage('b', null, null, 'Phase 1: Discovery'),
      passage('c', '2', 'Phase 1: Discovery', 'The Supplier interviews the staff.'),
      passage('d', '3', null, 'Completion by 30 November 2027'),
      passage('e', '3.1', 'Completion by 30 November 2027', 'It may be moved once.'),
    ];
    expect(told(phases)).toEqual([['Scope', ['a'], null], ['Phase 1: Discovery', ['b', 'c'], 'b'], ['Completion by 30 November 2027', ['d', 'e'], 'd']]);
    const guide = partsOf([passage('a', null, null, 'Lab results: user guide'), passage('b', null, 'Lab results: user guide', 'It is for the staff.')]);
    expect(opensWith(guide)?.heading).toBe('Lab results: user guide');
  });

  it('leave a title that nothing comes under where it stands', () => {
    expect(told([passage('a', null, null, 'Supply agreement'), passage('b', '1', 'Fees', 'The fee is fixed.')])).toEqual([[null, ['a'], null], ['Fees', ['b'], null]]);
  });

  it('are called without the project while the file isn’t read yet, as it calls itself once it is', () => {
    expect(calledHere('Services agreement: Qamar patient portal', 'Qamar patient portal')).toBe('Services agreement');
    expect(calledHere('Annex B: delivery schedule', 'Qamar patient portal')).toBe('Annex B: delivery schedule');
    expect(calledHere('Services agreement', undefined)).toBe('Services agreement');
  });
});
