import { describe, expect, it } from 'vitest';
import { tasksWords } from './index';
import { tasksPageAr } from './messages/tasksPageAr';
import { tasksPageEn } from './messages/tasksPageEn';

const en = tasksWords('en', '2027-03-10');
const ar = tasksWords('ar', '2027-03-10');
/** Without the marks that keep a name or a figure in its own direction. */
const bare = (text: string) => text.replace(/[\u2066-\u2069]/g, '').replaceAll('\u00A0', ' ');

const leaves = (of: unknown, path = ''): [string, string][] => (typeof of === 'string' ? [[path, of]] : Object.entries(of as object).flatMap(([key, value]) => leaves(value, path ? `${path}.${key}` : key)));
const holes = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

describe('one’s own work beside the page’s name', () => {
  it('is what is late and what comes later, or how much is left', () => {
    expect(en.ownCount({ late: 1, later: 2, waiting: 0 })).toBe('1 late, 2 later');
    expect(en.ownCount({ late: 1, later: 0, waiting: 0 })).toBe('1 late');
    expect(en.ownCount({ late: 1, later: 1, waiting: 1 })).toBe('1 late, 1 later, 1 waiting');
    expect(en.ownCount({ late: 0, later: 3, waiting: 1 })).toBe('4 still to do');
    expect(en.ownCount({ late: 0, later: 0, waiting: 0 })).toBe('');
    expect(bare(ar.ownCount({ late: 1, later: 2, waiting: 0 }))).toBe('مهمة متأخرة، ومهمتان لاحقًا');
    expect(bare(ar.ownCount({ late: 3, later: 11, waiting: 1 }))).toBe('3 مهام متأخرة، و11 مهمة لاحقًا، ومهمة بانتظار غيرها');
  });
});

describe('what can’t give in a week', () => {
  it('is one task, both of them, or all', () => {
    const decide = (...names: string[]) => ({ canWait: null, decide: names });
    expect(en.gives(decide('A'))).toEqual({ names: ['A'], words: 'Holds go-live' });
    expect(en.gives(decide('A', 'B'))).toEqual({ names: ['A', 'B'], words: 'Both hold go-live' });
    expect(en.gives(decide('A', 'B', 'C'))).toEqual({ names: ['A', 'B', 'C'], words: 'All hold go-live' });
    expect(ar.gives(decide('A', 'B'))).toEqual({ names: ['A', 'B'], words: 'كلتاهما تحدد موعد التشغيل' });
    expect(en.gives({ canWait: { name: 'A', until: '2027-03-29' }, decide: [] })).toEqual({ names: ['A'], words: 'Can start as late as 29 March' });
  });

  it('is said against the days the weeks really have', () => {
    expect(en.lineOf([5, 5])).toBe('The line is five days a week');
    expect(en.lineOf([6, 6])).toBe('The line is 6 days a week');
    expect(en.lineOf([5, 4])).toBe('The line is each week’s working days');
    expect(en.lineOf([])).toBe('The line is five days a week');
  });
});

describe('the two languages', () => {
  it('say the same things with the same facts in them', () => {
    const arabic = new Map(leaves(tasksPageAr));
    const plural = /\.(zero|one|two|few|many|other)$/;
    for (const [path, text] of leaves(tasksPageEn)) {
      if (plural.test(path)) continue;
      expect(arabic.has(path), path).toBe(true);
      expect(holes(arabic.get(path)!), path).toEqual(holes(text));
    }
  });

  it('write Arabic in Arabic letters and Western digits', () => {
    for (const [path, text] of leaves(tasksPageAr)) {
      expect(/[٠-٩]/.test(text), path).toBe(false);
      if (text.replace(/\{\w+\}/g, '')) expect(/[\u0600-\u06FF]/.test(text), path).toBe(true);
    }
  });

  it('count one, two, three and eleven right in Arabic', () => {
    expect([1, 2, 3, 11].map((n) => bare(ar.count(ar.load.over, n)))).toEqual(['يوم واحد فوق الطاقة', 'يومان فوق الطاقة', '3 أيام فوق الطاقة', '11 يومًا فوق الطاقة']);
    expect([1, 2, 19].map((n) => bare(ar.count(ar.board.wait, n)))).toEqual(['التزام واحد بانتظارها', 'التزامان بانتظارها', '19 التزامًا بانتظارها']);
  });

  it('name someone and how many others', () => {
    expect(en.others('Salma Rahman', 0)).toBe('Salma Rahman');
    expect(en.others('Salma Rahman', 3)).toBe('Salma Rahman and 3 others');
    expect(bare(ar.others('Salma Rahman', 2))).toBe('Salma Rahman وشخصان آخران');
  });
});
