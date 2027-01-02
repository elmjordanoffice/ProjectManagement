import { describe, expect, it } from 'vitest';
import { slipAr } from './messages/slipAr';
import { slipEn } from './messages/slipEn';
import { partsWords } from './partsWords';
import { goLiveDays, goLiveSaid, landedLateness, postLaneSaid, postLaneWords, postSaid, slipBasis, slipByDay, slipChanged, slipDay, slipDone, slipDue, slipFixed, slipLanded, slipLargeSum, slipLateness, slipMore, slipMoved, slipMoves, slipNoDay, slipResult, slipRoom, slipRoomSaid, slipSentences, slipShare, slipSum, slipText, slipTold, type PostLane, type SlipReader } from './slipWords';

/** What a reader sees: hard spaces read as spaces. */
const seen = (text: string) => text.replaceAll('\u00A0', ' ').replace(/[\u2066\u2068\u2069]/g, '');
const en: SlipReader = { locale: 'en', today: '2027-03-10' };
const ar: SlipReader = { locale: 'ar', today: '2027-03-10' };
const live = { on: '2027-08-31' };
const asItIs = { plan: '2027-09-26', pace: '2027-12-08' };
const early = { plan: '2027-08-31', pace: '2027-11-03' };

const leaves = (value: unknown, key = ''): [string, string][] => (typeof value === 'string' ? [[key, value]] : Object.entries(value as object).flatMap(([k, v]) => leaves(v, key ? `${key}.${k}` : k)));

describe('the words of the dates', () => {
  it('hold the same places in both languages, and none is empty', () => {
    const arabic = new Map(leaves(slipAr));
    const places = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const [key, value] of leaves(slipEn)) {
      const other = arabic.get(key);
      expect(value, key).not.toBe('');
      if (/\.(one|other)$/.test(key)) continue;
      expect(other, key).toBeTruthy();
      expect(places(other!), key).toEqual(places(value));
    }
  });

  it('say a day in one piece, short where it is narrow, and its year only when it is another one', () => {
    expect(slipDay(en, '2027-12-08')).toBe('8\u00A0December');
    expect([slipDay(en, '2027-12-08', true), slipDay(en, '2028-01-14', true), slipDay(en, '2028-01-14')].map(seen)).toEqual(['8 Dec', '14 Jan 2028', '14 January 2028']);
    expect([slipDay(ar, '2027-09-26'), slipDay(ar, '2028-01-14')].map(seen)).toEqual(['26 سبتمبر', '14 يناير 2028']);
  });

  it('say a date the contract gives twice as two', () => {
    expect(seen(slipDue(en, { on: '2027-06-15', or: '2027-06-22' }))).toBe('15 or 22 June');
    expect(seen(slipDue(en, { on: '2027-06-28', or: '2027-07-05' }, true))).toBe('28 Jun or 5 Jul');
    expect(seen(slipDue(ar, { on: '2027-06-15', or: '2027-06-22' }))).toBe('15 أو 22 يونيو');
    expect(seen(slipDue(en, { on: '2027-06-15', or: null }))).toBe('15 June');
  });

  it('count lateness as the house style writes it at 1, 2, 3 and 11', () => {
    expect([1, 2, 3, 11].map((n) => seen(slipLateness('en', n)))).toEqual(['1 day late', '2 days late', '3 days late', '11 days late']);
    expect([1, 2, 3, 11].map((n) => seen(slipLateness('ar', n)))).toEqual(['متأخر يومًا واحدًا', 'متأخر يومين', 'متأخر 3 أيام', 'متأخر 11 يومًا']);
    expect([1, 2, 3, 11].map((n) => seen(slipLateness('en', -n)))).toEqual(['1 day early', '2 days early', '3 days early', '11 days early']);
    expect([1, 2, 3, 11].map((n) => seen(slipLateness('ar', -n)))).toEqual(['قبل موعده بيوم واحد', 'قبل موعده بيومين', 'قبل موعده بـ3 أيام', 'قبل موعده بـ11 يومًا']);
    expect([slipLateness('en', 0), slipLateness('ar', 0)]).toEqual(['on its date', 'في موعده']);
  });

  it('say after a verb how a day stood to its date', () => {
    expect([-2, 0, 1, 3].map((n) => seen(slipDone('en', n)))).toEqual(['2 days early', 'on its date', '1 day late', '3 days late']);
    expect([-2, 0, 1, 2, 3, 11, 100].map((n) => seen(slipDone('ar', n)))).toEqual(['قبل موعده بيومين', 'في موعده', 'بعد موعده بيوم واحد', 'بعد موعده بيومين', 'بعد موعده بـ3 أيام', 'بعد موعده بـ11 يومًا', 'بعد موعده بـ100 يوم']);
  });

  it('count lateness against both dates while two stand', () => {
    expect([1, 2, 3, 11].map((n) => seen(slipLateness('en', n + 7, n)))).toEqual(['1 or 8 days late', '2 or 9 days late', '3 or 10 days late', '11 or 18 days late']);
    expect([1, 2, 3, 11].map((n) => seen(slipLateness('ar', n + 7, n)))).toEqual(['متأخر يومًا واحدًا أو 8 أيام', 'متأخر يومين أو 9 أيام', 'متأخر 3 أو 10 أيام', 'متأخر 11 أو 18 يومًا']);
    expect([slipLateness('en', 0, -7), slipLateness('en', 5, -2), slipLateness('ar', 1, -6)].map(seen)).toEqual(['meets both dates', 'up to 5 days late', 'متأخر حتى يوم واحد']);
    expect(seen(landedLateness('en', '2027-08-25', { on: '2027-06-15', or: '2027-06-22' }))).toBe('64 or 71 days late');
  });

  it('say the room before go-live in whole weeks from two weeks on', () => {
    expect([119, 14, 13, 1, 0, -3, -21].map((n) => seen(slipRoom('en', n)))).toEqual(['17 weeks before go-live', '2 weeks before go-live', '13 days before go-live', '1 day before go-live', 'on the day of go-live', '3 days after go-live', '3 weeks after go-live']);
    expect([119, 14, 21, 7].map((n) => seen(slipRoom('ar', n)))).toEqual(['قبل التشغيل بـ17 أسبوعًا', 'قبل التشغيل بأسبوعين', 'قبل التشغيل بـ3 أسابيع', 'قبل التشغيل بـ7 أيام']);
  });

  it('say dates of one day once, with every basis they have', () => {
    expect(slipByDay('2027-08-31', early)).toEqual([{ on: '2027-08-31', of: ['due', 'plan'] }, { on: '2027-11-03', of: ['pace'] }]);
    expect(slipByDay('2027-08-31', { plan: '2027-08-20', pace: '2027-08-20' })).toEqual([{ on: '2027-08-20', of: ['plan', 'pace'] }, { on: '2027-08-31', of: ['due'] }]);
    expect(slipBasis('en', ['plan', 'due'])).toBe('in the contract and if the rest goes to plan');
    expect(slipBasis('ar', ['due', 'plan'], true)).toBe('في العقد وإن سار الباقي حسب الخطة');
  });
});

it('reads a change that is a question with its own mark, and everything else with a full stop', () => {
  expect(slipSentences(['What if the build starts early?', 'Go-live doesn’t move'])).toBe('What if the build starts early? Go-live doesn’t move.');
  expect(slipSentences(['ماذا لو تبيّن خطأ هذا: \u2068It starts\u2069؟', 'لا يتغيّر موعد التشغيل'])).toBe('ماذا لو تبيّن خطأ هذا: \u2068It starts\u2069؟ لا يتغيّر موعد التشغيل.');
});

describe('go-live in short', () => {
  const days = (at: SlipReader, ...of: [Parameters<typeof goLiveDays>[1], Parameters<typeof goLiveDays>[2], (string | null)?, boolean?]) => goLiveDays(at, ...of).map((day) => seen(slipText(day)));

  it('is the contract’s day, then the pace so far, red once it is past the contract', () => {
    expect(days(en, live, asItIs)).toEqual(['31 Aug in the contract', '8 Dec at the pace so far']);
    expect(days(ar, live, asItIs)).toEqual(['31 أغسطس في العقد', '8 ديسمبر بالوتيرة الحالية']);
    expect(goLiveDays(en, live, asItIs).map((day) => day.some((bit) => bit.late))).toEqual([false, true]);
    expect(goLiveDays(en, live, { plan: '2027-08-20', pace: '2027-08-24' }).map((day) => day.some((bit) => bit.late))).toEqual([false, false]);
  });

  it('is one day when the pace so far meets the contract, and both dates of a contract that gives two', () => {
    expect(days(en, live, { plan: '2027-08-20', pace: '2027-08-31' })).toEqual(['31 Aug in the contract and at the pace so far']);
    expect(days(en, { on: '2027-06-15', or: '2027-06-22' }, { plan: null, pace: '2027-07-11' })).toEqual(['15 or 22 Jun in the contract', '11 Jul at the pace so far']);
  });

  it('says that nothing can be forecast yet to those who read the forecast, and nothing of one to anyone else', () => {
    expect(days(en, live, { plan: '2027-08-20', pace: null })).toEqual(['31 Aug in the contract', 'Too early to forecast']);
    expect(days(en, live, null)).toEqual(['31 Aug in the contract']);
  });

  it('is the day it went live from then on', () => {
    expect(days(en, live, asItIs, '2027-09-02')).toEqual(['31 Aug in the contract', 'Live since 2 Sep']);
    expect(days(ar, live, null, '2027-09-02')).toEqual(['31 أغسطس في العقد', 'التشغيل منذ 2 سبتمبر']);
  });

  it('is go-live’s day, without a word of a contract, to whoever can’t read the clause that gives it', () => {
    expect([days(en, live, null, null, true), days(ar, live, null, null, true)]).toEqual([['Go-live 31 Aug'], ['التشغيل 31 أغسطس']]);
    expect(days(en, live, null, '2027-09-02', true)).toEqual(['Go-live 31 Aug', 'Live since 2 Sep']);
  });
});

describe('go-live, said', () => {
  it('gives every date with what it rests on', () => {
    expect(seen(goLiveSaid(en, live, asItIs))).toBe('Go-live: 31 August in the contract, 26 September if the rest goes to plan, 8 December at the pace so far.');
    expect(seen(goLiveSaid(ar, live, asItIs))).toBe('التشغيل: 31 أغسطس في العقد، و26 سبتمبر إذا سار باقي العمل وفق الخطة، و8 ديسمبر بالوتيرة الحالية.');
    expect(seen(goLiveSaid(en, live, early))).toBe('Go-live: 31 August in the contract and if the rest goes to plan, 3 November at the pace so far.');
    expect(seen(goLiveSaid(en, { on: '2027-08-31', or: '2027-09-07' }, asItIs))).toBe('Go-live: 31 August or 7 September in the contract, 26 September if the rest goes to plan, 8 December at the pace so far.');
  });

  it('says so when it is too early to forecast, and forecasts nothing once it is live', () => {
    expect(seen(goLiveSaid(en, live, { plan: null, pace: null }))).toBe('Go-live: 31 August in the contract. Too early to forecast.');
    expect(seen(goLiveSaid(ar, live, { plan: '2027-09-04', pace: null }))).toBe('التشغيل: 31 أغسطس في العقد، و4 سبتمبر إذا سار باقي العمل وفق الخطة. من المبكر توقّع الموعد.');
    expect(seen(goLiveSaid(en, live, asItIs, '2027-09-02'))).toBe('Go-live: 31 August in the contract. Live since 2 September.');
  });

  it('gives a change’s result with the late date marked, and the one a narrow drawing leaves out', () => {
    expect(seen(slipText(slipResult(en, live, early)))).toBe('31 August if the rest goes to plan, 3 November at the pace so far');
    expect(slipResult(en, live, early).map((bit) => [!!bit.strong, !!bit.late])).toEqual([[true, false], [false, false], [false, false], [true, true], [false, false]]);
    expect(seen(slipText(slipResult(en, live, early, 'plan')))).toBe('31 Aug if the rest goes to plan');
    expect(seen(slipText(slipResult(ar, live, early, 'pace')))).toBe('3 نوفمبر بالوتيرة الحالية');
    expect(seen(slipText(slipResult(ar, live, early)))).toBe('31 أغسطس إذا سار باقي العمل وفق الخطة، و3 نوفمبر بالوتيرة الحالية');
    expect([slipMoved('en', -26), slipMoved('ar', 7), slipMoved('en', 0)].map((s) => s && seen(s))).toEqual(['26 days sooner', 'أبعد بـ7 أيام', null]);
  });

  it('says each day of a change with what moved it and how it stands', () => {
    expect(slipTold(en, live, asItIs, early).map(seen)).toEqual(['31 August if the rest goes to plan, 26 days sooner, on the contract’s date', '3 November at the pace so far, 35 days sooner, 64 days late']);
    expect(slipTold(ar, live, null, early).map(seen)).toEqual(['31 أغسطس إذا سار باقي العمل وفق الخطة، في موعد العقد', '3 نوفمبر بالوتيرة الحالية، متأخر 64 يومًا']);
  });

  it('says what a change moves in the order each language asks for', () => {
    expect(slipMoves('en', { by: '14 days later', what: 'production environment ready' })).toEqual([{ words: '14 days later', strong: true }, { words: ' production environment ready' }]);
    expect(slipText(slipMoves('ar', { by: 'أبعد بـ14 يومًا', what: 'جاهزية بيئة الإنتاج' }))).toBe('جاهزية بيئة الإنتاج أبعد بـ14 يومًا');
  });

  it('counts the dates it leaves for the list', () => {
    expect([1, 5].map((n) => slipMore('en', n).words)).toEqual(['1 more contract date', '5 more contract dates']);
    expect(slipMore('en', 5).said).toBe('5 more contract dates, show as a list');
    expect([1, 2, 3, 11, 100].map((n) => seen(slipMore('ar', n).words))).toEqual(['موعد آخر في العقد', 'موعدان آخران في العقد', '3 مواعيد أخرى في العقد', '11 موعدًا آخر في العقد', '100 موعد آخر في العقد']);
  });

  it('gives a changed day by what the change did, then the day, then how it stands to the contract', () => {
    const cell = (...[was, on]: [string | null, string]) => {
      const { moved, date, against } = slipChanged(en, live, was, on);
      return [moved && seen(moved), seen(date), seen(against.words), !!against.late];
    };
    expect(cell('2027-09-26', '2027-08-31')).toEqual(['26 days sooner', '31 August', 'on the contract’s date', false]);
    expect(cell('2027-12-08', '2027-12-15')).toEqual(['7 days later', '15 December', '106 days late', true]);
    expect(cell('2027-09-26', '2027-09-26')).toEqual([null, '26 September', '26 days late', true]);
    expect(cell(null, '2027-08-24')).toEqual([null, '24 August', '7 days early', false]);
    expect(seen(slipChanged(en, { on: '2027-08-31', or: '2027-09-07' }, null, '2027-08-31').against.words)).toBe('meets both dates');
    // The working day before a day off is in time, and is not the contract's date.
    expect(seen(slipChanged(en, { on: '2027-05-13', off: { on: '2027-05-15', by: '2027-05-13', holiday: false } }, null, '2027-05-13').against.words)).toBe('on its date');
  });

  it('keeps each day whole, and lets two days of different months stand on two lines', () => {
    expect(slipDue(en, { on: '2027-06-15', or: '2027-06-22' })).toBe('15\u00A0or\u00A022\u00A0June');
    expect(slipDue(en, { on: '2027-08-31', or: '2027-09-14' })).toBe('31\u00A0August or 14\u00A0September');
  });

  it('parts a landing between its date and its count, and nowhere else', () => {
    for (const at of [en, ar]) expect(slipText(slipLanded(at, '2027-04-13', { on: '2027-03-07' })).match(/ /g)).toHaveLength(1);
  });

  it('reddens go-live’s own date and only the lateness of the others', () => {
    expect(slipLanded(en, '2027-04-13', { on: '2027-03-07' }).map((bit) => [seen(bit.words), !!bit.late])).toEqual([['13 Apr', false], [' 37 days late', true]]);
    expect(slipLanded(en, '2027-12-08', live, true).map((bit) => !!bit.late)).toEqual([true, true]);
    expect(slipLanded(en, '2027-08-24', live, true).some((bit) => bit.late)).toBe(false);
  });

  it('never says that go-live doesn’t wait for a date with room', () => {
    expect(slipRoomSaid('en', 'Production environment ready', 119, true)).toBe('Production environment ready: go-live waits for it, and it has room before go-live. It moves too.');
    expect(slipRoomSaid('en', 'Production environment ready', -4, false)).toBe('Production environment ready: go-live waits for it.');
    // The one that comes first is the date, not go-live.
    expect(slipRoomSaid('ar', 'جاهزية بيئة الإنتاج', 119, false)).toBe('جاهزية بيئة الإنتاج: ينتظره التشغيل، وهو يسبق التشغيل بمدة كافية.');
  });
});

describe('the post, said', () => {
  const time: PostLane = { kind: 'time', start: '2027-01-10', today: '2027-03-10', due: live, lands: asItIs };
  const money: PostLane = { kind: 'money', currency: 'SAR', digits: 2, budget: '360000000', spent: '40650000', spentTo: '2027-02-28', lands: { plan: '363210000', pace: '390865385' } };
  const work: PostLane = { kind: 'work', currency: 'SAR', digits: 2, whole: '360000000', done: '37440000' };
  const read = (locale: 'en' | 'ar', lane: PostLane) => {
    const l = postLaneWords(locale, lane);
    return [l.promise, l.large.words, slipText(l.says), slipText(l.also), l.used].map(seen);
  };

  it('gives time, money and work as the design does', () => {
    expect(read('en', time)).toEqual(['31 August', '8 December', '99 days late at the pace so far', '26 September, 26 days late if the rest goes to plan', '25% used']);
    expect(read('en', money)).toEqual(['SAR 3.6M', 'SAR 3.91M', 'SAR 308,654 over if costs carry on', 'SAR 3.63M, 32,100 over if the rest is on budget', '11% · SAR 406,500 spent to 28 February']);
    expect(read('en', work)).toEqual(['All of it', '10% done', 'counted at its budget', '', 'SAR 374,400 worth']);
    expect(read('ar', money)).toEqual(['3.6 مليون ريال', '3.91 مليون ريال', 'تجاوز بمبلغ 308,654 ريالًا إذا استمرت التكاليف هكذا', '3.63 مليون ريال، تجاوز بمبلغ 32,100 إذا التزم باقي العمل بالميزانية', '11% · صُرف 406,500 ريال حتى 28 فبراير']);
  });

  it('lets a large sum part before its currency and nowhere else, for large text on a phone', () => {
    expect(postLaneWords('ar', money).large.words).toBe('3.91\u00A0مليون ريال');
    expect(postLaneWords('en', money).large.words).toBe('SAR\u00A03.91M');
  });

  it('says as much on a good day, and none of it is late', () => {
    const good = postLaneWords('en', { ...money, lands: { plan: '359311000', pace: '354000000' } });
    expect([good.large.words, slipText(good.says)].map(seen)).toEqual(['SAR 3.54M', 'SAR 60,000 under if costs carry on']);
    expect([good.large, ...good.says, ...good.also].some((bit) => bit.late)).toBe(false);
    expect(seen(slipText(postLaneWords('en', { ...time, lands: { plan: '2027-08-22', pace: '2027-08-24' } }).says))).toBe('7 days early at the pace so far');
  });

  it('never writes two sums that differ alike', () => {
    expect(seen(slipLargeSum('en', '360200000', 2, 'SAR', '360000000'))).toBe('SAR 3,602,000');
    expect(seen(slipLargeSum('en', '360000000', 2, 'SAR', '360000000'))).toBe('SAR 3.6M');
    expect(seen(slipLargeSum('en', '64000000', 2, 'SAR'))).toBe('SAR 640,000');
  });

  it('has no forecast on the first day, and says when it starts', () => {
    const first = postLaneWords('en', { ...time, today: '2027-01-11', lands: { plan: null, pace: null } });
    expect([first.large.words, slipText(first.says), first.used].map(seen)).toEqual(['No forecast yet', 'it starts after four weeks of work', '1 day used of 233']);
  });

  it('gives go-live no day while no work leads to it, and says that in place of its being too early', () => {
    const none = { plan: null, pace: null, unlinked: true };
    const [, , says, also] = read('en', { ...time, lands: none });
    expect([says, also, read('ar', { ...time, lands: none })[2]]).toEqual(['no work leads to go-live yet', '', 'لا عمل يوصل إلى التشغيل بعد']);
    expect([slipNoDay('en', none), slipNoDay('en', { unlinked: false }), slipFixed('en', none), slipFixed('en', none, none), slipFixed('en', none, {}), slipFixed('en', {})]).toEqual([slipEn.unlinked, slipEn.tooEarly, slipEn.fixedUnlinked, slipEn.fixedUnlinked, slipEn.cutOff, slipEn.fixed]);
  });

  it('counts riyals as Arabic does, and keeps the percent sign on the figure’s right', () => {
    expect([slipSum('ar', '500', 2, 'SAR'), slipSum('ar', '1100', 2, 'SAR'), slipSum('ar', '6000000', 2, 'SAR'), slipSum('ar', '1000', 2, 'USD')].map(seen)).toEqual(['5 ريالات', '11 ريالًا', '60,000 ريال', '10 دولارات أمريكية']);
    expect([slipShare('ar', 0.253), slipShare('en', 0.998)]).toEqual(['\u206625%\u2069', '99%']);
    // Nor what is under a limit up to the limit: a sentence that waits for 5% would say that it is at 5%.
    expect([0.0499, 0.045, 0.05, 0.051].map((share) => slipShare('en', share, 0.05))).toEqual(['4%', '4%', '5%', '5%']);
  });

  it('names what it measures', () => {
    expect(postSaid('en', [time, money, work])).toBe('Time, money and work against what we promised.');
    expect(postSaid('en', [time])).toBe('Time against what we promised.');
    expect(postSaid('ar', [time, money])).toBe('ما التزمنا به، وموقع الوقت والمال منه.');
  });

  it('is heard a whole lane at a time', () => {
    const heard = (locale: 'en' | 'ar', lane: PostLane) => seen(postLaneSaid(locale, postLaneWords(locale, lane)));
    expect(heard('en', time)).toBe('Time. What we promised: 31 August. 25% used. 8 December, 99 days late at the pace so far. 26 September, 26 days late if the rest goes to plan.');
    expect(heard('ar', work)).toBe('العمل. ما التزمنا به: كله. بقيمة 374,400 ريال. اكتمل 10%، محسوبًا بميزانيته.');
  });
});

describe('a day the app worked out, on a drawing and in its list', () => {
  it('is the earliest where it rests on the plan, stands at the pace so far where it rests on that, and is never called expected', () => {
    const [english, arabic] = [slipEn.list, slipAr.list];
    expect([english.plan, arabic.plan]).toEqual(['The earliest day of each, if the rest goes to plan.', 'أقرب موعد لكل منها إذا سار باقي العمل وفق الخطة.']);
    expect([english.pace, arabic.pace]).toEqual(['Where each one lands at the pace so far.', 'موعد كل منها بالوتيرة الحالية.']);
    expect([partsWords('en').key.lands, partsWords('ar').key.lands]).toEqual(['Earliest', 'أقرب موعد']);
    for (const words of [english, arabic, partsWords('en').key, partsWords('ar').key]) expect(JSON.stringify(words)).not.toMatch(/expected|متوق/i);
  });
});
