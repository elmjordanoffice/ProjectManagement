import { describe, expect, it } from 'vitest';
import { matched } from './match';

describe('where a name holds the words that were searched', () => {
  it('gives the words as the name has them, with what stands round them', () => {
    expect(matched('Bayan Hosting', 'hosting')).toEqual({ before: 'Bayan ', key: 'Hosting', after: '' });
    expect(matched('اعتماد بيئة الاستضافة', 'بيئة')).toEqual({ before: 'اعتماد ', key: 'بيئة', after: ' الاستضافة' });
  });

  it('gives nothing where the name doesn’t hold them, and for an empty field', () => {
    expect(matched('Rami Aoun', 'hosting')).toBeNull();
    expect(matched('Rami Aoun', '  ')).toBeNull();
  });

  it('reads signs as they are typed', () => {
    expect(matched('Budget (2027)', '(2027')).toEqual({ before: 'Budget ', key: '(2027', after: ')' });
  });

  it('starts a long passage a few words ahead of the match, so that it is seen', () => {
    const long = 'The Supplier shall deliver the services described in this Annex on the dates set out in B.2, and the production environment will be hosted by Bayan Hosting in its Riyadh data centre at the cost of the Supplier until final acceptance.';
    const at = matched(long, 'hosted', 96);
    expect(at?.key).toBe('hosted');
    expect(at?.before.startsWith('…')).toBe(true);
    expect(at?.before.length).toBeLessThanOrEqual(40);
    expect(at?.after.endsWith('…')).toBe(true);
    // Cut between words, never inside one.
    expect(long).toContain(` ${at!.before.slice(1)}`);
    expect(long).toContain(`${at!.after.slice(0, -1)} `);
  });

  it('leaves a short one whole', () => {
    expect(matched('The Supplier may use a hosting subcontractor.', 'hosting', 96)).toEqual({ before: 'The Supplier may use a ', key: 'hosting', after: ' subcontractor.' });
  });
});
