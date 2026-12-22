import { describe, expect, it } from 'vitest';
import { Holding, originsOf } from './cardWords';

const NOBODY = new Holding([]);
/** Where the word at the end of a text comes from, given the card's own message and another one. */
const lastIn = (text: string, own: Holding, others: Holding[], away = NOBODY) => originsOf(text, own, others, away).at(-1)!.origin;
const lastOf = (text: string, own: string, other: string | null, away: string[] = []) => lastIn(text, new Holding([own]), other === null ? [] : [new Holding([other])], new Holding([], away));
const THEIRS = { from: [0] };

describe('a name in another message is never the card’s own word', () => {
  const VERBS = (
    'أسلم أكمل أساعد أصلح أحسن أحسم أوصل أزيد أعدل أراجع أرسل أكتب أعد أجهز أنشئ أضيف أقدم أحفظ أقرأ أعرض أشرح أوفر أجمع أطبع أنشر أسجل أتابع أنسق أصحح أعالج أحل أحدث أغير أستبدل أزيل أنقل أرفع أشغل ' +
    'أختبر أفحص أحجز أترجم أرتب أنظم أبعث أستلم أعتمد أستكمل أنهي أنفذ أبدأ أسعد أنصر أفتح أفرح أحمد أشكر أكرم أجمل أعرف أعلم أمل أنور'
  ).split(' ');
  const NAMES = (
    'إسلام سلام سالم سليم سليمان كمال كامل سعاد سعد سعيد مساعد صلاح صالح إحسان حسن حسين حسام حسان محسن وصال زياد زيد يزيد مزيد عادل عدل نسرين إيمان أمين أمان أمل آمال نور منير نورة ' +
    'جمال جميل جمعة جهاد عماد رشاد مراد فؤاد إياد نضال جلال بلال هلال طلال كريم أكرم مكرم حمد حامد محمود محمد أحمد شكري فتحي فتوح نصر ناصر منتصر معتز معتصم عمر عامر عمار تامر فريد وليد وسام بسام باسم قاسم ' +
    'علي علا علاء آية هدى مها منى ندى هناء سناء وفاء رجاء شيماء إلهام ابتسام انتصار اعتدال اعتماد إنعام سهام وئام مرام رعد وعد عهد معين ثاني رفعت طلعت حازم حاتم كاتب صاحب رامي سامي هاني غسان مروان عثمان'
  ).split(' ');

  it('in Arabic, whatever the writer’s own verb is called when it is done, however the name is joined to what stands before it', () => {
    const passed: string[] = [];
    // Ten verbs a message: a name that passes by one of them passes by the message.
    const tens = VERBS.flatMap((_, i) => (i % 10 === 0 ? [VERBS.slice(i, i + 10)] : []));
    const owns = tens.flatMap((verbs) => [verbs.map((v) => `س${v} التقرير يوم الخميس.`), verbs.map((v) => `${v} التقرير يوم الخميس.`), ['السلام عليكم.', ...verbs.map((v) => `${v}ه غدًا، حسنًا.`)]]).map((said) => ({ words: said.join(' '), holds: new Holding([said.join(' ')]) }));
    for (const name of NAMES)
      for (const words of [`${name} في إجازة ولن يعمل معنا بعد الآن.`, `من يأخذ التقرير، فالعمل كان ل${name}؟`]) {
        const other = new Holding([words]);
        // «أحمد» is "I praise" too: written so in the card's own message, it is that message's word.
        for (const own of owns) if (!own.words.split(' ').includes(name) && lastIn(`التقرير عن ${name}`, own.holds, [other]) === 'own') passed.push(`${name}, ${own.words} ${words}`);
      }
    expect(passed).toEqual([]);
  });

  it('in English, a word of the grammar or of the work included: with a capital where nothing calls for one, or opening the sentence', () => {
    const own = 'As I said, I will hand over what I saw, mark the list and post it by the day after, may it rose.';
    for (const name of ['Said', 'Will', 'May', 'Day', 'Hand', 'Saw', 'Mark', 'Post', 'Rose']) {
      for (const other of [`${name} will not work on the list any more.`, `HR told ${name} today.`]) {
        expect([name, other, lastOf(`Take over the list from ${name}`, own, other)]).toEqual([name, other, THEIRS]);
        const opening = originsOf(`${name} hands over the list`, new Holding([own]), [new Holding([other])], NOBODY)[0]!.origin;
        expect([name, other, opening]).toEqual([name, other, THEIRS]);
      }
      // Typed without its capital, it is still theirs where Deputy gives it one.
      if (!['Will', 'May', 'Day', 'Hand', 'Saw', 'Post'].includes(name)) expect([name, lastOf(`Take over the list from ${name}`, own, `${name.toLowerCase()} is off sick`)]).toEqual([name, THEIRS]);
    }
  });

  it('nor is the name of a person who is not on the card, though no message says it', () => {
    expect(lastOf('تسليم التقرير عن إسلام', 'سأسلم التقرير.', null, ['إسلام حداد'])).toBe('nowhere');
    expect(lastOf('Take the list from Mark', 'I will mark the list.', null, ['Mark Haddad'])).toBe('nowhere');
    expect(lastOf('تسليم التقرير عن إسلام', 'سأسلم التقرير.', null)).toBe('own');
  });
});

describe('the card’s own words', () => {
  const own = (text: string, said: string, other = 'لا شيء.', names: string[] = []) =>
    originsOf(text, new Holding([said], names), [new Holding([other])], NOBODY).flatMap(({ word, origin }) => (origin === 'own' ? [] : [word.raw]));

  it('are known in the forms a title gives them, in English and Arabic', () => {
    for (const [title, said] of [
      ['Test the renewed screens', 'I will run the tests on the screen we renew.'],
      ['Approve the migration', 'We migrate it, I approve.'],
      ['تعديل التقرير وفق الملاحظات', 'سأعدّل التقرير حسب ملاحظاتكم.'],
      ['ما الطريقة المعتمدة؟', 'خلاص، نعتمدها.'],
      ['نقل قائمة المرضى', 'أنقل القائمة، فالمرضى ينتظرون.'],
      ['مراجعة الحساب', 'سأراجع حسابي.'],
    ] as const)
      expect([title, own(title, said)]).toEqual([title, []]);
  });

  it('are the names of who said them, in either alphabet, and no one else’s', () => {
    const names = ['Yousef Karim', 'Hana Aziz', 'Layla Haddad', 'Tariq Habib'];
    for (const name of ['يوسف', 'هناء', 'ليلى', 'طارق حداد']) expect([name, own(`يلتزم ${name} بذلك`, 'سأفعل.', undefined, names)]).toEqual([name, []]);
    expect(own('Yousef commits to it', 'سأفعل.', undefined, ['يوسف كريم'])).toEqual([]);
    expect(own('يلتزم سامر بذلك', 'سأفعل.', undefined, names)).toEqual(['سامر']);
    // Another message's «سعد» is no way of writing "Said", who is on the card.
    expect(own('بدلًا من سعد', 'سأفعل بدلًا منه.', 'سعد اعتذر.', ['Said Omar'])).toEqual(['سعد']);
  });

  it('are not given away for a plain word, or one in another form, that another message happens to use', () => {
    expect(own('Send the list and say when it is ready', 'I will do the lists.', 'Send me the day when it is ready, and say so.')).toEqual([]);
    expect(own('إرسال القائمة والرد على الطلب', 'سأرسل القائمة.', 'هل وصل الرد على الطلب؟ إرسال القائمة متأخر.')).toEqual([]);
  });
});
