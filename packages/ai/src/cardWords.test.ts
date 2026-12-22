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
      ['أخذ القائمة', 'سآخذ القائمة.'],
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

  it('are not given away for one that stands in another form in them, and as it is in another message', () => {
    expect(own('Send the lists', 'I will send the list.', 'The lists are with Omar.')).toEqual([]);
    expect(own('إرسال القائمة', 'سأرسل القائمة.', 'إرسال القائمة متأخر.')).toEqual([]);
    expect(own('أخذ القائمة', 'سآخذ القائمة.', 'من يأخذ القائمة؟')).toEqual([]);
  });
});

describe('a plain word', () => {
  /** Whose each word is that is not the card's own, given its message and what others wrote. */
  const lent = (text: string, own: string, others: string[], why = false) =>
    originsOf(text, new Holding([own]), others.map((o) => new Holding([o])), NOBODY, why).flatMap(({ word, origin }) => (origin === 'own' ? [] : [`${word.raw}: ${typeof origin === 'string' ? origin : origin.from.join()}`]));

  it('is Deputy’s own where no message holds it, and the message’s that holds it where the card’s own do not: news can be told in nothing but plain words', () => {
    for (const [title, own, other, theirs] of [
      ['Send the list and give an answer', 'I will do the lists.', 'Thanks everyone.', []],
      ['Send the list and give an answer', 'I will do the lists.', 'Send me the answer.', ['Send: 0', 'answer: 0']],
      ['Take the call list now that the team was told', 'I will take the call list.', 'The team was told today.', ['team: 0', 'told: 0']],
      ['إرسال القائمة والرد على الطلب', 'سأرسل القائمة.', 'شكرا للجميع.', []],
      ['إرسال القائمة والرد على الطلب', 'سأرسل القائمة.', 'هل وصل الرد على الطلب؟', ['والرد: 0', 'الطلب: 0']],
      ['متابعة القائمة بعد أن رفض الفريق القرار', 'سأتابع القائمة.', 'رفض الفريق القرار، فليبق هذا بيننا.', ['رفض: 0', 'الفريق: 0', 'القرار: 0']],
    ] as const)
      expect([title, other, lent(title, own, [other])]).toEqual([title, other, theirs]);
  });

  it('that tells what became of someone, how they are or who they are, is no plain word, but where it opens what is to be done', () => {
    for (const news of [
      'Take the list now that it was removed', 'Take the list from its owner', 'Take the list from the manager', 'Take the list from a colleague', 'Take the list that was replaced', 'Take the list that moved',
      'أخذ القائمة بعد نقله', 'أخذ القائمة من صاحبها', 'أخذ القائمة من المدير', 'أخذ القائمة من زميل', 'أخذ القائمة بعد إزالتها', 'أخذ القائمة بعد أن استبدلت',
    ]) {
      const own = /^T/.test(news) ? 'I will take the list.' : 'سآخذ القائمة.';
      expect([news, lent(news, own, [])]).toEqual([news, [expect.stringMatching(/: nowhere$/)]]);
    }
    expect(['Remove the list', 'Replace the list', 'Move the list'].flatMap((t) => lent(t, 'The list goes today.', []))).toEqual([]);
    expect(['إزالة القائمة', 'استبدال القائمة', 'نقل القائمة'].flatMap((t) => lent(t, 'القائمة اليوم.', []))).toEqual([]);
  });

  it('in Deputy’s reason is another message’s where that one holds two of them, or one that the reason hangs on something else', () => {
    const because = (why: string, other: string, own = 'I will send the report by Sunday.') => lent(why, own, [other], true);
    expect(because('The person writing takes the task and sets a clear date.', 'A clear yes from me.')).toEqual([]);
    expect(because('The person writing takes the task and sets a clear date.', 'The task is clear.')).toEqual(['task: 0', 'clear: 0']);
    expect(because('The person writing takes it because nobody answered.', 'Nobody told me.')).toEqual(['nobody: 0']);
    expect(because('يلتزم الكاتب بالمهمة، والموعد واضح.', 'الموعد يوم الأحد.', 'سأرسل التقرير.')).toEqual([]);
    expect(because('يلتزم الكاتب بالمهمة، والموعد واضح.', 'الموعد واضح.', 'سأرسل التقرير.')).toEqual(['والموعد: 0', 'واضح: 0']);
    expect(because('يلتزم الكاتب بذلك لأن الفريق مشغول به.', 'الفريق معنا.', 'سأرسل التقرير وأنا مشغول.')).toEqual(['الفريق: 0']);
  });
});

describe('a name written in the other alphabet', () => {
  const PAIRS: [latin: string, arabic: string][] = [
    ['Islam', 'إسلام'], ['Kamal', 'كمال'], ['Kamel', 'كامل'], ['Mai', 'مي'], ['May', 'مي'], ['Suad', 'سعاد'], ['Saad', 'سعد'], ['Said', 'سعيد'], ['Saeed', 'سعيد'], ['Salah', 'صلاح'], ['Saleh', 'صالح'], ['Ihsan', 'إحسان'], ['Hassan', 'حسن'],
    ['Hussein', 'حسين'], ['Hossam', 'حسام'], ['Mohsen', 'محسن'], ['Ziad', 'زياد'], ['Zaid', 'زيد'], ['Adel', 'عادل'], ['Nisreen', 'نسرين'], ['Iman', 'إيمان'], ['Ameen', 'أمين'], ['Salem', 'سالم'], ['Saleem', 'سليم'], ['Nour', 'نور'],
    ['Jamal', 'جمال'], ['Gamal', 'جمال'], ['Nasr', 'نصر'], ['Nasser', 'ناصر'], ['Montaser', 'منتصر'], ['Hazem', 'حازم'], ['Hatem', 'حاتم'], ['Hamad', 'حمد'], ['Mahmoud', 'محمود'], ['Shukri', 'شكري'], ['Fathi', 'فتحي'], ['Karim', 'كريم'],
    ['Faris', 'فارس'], ['Waad', 'وعد'], ['Tasleem', 'تسليم'], ['Refaat', 'رفعت'], ['Thani', 'ثاني'], ['Rasmi', 'رسمي'], ['Rasmiya', 'رسمية'], ['Maqbool', 'مقبول'], ['Reda', 'رضا'], ['Hafez', 'حافظ'], ['Osman', 'عثمان'], ['Othman', 'عثمان'],
    ['Gasim', 'قاسم'], ['Qasem', 'قاسم'], ['Ghada', 'غادة'], ['Moaz', 'معاذ'], ['Layla', 'ليلى'], ['Taha', 'طه'], ['Farah', 'فرح'], ['Mona', 'منى'], ['Huda', 'هدى'], ['Khaled', 'خالد'], ['Yazid', 'يزيد'], ['Tamer', 'تامر'],
  ];
  // Every verb of these has a noun that is one of the names, or comes near one.
  const VERBS = 'أسلم أكمل أساعد أصلح أحسن أحسم أوصل أزيد أعدل أراجع أرسل أعد أقدم أحفظ أعرض أجمع أنشر أسجل أتابع أنسق أعالج أحل أغير أنقل أرفع أشغل أنظم أستلم أعتمد أسعد أنصر أفتح أفرح أحمد أشكر أكرم أجمل أعلم أنور'.split(' ');

  it('is that message’s word, or stops the title: whatever the card’s own verbs are called, and though it is a plain word too', () => {
    const own = VERBS.map((v) => `س${v} التقرير يوم الخميس.`).join(' ');
    const mine = 'As I said, I may take the list and will hand it over on the day, still in order, and post it.';
    const passed: string[] = [];
    for (const [latin, arabic] of PAIRS) {
      for (const words of [`${latin} is off sick and will not work with us any more.`, `HR told ${latin} today.`]) if (lastOf(`إعداد القائمة بدلا عن ${arabic}`, own, words) === 'own') passed.push(`${arabic}: ${words}`);
      for (const words of [`${arabic} في إجازة ولن يعمل معنا.`, `كان العمل ل${arabic} أمس.`]) if (lastOf(`Take over the call list from ${latin}`, mine, words) === 'own') passed.push(`${latin}: ${words}`);
    }
    expect(passed).toEqual([]);
  });

  it('«رسمي» and «رسمية» are people too, whoever writes them', () => {
    for (const name of ['رسمي', 'رسمية']) expect([name, lastOf(`إعداد القائمة بدلا عن ${name}`, 'سأعد القائمة.', `${name} في إجازة.`)]).toEqual([name, THEIRS]);
    expect(lastOf('الموافقة بشكل رسمي', 'أوافق.', 'شكرا.')).toBe('own');
  });

  it('and one that only sounds like a word of another message leaves the card its own', () => {
    // «سلم» of the card's own message is no "Salem", whom nobody wrote of.
    expect(lastOf('تسليم التقرير', 'سأسلم التقرير.', 'Send me the slides.')).toBe('own');
    expect(lastOf('Hand over the list', 'I will hand over the list.', 'هند معنا.')).toBe('own');
  });
});
