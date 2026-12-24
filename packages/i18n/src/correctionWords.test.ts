import { describe, expect, it } from 'vitest';
import { correctionWords } from './correctionWords';

describe('what a panel says where somebody else changed the record meanwhile', () => {
  const [en, ar] = [correctionWords('en'), correctionWords('ar')];

  it('says which case it is, and names what they changed', () => {
    expect(en.changed({ both: ['Who watches it?'], theirs: ['Where it stands'] })).toBe('Someone changed “Who watches it?” while you were writing. What it says now is under yours: save again to keep yours.');
    expect(en.changed({ both: [], theirs: ['Who watches it?', 'Where it stands'] })).toBe('Someone changed “Who watches it?” and “Where it stands” while you were writing, and that stays. Save again to add yours.');
    expect(en.changed({ both: ['Who watches it?', 'Where it stands'], theirs: [] })).toContain('What they say now is under yours');
    expect(ar.changed({ both: ['وضعه', 'السبب'], theirs: [] }).replace(/[\u2068\u2069]/g, '')).toBe('غيّر شخص آخر «وضعه» و«السبب» أثناء الكتابة. المحفوظ الآن يظهر تحت ما أدخلته، والحفظ مجددًا يعتمد ما أدخلته.');
  });

  it('names nothing where the panel has no name for it, or too many', () => {
    expect(en.changed({ both: [], theirs: [] })).toContain('something else here');
    expect(ar.changed({ both: [], theirs: ['أ', 'ب', 'ج', 'د'] })).toContain('شيئًا آخر هنا');
  });

  it('says what stands, or that nothing does', () => {
    expect(en.now('Hana Aziz')).toBe('Now: Hana Aziz');
    expect(ar.now(null)).toBe('المحفوظ الآن: لا شيء');
    expect(ar.now('Hana Aziz')).toBe('المحفوظ الآن: \u2068Hana Aziz\u2069');
    expect(ar.now('Ask the client’s sponsor for the approval in writing.')).toBe('المحفوظ الآن:\n\u2068Ask the client’s sponsor for the approval in writing.\u2069');
  });
});
