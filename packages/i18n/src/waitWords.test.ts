import { describe, expect, it } from 'vitest';
import { ISOLATE_END, ISOLATE_START } from './format';
import { askLetter, dayLetter, waitWords } from './waitWords';

const TODAY = '2027-03-10';
const plain = (text: string) => text.replaceAll(ISOLATE_START, '').replaceAll(ISOLATE_END, '').replaceAll(/[\u00a0\u202f]/g, ' ').replaceAll('\u2060', '');
const en = waitWords('en', TODAY);
const ar = waitWords('ar', TODAY);
const both = (say: (w: typeof en) => string) => [say(en), say(ar as typeof en)].map(plain);
const ours = (...names: string[]) => names.map((name) => ({ name, ours: true }));

describe('the questions over the two lists', () => {
  it('ask it of the reader, or of whoever’s lists they are', () => {
    expect(en.heads(null)).toEqual({ waitsFor: 'Who am I waiting for?', waitedOn: 'Who is waiting for me?' });
    expect(Object.values(ar.heads('Yousef Karim')).map(plain)).toEqual(['على من يتوقف عمل Yousef؟', 'من يتوقف عمله على Yousef؟']);
  });

  it('are answered with the good news where nothing is late, and with nobody only where nothing is open', () => {
    expect(both((w) => w.onTime('waitsFor', null))).toEqual(['Everything you wait for is on time', 'كل ما يتوقف عليه عملك في موعده']);
    expect(both((w) => w.onTime('waitedOn', 'Yousef Karim'))).toEqual(['Everything others need from Yousef is on time', 'كل المنتظر من Yousef في موعده']);
    expect(both((w) => w.noOne('waitsFor', null))).toEqual(['You aren’t waiting for anyone', 'عملك لا يتوقف على أحد']);
    expect(both((w) => w.noOne('waitedOn', 'Yousef Karim'))).toEqual(['Nobody is waiting for Yousef', 'لا أحد يتوقف عمله على Yousef']);
  });
});

describe('what a row says', () => {
  it('names one person in full, a few as they are called, and of a crowd the first three', () => {
    expect(both((w) => w.named(['Yousef Karim']))).toEqual(['Yousef Karim', 'Yousef Karim']);
    expect(both((w) => w.named(['Yousef Karim', 'Dana Yassin'], ['Qamar Health Cluster']))).toEqual(['Yousef, Dana and Qamar Health Cluster', 'Yousef، Dana و Qamar Health Cluster']);
    expect(plain(en.named(['A B', 'C D', 'E F', 'G H', 'I J']))).toBe('A, C, E and 2 more');
  });

  it('says its day, both while the contract gives two, the day its owner expects, and the earliest the plan has', () => {
    expect(both((w) => w.due({ on: '2027-06-15', or: '2027-06-22' }))).toEqual(['Due 15 or 22 Jun', 'الاستحقاق 15 أو 22 يونيو']);
    expect(both((w) => w.due({ on: '2027-05-13', off: { on: '2027-05-15', by: '2027-05-13', holiday: false } }))).toEqual(['Due 15 May (a Saturday, so by 13 May)', 'الاستحقاق 15 مايو (يوم السبت، أي بحلول 13 مايو)']);
    expect(both((w) => w.expected('2028-01-02'))).toEqual(['expected 2 Jan 2028', 'المتوقع 2 يناير 2028']);
    expect(both((w) => w.earliest('2027-09-26'))).toEqual(['earliest 26 Sep', 'أقرب موعد 26 سبتمبر']);
    expect(both((w) => w.held(19))).toEqual(['19 commitments wait for this', '19 التزامًا بانتظار هذا']);
    expect([en.held(1), ar.held(1), ar.held(2), ar.held(3)].map(plain)).toEqual(['1 commitment waits for this', 'التزام واحد بانتظار هذا', 'التزامان بانتظار هذا', '3 التزامات بانتظار هذا']);
  });

  it('gives a day to whoever of ours waits, and tells a client or a vendor the date where only they do', () => {
    const client = [{ kind: 'client' }];
    expect(both((w) => w.give(ours('Yousef Karim'), []))).toEqual(['Give Yousef a date', 'إبلاغ Yousef بموعد الإنجاز']);
    expect(both((w) => w.give(ours('Yousef Karim'), client))).toEqual(['Give them a date', 'إبلاغهما بموعد الإنجاز']);
    expect(both((w) => w.give(ours('a', 'b', 'c'), []))).toEqual(['Give them a date', 'إبلاغهم بموعد الإنجاز']);
    expect(both((w) => w.give([], client))).toEqual(['Tell the client the date', 'إبلاغ العميل بموعد الإنجاز']);
    expect(both((w) => w.give([], [{ kind: 'vendor' }]))).toEqual(['Tell the vendor the date', 'إبلاغ المورّد بموعد الإنجاز']);
    expect(both((w) => w.give([{ name: 'Salma Rahman', ours: false }], []))).toEqual(['Tell Salma the date', 'إبلاغ Salma بموعد الإنجاز']);
  });

  it('says of what is folded how many, and how many of them are late', () => {
    expect([en.rest({ count: 6, late: 0, onTime: true }), en.rest({ count: 6, late: 0, onTime: false }), en.rest({ count: 6, late: 1, onTime: false })]).toEqual(['6 more, all on time', '6 more', '6 more, 1 late']);
    expect([ar.rest({ count: 6, late: 0, onTime: true }), ar.rest({ count: 6, late: 2, onTime: false })].map(plain)).toEqual(['6 أخرى، كلها في موعدها', '6 أخرى، منها متأخران']);
  });
});

describe('who reads the day that is given', () => {
  it('is said before it is saved: here, from the person themself, or in a letter', () => {
    expect(both((w) => w.hears({ reads: ['Tariq Habib', 'Sami Odeh', 'Yousef Karim'], unseen: [], written: [] }))).toEqual(['Tariq, Sami and Yousef will see this day.', 'سيصل هذا الموعد إلى Tariq، Sami و Yousef.']);
    expect(both((w) => w.hears({ reads: ['Yousef Karim'], unseen: ['Tariq Habib', 'Sami Odeh'], written: ['Qamar Health Cluster'] }))).toEqual([
      'Yousef will see this day. Tariq and Sami can’t see it here, so tell them yourself. Qamar Health Cluster won’t be told until you send a message.',
      'سيصل هذا الموعد إلى Yousef. لا يصل الموعد من هنا إلى Tariq و Sami، فيكون الإبلاغ مباشرة. لا يصل الموعد إلى Qamar Health Cluster إلا برسالة.',
    ]);
    expect(en.hears({ reads: [], unseen: [], written: [] })).toBe('');
  });
});

describe('under and beside a list', () => {
  it('an outside party it is owed to is named, or nothing is said, and whose lists they are leads to their own panel', () => {
    expect([en.owedTo('Qamar Health Cluster'), ar.owedTo('Qamar Health Cluster')].map((words) => plain(words!))).toEqual(['Owed to Qamar Health Cluster', 'لصالح Qamar Health Cluster']);
    expect(en.owedTo(null)).toBeNull();
    expect(both((w) => w.about('Tariq Habib'))).toEqual(['About Tariq', 'عن Tariq']);
  });
});

describe('the letters', () => {
  const work = { title: 'Set up development and test environments', due: '2027-02-21', or: null, held: true };

  it('ask for a day with what the work is, when it was due, and that other work waits for it', () => {
    expect(askLetter('en', TODAY, 'Tariq Habib', work)).toEqual({
      subject: 'When will this be done? Set up development and test environments',
      body: 'Hello Tariq,\n\nWhen will this be done?\n\nSet up development and test environments\n\nIt was due on 21 February 2027. Other work waits for it.\n\nThank you,',
    });
    expect(plain(askLetter('ar', TODAY, 'Tariq Habib', work).body)).toBe('مرحبًا Tariq،\n\nمتى يُنجز هذا العمل؟\n\nSet up development and test environments\n\nكان موعده 21 فبراير 2027. وهناك عمل آخر بانتظاره.\n\nشكرًا،');
    expect(askLetter('en', TODAY, null, { ...work, due: '2027-06-15', or: '2027-06-22', held: false }).body).toBe('Hello,\n\nWhen will this be done?\n\nSet up development and test environments\n\nIt is due on 15 or 22 June 2027.\n\nThank you,');
    // Between its two days the second still stands.
    expect(askLetter('en', '2027-06-18', null, { ...work, due: '2027-06-15', or: '2027-06-22' }).body).toContain('It is due on 22 June 2027.');
  });

  it('tell a client the day, and nothing of what we thought before or of being late', () => {
    const letter = dayLetter('en', 'Salma Rahman', { title: 'Hand over and close the project', on: '2027-10-31' });
    expect(letter).toEqual({
      subject: 'Hand over and close the project: 31 October 2027',
      body: 'Hello Salma,\n\nThis will be done on 31 October 2027:\n\nHand over and close the project\n\nIf that day doesn’t work for you, please let me know.\n\nThank you,',
    });
    expect(letter.body).not.toMatch(/late|delay|expected|planned/i);
    expect(plain(dayLetter('ar', null, { title: 'Go-live', on: '2027-09-26' }).body)).toBe('مرحبًا،\n\nسيُنجز هذا العمل في 26 سبتمبر 2027:\n\nGo-live\n\nإن لم يكن هذا الموعد مناسبًا، فيُرجى إخباري.\n\nشكرًا،');
  });
});
