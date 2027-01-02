import { describe, expect, it } from 'vitest';
import { asHeading, detailLine, direction, formatAmountMinor, formatDate, formatTime, interpolate, isolate, lineDirection, pluralise, splitIsolates, textDirection } from './format';
import { arabicMillions, formatMoney, formatMoneyMinor } from './moneyFormat';
import { budgetSentence, changeSentence, codeOptionText, decisionQuestion, decisionSentence } from './moneyWords';

describe('formatting', () => {
  it('says the time of day in 24 hours in both languages', () => {
    expect([formatTime('en', '2027-03-10T18:40:00Z', 'Asia/Riyadh'), formatTime('ar', '2027-03-10T18:40:00Z', 'Asia/Riyadh'), formatTime('ar', new Date('2027-03-09T21:05:00Z'), 'Asia/Riyadh')]).toEqual(['21:40', '21:40', '00:05']);
  });

  it('sets direction by language', () => {
    expect(direction('ar')).toBe('rtl');
    expect(direction('en')).toBe('ltr');
  });

  it('gives every short month three letters in English, September as "Sep" beside "Aug"', () => {
    expect(formatDate('en', '2027-09-26', 'short')).toBe('26 Sep');
    expect(formatDate('en', '2027-09-26', 'medium')).toBe('26 Sep 2027');
    expect(formatDate('en', '2027-09-01', 'month')).toBe('Sep');
    expect(formatDate('en', '2027-09-26', 'long')).toBe('26 September 2027');
  });

  it('uses Western digits and the Gregorian calendar in Arabic', () => {
    const ar = formatDate('ar', '2027-08-31', 'long');
    expect(ar).toMatch(/31/);
    expect(ar).toMatch(/2027/);
    expect(ar).toMatch(/أغسطس|اغسطس/);
  });

  it('writes a sum exactly, with its minor digits only where they say something', () => {
    // A no-break space holds the currency beside the figure.
    const money = (...args: Parameters<typeof formatMoneyMinor>) => formatMoneyMinor(...args).replace(/[\u00a0\u200e]/g, (c) => (c === '\u00a0' ? ' ' : ''));
    expect(money('en', 96_000_000n, 2, 'SAR')).toBe('SAR 960,000');
    expect(money('en', '480000050', 2, 'SAR')).toBe('SAR 4,800,000.50');
    // Beyond what a floating-point number holds exactly.
    expect(money('en', 1_234_567_890_123_456_789n, 2, 'SAR')).toBe('SAR 12,345,678,901,234,567.89');
    expect(money('en', 1005n, 3, 'KWD')).toBe('KWD 1.005');
    expect(money('en', 7n, 2, 'SAR')).toBe('SAR 0.07');
    expect(money('en', 500n, 0, 'JPY')).toBe('JPY 500');
    expect(money('en', '-150000', 2, 'SAR')).toBe('SAR -1,500');
    // In a column every sum shows its minor digits where one of them has some.
    expect(['120000', '118550'].map((sum) => money('en', sum, 2, 'SAR', ['120000', '118550']))).toEqual(['SAR 1,200.00', 'SAR 1,185.50']);
  });

  it('writes a sum in Arabic with the currency’s name after it, as Arabic counts it', () => {
    const money = (minor: string, currency = 'SAR', digits = 2) => formatMoneyMinor('ar', minor, digits, currency).replace(/\u00a0/g, ' ');
    expect(['96000000', '30865400', '500', '100', '200', '10300', '2400050', '0'].map((minor) => money(minor))).toEqual([
      '960,000 ريال',
      '308,654 ريالًا',
      '5 ريالات',
      '1 ريال',
      '2 ريال',
      '103 ريالات',
      '24,000.50 ريال',
      '0 ريال',
    ]);
    expect(money('6000000', 'AED')).toBe('60,000 درهم إماراتي');
    expect(money('5000', 'KWD', 3)).toBe('5 دنانير كويتية');
    expect(money('1005', 'KWD', 3)).toBe('1.005 دينار كويتي');
    // One without an Arabic name keeps its code, set apart, or the two would change places in the line.
    expect(money('50000', 'CHF')).toBe(`500 ${isolate('CHF')}`);
    expect(formatMoney('ar', 4_800_000, 'SAR').replace(/\u00a0/g, ' ')).toBe('4,800,000 ريال');
    expect(formatMoney('en', 150_000.5, 'USD').replace(/\u00a0/g, ' ')).toBe('USD 150,000.50');
    expect(['3.57', '5', '12'].map((figure) => arabicMillions(figure, 'SAR').replace(/\u00a0/g, ' '))).toEqual(['3.57 مليون ريال', '5 ملايين ريال', '12 مليون ريال']);
  });

  it('chooses Arabic plural forms', () => {
    const m = { zero: 'لا مستندات', one: 'مستند واحد', two: 'مستندان', few: '{count} مستندات', many: '{count} مستندًا', other: '{count} مستند' };
    expect(pluralise('ar', m, 0)).toBe('لا مستندات');
    expect(pluralise('ar', m, 1)).toBe('مستند واحد');
    expect(pluralise('ar', m, 2)).toBe('مستندان');
    expect(pluralise('ar', m, 3)).toBe('3 مستندات');
    expect(pluralise('ar', m, 11)).toBe('11 مستندًا');
    expect(pluralise('ar', m, 100)).toBe('100 مستند');
  });

  it('leaves unknown placeholders visible rather than inventing text', () => {
    expect(interpolate('Hello {name}, {missing}', { name: 'Layla' })).toBe('Hello Layla, {missing}');
  });

  it('isolates text in the other language, so an Arabic line keeps an English quote in its own order', () => {
    const line = interpolate('البند {clause}: «{quote}»', { clause: '8.2', quote: isolate('10% on signature') });
    expect(line).toBe('البند 8.2: «\u206810% on signature\u2069»');
    // The marks are the only thing added: removed, the quote is word for word.
    expect(line.replace(/[\u2068\u2069]/g, '')).toBe('البند 8.2: «10% on signature»');
  });

  it('isolates a name quoted «…» so it keeps its own direction in an Arabic sentence', () => {
    expect(interpolate('اسأل عن سير «{task}» بكلماتهم.', { task: 'Build secure messaging' })).toBe('اسأل عن سير «\u2068Build secure messaging\u2069» بكلماتهم.');
    expect(interpolate('{name}: «{note}»', { name: 'Sami Odeh', note: 'Need the API keys' })).toBe('Sami Odeh: «\u2068Need the API keys\u2069»');
    expect(interpolate('Ask how “{task}” is going', { task: 'Build' })).toBe('Ask how “Build” is going');
    expect(interpolate('«{missing}»', {})).toBe('«{missing}»');
  });

  it('keeps the number and the stop of a name of the other language with the name, where the sentence would take them', () => {
    const late = (name: string) => interpolate('تأخر {name} 3 أيام.', { name });
    expect(late('Release 2')).toBe(`تأخر ${isolate('Release 2')} 3 أيام.`);
    expect(late('2 training days')).toBe(`تأخر ${isolate('2 training days')} 3 أيام.`);
    expect(interpolate('{name} is 3 days late.', { name: 'الإصدار 2' })).toBe(`${isolate('الإصدار 2')} is 3 days late.`);
    expect(interpolate('يظهر لـ{name}، 3 أيام', { name: 'Release 2' })).toBe(`يظهر لـ${isolate('Release 2')}، 3 أيام`);
    // One that letters begin and end keeps itself together, and so does one of the sentence's own language.
    expect(['Solution design', 'MVP', 'الإصدار 2', '3 أيام', isolate('Release 2')].map(late)).toEqual(['تأخر Solution design 3 أيام.', 'تأخر MVP 3 أيام.', 'تأخر الإصدار 2 3 أيام.', 'تأخر 3 أيام 3 أيام.', `تأخر ${isolate('Release 2')} 3 أيام.`]);
    // With no words round it there is no sentence to come apart in.
    expect(interpolate('{first}. {second}', { first: 'Release 2', second: '3 أيام' })).toBe('Release 2. 3 أيام');
  });

  it('joins «ب» and «ل» to an Arabic word that comes in, and keeps their stroke before a figure, a quotation and a Latin name', () => {
    const by = (days: string) => interpolate('بعد موعده بـ{days}.', { days });
    expect(['يوم واحد', 'يومين', '3 أيام'].map(by)).toEqual(['بعد موعده بيوم واحد.', 'بعد موعده بيومين.', 'بعد موعده بـ3 أيام.']);
    const seenBy = (party: string) => interpolate('يظهر لـ{party}', { party });
    expect(['وزارة الصحة', 'الوزارة', 'اللجنة', 'التزام واحد', isolate('عمر صالح')].map(seenBy)).toEqual(['يظهر لوزارة الصحة', 'يظهر للوزارة', 'يظهر للجنة', 'يظهر لالتزام واحد', 'يظهر لعمر صالح']);
    expect([isolate('Qamar Health'), 'Qamar', isolate('فريق Qamar')].map(seenBy)).toEqual([`يظهر لـ${isolate('Qamar Health')}`, 'يظهر لـQamar', `يظهر لـ${isolate('فريق Qamar')}`]);
    // «الـ» is the article before a figure, whatever comes in.
    expect(interpolate('الملفات الـ{count} كلها', { count: '12' })).toBe('الملفات الـ12 كلها');
    expect(interpolate('لـ{missing}', {})).toBe('لـ{missing}');
  });
});

describe('amounts without their currency', () => {
  it('writes every minor digit with grouping, for a sentence that names the currency in words', () => {
    expect(formatAmountMinor('en', 40_650_000n, 2)).toBe('406,500.00');
    expect(formatAmountMinor('en', '-1005', 3)).toBe('-1.005');
    expect(formatAmountMinor('ar', 360_000_000n, 2)).toMatch(/3,600,000\.00|3٬600٬000٫00/);
  });
});

describe('the money sentences', () => {
  it('word the budget, the decision log and the change log from their figures, in both languages', () => {
    const budget = { currency: 'SAR', digits: 2, plannedMinor: '360000000', spentMinor: '40650000', earnedMinor: '37440000', lines: 7 };
    expect(budgetSentence('en', budget).replace(/\u00a0/g, ' ')).toBe('SAR 406,500 spent of SAR 3,600,000, for work worth SAR 374,400 by the budget.');
    expect(budgetSentence('ar', budget).replace(/\u00a0/g, ' ')).toBe('أُنفق 406,500 ريال من أصل 3,600,000 ريال، مقابل عمل قيمته 374,400 ريال وفق الميزانية.');
    expect(budgetSentence('en', { ...budget, lines: 0 })).toBe('Add budget lines to track spending.');
    // Options worded by code are filled in from what they were worded from, dates in the reader's language.
    const rhythms = { twoWeekly: '6.2', monthly: 'B.3', client: 'Qamar Health Cluster' };
    expect(codeOptionText('en', 'keep_both', rhythms)!.label).toBe(
      `Keep both: a written report every two weeks (clause ${isolate('6.2')}) and progress to the steering committee each month (${isolate('B.3')}).`,
    );
    expect(codeOptionText('en', 'two_weekly', rhythms)!.consequence).toBe(
      `Clause ${isolate('B.3')} asks for monthly progress to the steering committee. Using the two-weekly report for it means asking ${isolate('Qamar Health Cluster')} to agree.`,
    );
    const first = codeOptionText('ar', 'first_date', { date: '2027-06-15', clause: '4.3', otherDate: '2027-06-22', other: 'B.2', client: 'Qamar Health Cluster' })!;
    expect(first.label).toBe(`العمل على موعد ${isolate(formatDate('ar', '2027-06-15', 'long'))} (البند ${isolate('4.3')}).`);
    expect(codeOptionText('en', 'in_scope')!.label).toBe('Treat it as in scope');
    expect(codeOptionText('en', 'manager-1')).toBeNull();
    expect(decisionQuestion('en', { kind: 'slip', question: 'Write the solution design document' })).toBe(`${isolate('Write the solution design document')} will miss its date. What now?`);
    expect(decisionQuestion('ar', { kind: 'general', question: 'Which hosting company?' })).toBe('Which hosting company?');
    // Whose each decision is: the reader's, the project manager's for anyone else, and the sponsor's, by name.
    const pm = { decides: true, sponsor: { name: 'Omar Saleh', me: false } };
    const waiting = { toMake: 0, late: 0, withSponsor: 2, toLookBack: 1 };
    expect(decisionSentence('en', waiting, pm, 3)).toBe(`No decision is yours to make. 2 wait for ${isolate('Omar Saleh')}’s answer. 1 to look back on.`);
    expect(decisionSentence('ar', waiting, pm, 3)).toBe(`لا قرار بانتظارك. قراران بانتظار إجابة ${isolate('Omar Saleh')}. قرار واحد للمراجعة.`);
    expect(decisionSentence('en', waiting, { decides: false, sponsor: { name: 'Omar Saleh', me: true } }, 3)).toBe('No decision waits for the project manager. 2 wait for your answer. 1 to look back on.');
    expect(decisionSentence('ar', { ...waiting, withSponsor: 1 }, { decides: false, sponsor: { name: null, me: false } }, 3)).toBe('لا قرار بانتظار إدارة المشروع. قرار واحد بانتظار إجابة الراعي. قرار واحد للمراجعة.');
    expect(decisionSentence('en', { toMake: 3, late: 1, withSponsor: 0, toLookBack: 0 }, { decides: true, sponsor: null }, 4)).toBe('3 decisions are yours to make, 1 past its date.');
    expect(decisionSentence('ar', { toMake: 3, late: 2, withSponsor: 0, toLookBack: 0 }, { decides: true, sponsor: null }, 4)).toBe('3 قرارات بانتظارك، منها قراران فات موعدهما.');
    expect(decisionSentence('en', { toMake: 1, late: 0, withSponsor: 1, toLookBack: 0 }, { decides: false, sponsor: null }, 4)).toBe('1 decision waits for the project manager. 1 waits for the sponsor’s answer.');
    expect(decisionSentence('en', { toMake: 0, late: 0, withSponsor: 0, toLookBack: 0 }, { decides: true, sponsor: null }, 0)).toBe('No decision recorded yet.');
    const parts = [
      { status: 'in_scope' as const, count: 1 },
      { status: 'waiting' as const, count: 1 },
      { status: 'signed' as const, count: 1 },
    ];
    expect(changeSentence('en', parts)).toBe('3 client requests: 1 in scope, 1 waiting for the client, 1 change signed.');
    expect(changeSentence('ar', parts)).toBe('3 طلبات من العميل، منها طلب واحد ضمن النطاق، وطلب واحد بانتظار ردّ العميل، وتغيير واحد موقّع.');
    expect(changeSentence('en', [{ status: 'assessing', count: 1 }])).toBe('1 client request, being assessed.');
    expect(changeSentence('ar', [{ status: 'assessing', count: 1 }])).toBe('طلب واحد من العميل، وهو قيد التقييم.');
    expect(changeSentence('en', [])).toBe('No client request recorded.');
  });

  it('keeps each part of an Arabic line of details whole and in its place when one part is English', () => {
    const date = formatDate('ar', '2027-02-28');
    const line = detailLine('ar', ['Design', date, 'من إدخال Hana Aziz']);
    // Every part is isolated, so the 28 of the date never joins "Design" and the date is read in one piece.
    expect(line).toBe(`\u2068Design\u2069 · \u2068${date}\u2069 · \u2068من إدخال Hana Aziz\u2069`);
    // The line itself runs in the interface's direction, whatever its first word.
    expect(textDirection(line, 'rtl')).toBe('rtl');
    expect(textDirection(['Design', date, 'من إدخال Hana Aziz'].join(' · '), 'rtl')).toBe('ltr');
    // A part already isolated is not marked twice, and empty parts are left out.
    expect(detailLine('ar', [isolate('Bayan Hosting'), null, 'Account manager', ''])).toBe('\u2068Bayan Hosting\u2069 · \u2068Account manager\u2069');
    // A line in one direction only is joined as it is.
    expect(detailLine('en', ['Design', '28 Feb 2027', 'Entered by Hana Aziz'])).toBe('Design · 28 Feb 2027 · Entered by Hana Aziz');
    expect(detailLine('ar', [date, 'لا مسؤول'])).toBe(`${date} · لا مسؤول`);
  });

  it('splits a line into its own words and its isolated parts', () => {
    const line = `تنتظر «${isolate('Set up hypercare')}» و«${isolate('Go-live')}»`;
    expect(splitIsolates(line)).toEqual([
      { text: 'تنتظر «', isolated: false },
      { text: isolate('Set up hypercare'), isolated: true },
      { text: '» و«', isolated: false },
      { text: isolate('Go-live'), isolated: true },
      { text: '»', isolated: false },
    ]);
    expect(splitIsolates('Design')).toEqual([{ text: 'Design', isolated: false }]);
    expect(splitIsolates('').length).toBe(0);
  });

  it('heads a page with a person’s sentence without its full stop, and leaves what says something', () => {
    expect(asHeading('Please train 60 of our staff before go-live.')).toBe('Please train 60 of our staff before go-live');
    expect(asHeading('نرجو تدريب 60 من موظفينا قبل التشغيل. ')).toBe('نرجو تدريب 60 من موظفينا قبل التشغيل');
    expect(asHeading('Train 60 staff. Then 40 more.')).toBe('Train 60 staff. Then 40 more');
    for (const kept of ['Can you train 60 of our staff?', 'هل يمكن تدريب 60 من موظفينا؟', 'And the reports…', 'And the reports...', 'Go-live']) expect(asHeading(kept)).toBe(kept);
  });
});

describe('a line of an Arabic document', () => {
  it('runs right to left also where it opens with an English name, and a line that is English does not', () => {
    expect(lineDirection('Integration complete هو المَعلَم التالي، وموعده 30 أبريل 2027.', 'rtl')).toBe('rtl');
    expect(lineDirection('The Supplier shall deliver the portal.', 'rtl')).toBe('ltr');
    expect(lineDirection(`Clause 8.2: ${isolate('عند قبول وثيقة تصميم الحل')}`, 'rtl')).toBe('ltr');
    // In an English document the words themselves decide, as before.
    expect(lineDirection('HL7 هو المعيار', 'ltr')).toBe('ltr');
    expect(lineDirection('يلتزم المورّد بمعيار HL7', 'ltr')).toBe('rtl');
  });
});
