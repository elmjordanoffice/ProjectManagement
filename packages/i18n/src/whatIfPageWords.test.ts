import { describe, expect, it } from 'vitest';
import { sentenceBits, whatIfPageWords, type TryKind } from './index';
import { whatIfPageAr } from './messages/whatIfPageAr';
import { whatIfPageEn } from './messages/whatIfPageEn';

const en = whatIfPageWords('en', '2027-03-10');
const ar = whatIfPageWords('ar', '2027-03-10');
const parts = (template: string) => sentenceBits(template).flatMap((bit) => ('part' in bit ? [bit.part] : []));

describe('what What if says', () => {
  it('has the same parts to press in both languages, for every kind of change', () => {
    for (const kind of Object.keys(whatIfPageEn.says) as (keyof typeof whatIfPageEn.says)[]) expect(parts(whatIfPageAr.says[kind]).sort()).toEqual(parts(whatIfPageEn.says[kind]).sort());
    for (const kind of Object.keys(whatIfPageEn.says).filter((k) => k !== 'gone') as TryKind[]) for (const { asks } of [en, ar]) expect(parts(asks(kind, 0)).filter((part) => part !== 'late').sort()).toEqual(parts(whatIfPageEn.says[kind]).sort());
  });

  it('runs as one sentence in both languages, its words with their spaces between the parts', () => {
    expect(sentenceBits(whatIfPageEn.says.overlap)).toEqual([{ words: 'Start ' }, { part: 'task' }, { words: ' once ' }, { part: 'from' }, { words: ' is ' }, { part: 'share' }, { words: ' done' }]);
    expect(sentenceBits(whatIfPageAr.says.overlap)).toEqual([{ words: 'بدء العمل على ' }, { part: 'task' }, { words: ' عند إنجاز ' }, { part: 'share' }, { words: ' من ' }, { part: 'from' }]);
  });

  it('asks each change as a question, the second after the first', () => {
    expect(sentenceBits(en.asks('dependency', 0))).toEqual([{ words: 'If ' }, { part: 'entry' }, { words: ' arrives on ' }, { part: 'on' }, { part: 'late' }]);
    expect(sentenceBits(en.asks('duration', 1))).toEqual([{ words: 'and if ' }, { part: 'task' }, { words: ' takes ' }, { part: 'days' }]);
    expect(sentenceBits(ar.asks('defer', 1))).toEqual([{ words: 'وإن نُقل العمل على ' }, { part: 'task' }, { words: ' إلى ما بعد التشغيل' }]);
  });

  it('says what a change does to the end date', () => {
    expect(en.gain(-26, 'Go-live')).toBe('26 days sooner');
    expect(en.gain(1, 'Go-live')).toBe('1 day later');
    expect(en.gain(0, 'Go-live')).toBe('Go-live doesn’t move');
    expect(en.gain(0, null)).toBe('The plan’s end doesn’t move');
    expect(ar.gain(-2, 'Go-live')).toBe('يتقدّم يومين');
  });

  it('gives go-live the name the bar gives it, whatever its milestone is called', () => {
    expect([en.keyName('Go-live'), en.keyName('Handover'), en.keyName(null)]).toEqual(['Go-live', 'Go-live', 'The plan’s end']);
    expect(ar.keyed(ar.answer.moves, 'Go-live')).toBe('ينتقل التشغيل إلى {date}');
    expect(ar.gain(0, 'Go-live')).toBe('لا يتغيّر موعد التشغيل');
  });

  it('counts what would be missed', () => {
    expect(en.count(en.answer.missed, 3)).toBe('3 contract dates would be missed');
    expect(ar.count(ar.answer.missed, 2)).toBe('يفوت موعدان في العقد');
    expect(en.count(en.answer.late, 21, { all: 24 })).toBe('21 of 24 commitments land after their dates');
    expect(ar.count(ar.answer.late, 21, { all: 24 })).toBe('21 التزامًا من 24 تقع بعد مواعيد استحقاقها');
    expect(en.count(en.bar.move, 1)).toBe('Move 1 task');
    expect(ar.count(ar.bar.move, 14)).toBe('نقل 14 مهمة');
  });

  it('makes a plain name out of a change’s own words', () => {
    expect(en.plain('daysOff', { offFrom: '16 May', offTo: '20 May' })).toBe('Everyone is off from 16 May to 20 May');
    expect(ar.plain('defer', { task: 'Build secure messaging' }).replace(/[\u2068\u2069]/g, '')).toBe('نقل Build secure messaging إلى ما بعد التشغيل');
  });

  it('says how a date stands to the contract’s', () => {
    expect(en.stands(28)).toBe('28 days late');
    expect(en.stands(0)).toBe('on its date');
  });
});
