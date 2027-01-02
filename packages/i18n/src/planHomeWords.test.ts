import { describe, expect, it } from 'vitest';
import { ISOLATE_END, ISOLATE_START } from './format';
import { planHomeWords, type PlanFactForWords } from './planHomeWords';

const plain = (text: string | null | undefined) => (text ?? '').replaceAll(ISOLATE_START, '').replaceAll(ISOLATE_END, '').replaceAll('\u00a0', ' ').replaceAll('\u2060', '');
const TODAY = '2027-03-10';
const en = planHomeWords('en', TODAY);
const ar = planHomeWords('ar', TODAY);
const both = (say: (w: typeof en) => string | null | undefined) => [plain(say(en)), plain(say(ar))];
const facts = (of: PlanFactForWords) => both((w) => w.fact(of));

describe('where go-live stands', () => {
  it('gives no date without what it rests on', () => {
    expect(both((w) => w.title({ is: 'pace', on: '2027-12-08' }))).toEqual(['At the pace so far, go-live lands on 8 December', 'بالوتيرة الحالية، موعد التشغيل 8 ديسمبر']);
    expect(both((w) => w.title({ is: 'plan', on: '2027-09-26' }))).toEqual(['If the rest goes to plan, go-live lands on 26 September', 'إذا سار باقي العمل وفق الخطة، فموعد التشغيل 26 سبتمبر']);
    expect(both((w) => w.title({ is: 'asked', on: '2027-08-31' }))).toEqual(['The contract asks for go-live on 31 August', 'موعد التشغيل في العقد 31 أغسطس']);
    expect(both((w) => w.title({ is: 'pace', on: '2028-01-08', tried: true }))).toEqual(['In the plan as it is, go-live lands on 8 January 2028 at the pace so far', 'في الخطة كما هي، موعد التشغيل بالوتيرة الحالية 8 يناير 2028']);
  });

  it('says the day the contract gives where that is a day off, with the working day before it', () => {
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    expect(both((w) => w.title({ is: 'asked', on: off.by, off }))).toEqual(['The contract asks for go-live on 15 May (a Saturday, so by 13 May)', 'موعد التشغيل في العقد 15 مايو (يوم السبت، أي بحلول 13 مايو)']);
    expect(both((w) => w.against(0, 'plan', true).words)).toEqual(['In time for the contract’s date if the rest goes to plan', 'يلحق بموعد العقد إذا سار باقي العمل وفق الخطة']);
    expect(plain(en.under({ due: { on: off.by, off }, plan: '2027-06-01', title: { is: 'plan', on: '2027-06-01' } }))).toBe('The contract asks for 15 May (a Saturday, so by 13 May).');
  });

  it('says the contract under it, and the plan where the title says the pace', () => {
    const due = { on: '2027-08-31' };
    expect(both((w) => w.under({ due, plan: '2027-09-26', title: { is: 'pace', on: '2027-12-08' } }))).toEqual([
      'The contract asks for 31 August. If the rest goes to plan, it is 26 September.',
      'موعده في العقد 31 أغسطس. وإذا سار باقي العمل وفق الخطة، فموعده 26 سبتمبر.',
    ]);
    expect(both((w) => w.under({ due, plan: '2027-09-26', title: { is: 'pace', on: '2027-12-08' }, days: true }))).toEqual([
      'The contract asks for 31 August. If the rest goes to plan, it is 26 September, 26 days late.',
      'موعده في العقد 31 أغسطس. وإذا سار باقي العمل وفق الخطة، فموعده 26 سبتمبر، متأخر 26 يومًا.',
    ]);
    expect(plain(en.under({ due, plan: '2027-12-08', title: { is: 'pace', on: '2027-12-08' } }))).toBe('The contract asks for 31 August. It is the same day if the rest goes to plan.');
    expect(plain(en.under({ due: { on: '2027-08-31', or: '2027-09-07' }, plan: '2027-09-26', title: { is: 'plan', on: '2027-09-26' } }))).toBe('The contract asks for 31 August or 7 September.');
    expect(en.under({ due, plan: null, title: { is: 'asked', on: '2027-08-31' } })).toBe('');
  });

  it('counts the days on either side of the contract, and none on its day', () => {
    const line = (w: typeof en, n: number, basis: 'pace' | 'plan') => [w.against(n, basis).figure, w.against(n, basis).words].filter(Boolean).join(' ');
    expect([line(en, 99, 'pace'), line(en, 1, 'plan'), line(en, -4, 'pace'), line(en, 0, 'pace')]).toEqual(['99 days late at the pace so far', '1 day late if the rest goes to plan', '4 days early at the pace so far', 'On the contract’s date at the pace so far']);
    expect([line(ar, 99, 'pace'), line(ar, 5, 'plan'), line(ar, -4, 'pace')]).toEqual(['99 يومًا من التأخير بالوتيرة الحالية', '5 أيام تأخير إذا سار باقي العمل وفق الخطة', '4 أيام قبل الموعد بالوتيرة الحالية']);
    expect([en.wentLive(null), en.wentLive(0)?.words, en.wentLive(28)?.words, en.wentLive(-1)?.words]).toEqual([null, 'On its contract date', 'days after its contract date', 'day before its contract date']);
  });
});

describe('what a change does', () => {
  it('says what else moves while go-live stays', () => {
    const say = (w: typeof en, beside: Parameters<typeof en.moves>[0]) => Object.values(w.moves(beside)).map(plain).join(' | ');
    expect([say(en, { is: 'lands', days: 14, name: 'Production environment ready' }), say(en, { is: 'late', fewer: 1 }), say(en, { is: 'late', fewer: -3 })]).toEqual(['14 days later | Production environment ready', '1 fewer | lands after its due date', '3 more | land after their due dates']);
    expect([say(ar, { is: 'late', fewer: 1 }), say(ar, { is: 'late', fewer: 2 }), say(ar, { is: 'late', fewer: -4 })]).toEqual(['أقل بالتزام واحد | يتجاوز موعده', 'أقل بالتزامين | يتجاوزان موعديهما', 'أكثر بـ4 التزامات | تتجاوز مواعيدها']);
  });

  it('says the rest of it in short sentences, or nothing', () => {
    expect(plain(en.does({ missed: -3, back: 5, moved: 1, deferred: [] }))).toBe('3 fewer contract dates are missed. 5 commitments are back on their dates. 1 task gets other dates.');
    expect(plain(en.does({ missed: 0, back: 0, moved: 0, deferred: ['Build secure messaging'] }))).toBe('Moving Build secure messaging to after go-live needs a change request.');
    expect(plain(ar.does({ missed: 1, back: 2, moved: 12, deferred: [] }))).toBe('يزيد ما يفوت من مواعيد العقد بموعد واحد. يعود التزامان إلى موعديهما. تتغيّر مواعيد 12 مهمة.');
    expect(en.does({ missed: 0, back: 0, moved: 0, deferred: [] })).toBeNull();
  });
});

describe('the one thing to know about a page', () => {
  it('counts what is there and what of it is missing', () => {
    expect(facts({ is: 'tasks', all: 28, done: 4, late: 5 })).toEqual(['28 tasks, 4 done, 5 past their planned finish', '28 مهمة: أُنجزت 4، و5 تجاوزت موعد انتهائها المخطط']);
    expect(facts({ is: 'tasks', all: 3, done: 0, late: 0 })).toEqual(['3 tasks', '3 مهام']);
    expect(facts({ is: 'toDate', n: 13 })).toEqual(['13 dates to set', '13 موعدًا ينتظر التحديد']);
    expect(facts({ is: 'attention', n: 5, of: 6 })).toEqual(['5 of 6 need attention', '5 من 6 بحاجة إلى انتباه']);
    expect(facts({ is: 'team', people: 11, parties: 3 })).toEqual(['11 people in 3 parties', '11 شخصًا في 3 أطراف']);
  });

  it('says how the plans stand', () => {
    expect(facts({ is: 'unwritten', n: 7 })).toEqual(['7 plans not written yet', '7 خطط لم تُكتب بعد']);
    expect(facts({ is: 'unapproved', n: 2 })).toEqual(['2 plans not approved yet', 'خطتان لم تُعتمدا بعد']);
    expect(facts({ is: 'readable', n: 1 })).toEqual(['1 plan you can read', 'خطة واحدة متاحة للقراءة']);
    expect(facts({ is: 'plansWait' })).toEqual(['The plans wait for the contract', 'تنتظر الخطط قراءة العقد']);
    expect(facts({ is: 'plansApproved' })).toEqual(['Every plan is approved', 'الخطط كلها معتمدة']);
  });

  it('says for whom no message is planned in the order of the page’s own head', () => {
    expect(facts({ is: 'unreached', n: 1 })).toEqual(['No message planned for 1 party', 'لا رسالة مخططة لطرف واحد']);
    expect(facts({ is: 'unreached', n: 3 })).toEqual(['No message planned for 3 parties', 'لا رسالة مخططة لـ3 أطراف']);
  });

  it('says what the gaps are of where no heading does', () => {
    expect(both((w) => w.gaps(15))).toEqual(['15 gaps', '15 فجوة']);
    expect(both((w) => w.gaps(15, true))).toEqual(['15 gaps in the plan', '15 فجوة في الخطة']);
    expect(both((w) => w.gaps(0, true))).toEqual(['No gaps in the plan', 'لا فجوات في الخطة']);
  });

  it('names the files the contract waits for while they are few', () => {
    expect(facts({ is: 'missing', names: ['Annex A'] })).toEqual(['Annex A is missing', 'Annex A مفقود']);
    expect(plain(en.fact({ is: 'missing', names: ['Annex A', 'Annex C'] }))).toBe('Annex A and Annex C are missing');
    expect(facts({ is: 'missing', names: ['A', 'B', 'C'] })).toEqual(['3 files it names are missing', '3 ملفات يذكرها العقد مفقودة']);
  });

  it('gives money with what it rests on', () => {
    expect(facts({ is: 'over', minor: '30865385', digits: 2, currency: 'SAR' })).toEqual(['SAR 308,654 over, at the cost so far', 'تجاوز 308,654 ريالًا بمعدل الإنفاق الحالي']);
  });

  it('says how much of a rehearsal is answered', () => {
    expect(facts({ is: 'ways', n: 4, open: 4 })).toEqual(['4 ways to fail, none answered', '4 طرق للتعثّر لم يُجب عن أي منها']);
    expect(facts({ is: 'ways', n: 4, open: 1 })).toEqual(['4 ways to fail, 1 not answered yet', '4 طرق للتعثّر، بقي منها 1 بلا إجابة']);
    expect(facts({ is: 'ways', n: 4, open: 0 })).toEqual(['4 ways to fail, all answered', '4 طرق للتعثّر، أُجيب عنها كلها']);
    expect(plain(en.fact({ is: 'ways', n: 1, open: 1 }))).toBe('1 way to fail, not answered yet');
    expect([plain(en.fact({ is: 'ways', n: 4, open: 1 }, true)), plain(ar.fact({ is: 'ways', n: 2, open: 2 }, true))]).toEqual(['4 ways, 1 not answered yet', 'طريقتان لم يُجب عنهما']);
  });
});
