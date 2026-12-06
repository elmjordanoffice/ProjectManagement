import { describe, expect, it } from 'vitest';
import { offsetsIn, readNumber, readRhythm, readTiming, type TimingProposal } from './timing';

const wd = (n: number, direction: 'before' | 'after' = 'after') => ({ n, unit: 'working_days' as const, direction });

/** Each due rule and recurrence of the demo reading's fixture, with an Arabic paraphrase of it. */
const FIXTURE: { en: string; ar: string; proposal: TimingProposal; anchorAr?: string }[] = [
  {
    en: 'Within five working days of the Start Date',
    ar: 'خلال خمسة أيام عمل من تاريخ البدء',
    proposal: { mode: 'once', offset: wd(5), anchorPhrase: 'the Start Date' },
    anchorAr: 'تاريخ البدء',
  },
  {
    en: 'Within twenty working days of the Start Date',
    ar: 'خلال عشرين يوم عمل من تاريخ البدء',
    proposal: { mode: 'once', offset: wd(20), anchorPhrase: 'the Start Date' },
    anchorAr: 'تاريخ البدء',
  },
  {
    en: 'At least ten working days before testing starts',
    ar: 'قبل بدء الاختبار بعشرة أيام عمل على الأقل',
    proposal: { mode: 'once', offset: wd(10, 'before'), anchorPhrase: 'testing starts' },
    anchorAr: 'بدء الاختبار',
  },
  {
    en: 'Within ten working days of receipt',
    ar: 'خلال عشرة أيام عمل من الاستلام',
    proposal: { mode: 'on_event', event: 'delivery', offset: wd(10) },
  },
  { en: 'Every two weeks', ar: 'كل أسبوعين', proposal: { mode: 'repeats', every: { n: 2, unit: 'weeks' } } },
  { en: 'Monthly', ar: 'شهريًا', proposal: { mode: 'repeats', every: { n: 1, unit: 'months' } } },
  {
    en: 'Within 24 hours of becoming aware of it',
    ar: 'خلال أربع وعشرين ساعة من العلم به',
    proposal: { mode: 'on_event', event: 'other', offset: { n: 24, unit: 'hours', direction: 'after' } },
  },
  { en: 'During the agreement and for five years after', ar: 'طوال مدة الاتفاقية ولمدة خمس سنوات بعدها', proposal: { mode: 'ongoing' } },
  {
    en: '45 days after the Start Date',
    ar: 'بعد خمسة وأربعين يومًا من تاريخ البدء',
    proposal: { mode: 'once', offset: { n: 45, unit: 'calendar_days', direction: 'after' }, anchorPhrase: 'the Start Date' },
    anchorAr: 'تاريخ البدء',
  },
];

describe('reading due rules with the closed grammar', () => {
  it.each(FIXTURE)('reads "$en" whole', ({ en, proposal }) => {
    expect(readTiming(en, 'en')).toEqual({ proposal, basis: [en], unread: [], conflict: null });
  });

  it.each(FIXTURE)('reads the Arabic paraphrase «$ar» the same way', ({ ar, proposal, anchorAr }) => {
    const expected = anchorAr ? { ...proposal, anchorPhrase: anchorAr } : proposal;
    expect(readTiming(ar, 'ar')).toEqual({ proposal: expected, basis: [ar], unread: [], conflict: null });
  });

  it('reads the contract’s own wording, with numbers in words and digits', () => {
    expect(readTiming('within ten (10) working days of receipt', 'en').proposal).toEqual({ mode: 'on_event', event: 'delivery', offset: wd(10) });
    expect(readTiming('within forty-five (45) days of receipt', 'en').proposal).toEqual({
      mode: 'on_event',
      event: 'delivery',
      offset: { n: 45, unit: 'calendar_days', direction: 'after' },
    });
    expect(readTiming('during its term and for five (5) years after', 'en').proposal).toEqual({ mode: 'ongoing' });
    // Clause 10.1 names no event: the offset is read and the manager chooses what it counts from.
    expect(readTiming('within ten (10) working days', 'en')).toEqual({ proposal: { offset: wd(10) }, basis: ['within ten (10) working days'], unread: [], conflict: null });
  });

  it('reads Arabic-Indic digits, alone or beside the words', () => {
    expect(readTiming('خلال عشرة (١٠) أيام عمل من الاستلام', 'ar').proposal).toEqual({ mode: 'on_event', event: 'delivery', offset: wd(10) });
    expect(readTiming('خلال ٥ أيام عمل من تاريخ البدء', 'ar').proposal).toEqual({ mode: 'once', offset: wd(5), anchorPhrase: 'تاريخ البدء' });
    expect(readTiming('٤٥ يومًا من تاريخ البدء', 'ar').proposal).toEqual({
      mode: 'once',
      offset: { n: 45, unit: 'calendar_days', direction: 'after' },
      anchorPhrase: 'تاريخ البدء',
    });
  });

  it('reads the Arabic duals and the singular with «واحد»', () => {
    expect(readTiming('خلال يومين من الاستلام', 'ar').proposal).toEqual({ mode: 'on_event', event: 'delivery', offset: { n: 2, unit: 'calendar_days', direction: 'after' } });
    expect(readTiming('خلال يومي عمل من الاستلام', 'ar').proposal).toEqual({ mode: 'on_event', event: 'delivery', offset: wd(2) });
    expect(readTiming('خلال يومَي العمل من الاستلام', 'ar').proposal).toEqual({ mode: 'on_event', event: 'delivery', offset: wd(2) });
    expect(readTiming('خلال يومين عمل من الاستلام', 'ar').proposal).toEqual({ mode: 'on_event', event: 'delivery', offset: wd(2) });
    expect(readTiming('كل شهرين', 'ar').proposal).toEqual({ mode: 'repeats', every: { n: 2, unit: 'months' } });
    expect(readTiming('خلال يوم عمل واحد من الاستلام', 'ar').proposal).toEqual({ mode: 'on_event', event: 'delivery', offset: wd(1) });
  });

  it('proposes nothing when words and digits disagree, and says so', () => {
    expect(readTiming('within ten (11) working days of receipt', 'en')).toEqual({
      proposal: {},
      basis: [],
      unread: ['within ten (11) working days of receipt'],
      conflict: 'word_digit_mismatch',
    });
    expect(readTiming('خلال عشرة (١١) أيام عمل', 'ar')).toMatchObject({ proposal: {}, conflict: 'word_digit_mismatch' });
    expect(readTiming('every two (3) weeks', 'en')).toMatchObject({ proposal: {}, conflict: 'word_digit_mismatch' });
  });

  it('leaves unreadable text unread, with every field empty', () => {
    expect(readTiming('As agreed by the steering committee', 'en')).toEqual({ proposal: {}, basis: [], unread: ['As agreed by the steering committee'], conflict: null });
    expect(readTiming('حسب ما تتفق عليه اللجنة التوجيهية', 'ar')).toEqual({ proposal: {}, basis: [], unread: ['حسب ما تتفق عليه اللجنة التوجيهية'], conflict: null });
    expect(readTiming('', 'en')).toEqual({ proposal: {}, basis: [], unread: [], conflict: null });
  });

  it('reports what it could not read beside what it could', () => {
    expect(readTiming('Within five working days of the Start Date, unless agreed otherwise', 'en')).toEqual({
      proposal: { mode: 'once', offset: wd(5), anchorPhrase: 'the Start Date' },
      basis: ['Within five working days of the Start Date'],
      unread: ['unless agreed otherwise'],
      conflict: null,
    });
    // A second phrase cannot be folded into the first: it is left for the manager.
    expect(readTiming('Every 2 weeks after the Start Date', 'en')).toEqual({
      proposal: { mode: 'repeats', every: { n: 2, unit: 'weeks' } },
      basis: ['Every 2 weeks'],
      unread: ['after the Start Date'],
      conflict: null,
    });
  });

  it('reads no count from a decimal, a thousands group or a range, and leaves the whole text unread', () => {
    const cases: [string, 'en' | 'ar'][] = [
      ['1.5 months after the Start Date', 'en'],
      ['1,000 days after the Start Date', 'en'],
      ['2.5 working days after delivery', 'en'],
      ['within 2-3 days after delivery', 'en'],
      ['within 2 – 3 days after delivery', 'en'],
      ['2 to 3 days after delivery', 'en'],
      ['within two or three working days of receipt', 'en'],
      ['within one day to three days of receipt', 'en'],
      ['2 days to 3 days after delivery', 'en'],
      ['ten (10) to twelve (12) days after delivery', 'en'],
      ['خلال ١٫٥ شهر من تاريخ البدء', 'ar'],
      ['خلال 2 إلى 3 أيام من الاستلام', 'ar'],
      ['خلال ثلاثة أو أربعة أيام من الاستلام', 'ar'],
      ['من يومين إلى ثلاثة أيام من الاستلام', 'ar'],
    ];
    for (const [text, language] of cases) expect(readTiming(text, language)).toEqual({ proposal: {}, basis: [], unread: [text], conflict: null });
  });

  it('still reads a count written after a date', () => {
    expect(readTiming('On 10 January 2027, 5 working days after the Start Date', 'en')).toEqual({
      proposal: { mode: 'once', offset: wd(5), anchorPhrase: 'the Start Date' },
      basis: ['5 working days after the Start Date'],
      unread: ['On 10 January 2027'],
      conflict: null,
    });
  });

  it('ends the anchor before another count or rule, and reports the rest as unread', () => {
    expect(readTiming('Within five working days of the Start Date and monthly thereafter', 'en')).toEqual({
      proposal: { mode: 'once', offset: wd(5), anchorPhrase: 'the Start Date' },
      basis: ['Within five working days of the Start Date'],
      unread: ['and monthly thereafter'],
      conflict: null,
    });
    expect(readTiming('Within 5 days of the Start Date or 10 days of signature', 'en')).toEqual({
      proposal: { mode: 'once', offset: { n: 5, unit: 'calendar_days', direction: 'after' }, anchorPhrase: 'the Start Date' },
      basis: ['Within 5 days of the Start Date'],
      unread: ['or 10 days of signature'],
      conflict: null,
    });
    expect(readTiming('خلال خمسة أيام عمل من تاريخ البدء وشهريًا بعد ذلك', 'ar')).toMatchObject({
      proposal: { anchorPhrase: 'تاريخ البدء' },
      unread: ['وشهريًا بعد ذلك'],
    });
    expect(readTiming('خلال خمسة أيام من تاريخ البدء أو عشرة أيام من التوقيع', 'ar')).toMatchObject({
      proposal: { anchorPhrase: 'تاريخ البدء' },
      unread: ['أو عشرة أيام من التوقيع'],
    });
    expect(readTiming('Within ten working days of receipt and five working days after resubmission', 'en')).toEqual({
      proposal: { mode: 'on_event', event: 'delivery', offset: wd(10) },
      basis: ['Within ten working days of receipt'],
      unread: ['and five working days after resubmission'],
      conflict: null,
    });
    expect(readTiming('On receipt of each deliverable and monthly thereafter', 'en')).toEqual({
      proposal: { mode: 'on_event', event: 'delivery' },
      basis: ['On receipt of each deliverable'],
      unread: ['and monthly thereafter'],
      conflict: null,
    });
    // The receipt of an invoice is not a delivery: no event is proposed, and the words stay unread.
    const invoice = readTiming('On receipt of the invoice and monthly thereafter', 'en');
    expect(invoice.proposal.event).toBeUndefined();
    expect(invoice.unread).toContain('On receipt of the invoice and');
  });

  it('counts from a delivery only when the words name one, bare', () => {
    const tenDays = { n: 10, unit: 'calendar_days' as const, direction: 'after' as const };
    expect(readTiming('within 10 days of receipt of the deliverable', 'en').proposal).toEqual({ mode: 'on_event', event: 'delivery', offset: tenDays });
    expect(readTiming('within 10 days of the date of receipt', 'en').proposal).toEqual({ mode: 'on_event', event: 'delivery', offset: tenDays });
    expect(readTiming('On delivery of each deliverable', 'en').proposal).toEqual({ mode: 'on_event', event: 'delivery' });
    expect(readTiming('عند الاستلام', 'ar').proposal).toEqual({ mode: 'on_event', event: 'delivery' });
    expect(readTiming('عند استلامها', 'ar').proposal).toEqual({ mode: 'on_event', event: 'delivery' });
    expect(readTiming('خلال عشرة أيام من تسليم المخرج', 'ar').proposal).toEqual({ mode: 'on_event', event: 'delivery', offset: tenDays });
  });

  it('reads the count but leaves the event and the anchor empty when the receipt is of something else', () => {
    expect(readTiming('within ten (10) working days of receipt of a change request', 'en')).toEqual({
      proposal: { offset: wd(10) },
      basis: ['within ten (10) working days of'],
      unread: ['receipt of a change request'],
      conflict: null,
    });
    expect(readTiming('خلال عشرة أيام عمل من استلام طلب التغيير', 'ar')).toEqual({
      proposal: { offset: wd(10) },
      basis: ['خلال عشرة أيام عمل من'],
      unread: ['استلام طلب التغيير'],
      conflict: null,
    });
    expect(readTiming('within 45 days of receipt of a valid invoice', 'en')).toMatchObject({ proposal: { offset: { n: 45, unit: 'calendar_days' } }, unread: ['receipt of a valid invoice'] });
    expect(readTiming('within ten working days of the delivery of the change request', 'en')).toMatchObject({ proposal: { offset: wd(10) }, unread: ['the delivery of the change request'] });
    expect(readTiming('within 10 days of receiving the invoice', 'en')).toMatchObject({ unread: ['receiving the invoice'] });
    expect(readTiming('10 days after receipt of the invoice', 'en')).toMatchObject({ basis: ['10 days after'], unread: ['receipt of the invoice'] });
    for (const proposal of ['within ten (10) working days of receipt of a change request', 'within 45 days of receipt of a valid invoice'].map((t) => readTiming(t, 'en').proposal)) {
      expect(proposal.mode).toBeUndefined();
      expect(proposal.event).toBeUndefined();
      expect(proposal.anchorPhrase).toBeUndefined();
    }
    // Hours still count from an event, but which one is left for the manager.
    expect(readTiming('within 24 hours of receipt of a breach notice', 'en').proposal).toEqual({ mode: 'on_event', offset: { n: 24, unit: 'hours', direction: 'after' } });
    // With nothing else to read, the whole text stays unread.
    for (const [text, language] of [
      ['upon receipt of the invoice', 'en'],
      ['On receipt of a change request', 'en'],
      ['فور استلام الفاتورة', 'ar'],
      ['قبل استلام الفاتورة بعشرة أيام', 'ar'],
    ] as const) {
      expect(readTiming(text, language)).toEqual({ proposal: {}, basis: [], unread: [text], conflict: null });
    }
  });

  it('reads no count whose meaning the words after it could change', () => {
    for (const text of ['within 5 days (excluding weekends) of the Start Date', 'within 5 days, excluding weekends, of the Start Date', 'within ten working days thereafter']) {
      expect(readTiming(text, 'en')).toEqual({ proposal: {}, basis: [], unread: [text], conflict: null });
    }
    expect(readTiming('within ten (10) working days.', 'en').proposal).toEqual({ offset: wd(10) });
    expect(readTiming('within ten (10) working days, unless agreed otherwise', 'en')).toMatchObject({ proposal: { offset: wd(10) }, unread: ['unless agreed otherwise'] });
    expect(readTiming('خلال 5 أيام عمل، وشهريًا بعد ذلك', 'ar')).toEqual({ proposal: { offset: wd(5) }, basis: ['خلال 5 أيام عمل'], unread: ['وشهريًا بعد ذلك'], conflict: null });
  });

  it('leaves for the manager an anchor that repeats', () => {
    expect(readTiming('within five days of the end of each month', 'en')).toEqual({
      proposal: { offset: { n: 5, unit: 'calendar_days', direction: 'after' } },
      basis: ['within five days of'],
      unread: ['the end of each month'],
      conflict: null,
    });
    expect(readTiming('خلال خمسة أيام من نهاية كل شهر', 'ar')).toMatchObject({ proposal: { offset: { n: 5 } }, unread: ['نهاية كل شهر'] });
  });

  it('reports words and digits that disagree in a duty that always applies', () => {
    expect(readTiming('during the agreement and for ten (11) years after', 'en')).toEqual({
      proposal: {},
      basis: [],
      unread: ['during the agreement and for ten (11) years after'],
      conflict: 'word_digit_mismatch',
    });
    expect(readTiming('طوال مدة الاتفاقية ولمدة عشر (11) سنوات بعدها', 'ar')).toMatchObject({ proposal: {}, conflict: 'word_digit_mismatch' });
    expect(readTiming('during the agreement and for five (5) years after', 'en').proposal).toEqual({ mode: 'ongoing' });
  });

  it('reads no number from a fraction, a superscript or a circled number, and leaves the whole text unread', () => {
    const cases: [string, 'en' | 'ar'][] = [
      ['1½ days after the Start Date', 'en'],
      ['¾ months after X', 'en'],
      ['10½ working days after the Start Date', 'en'],
      ['within ½ day of receipt', 'en'],
      ['within 45³ days of receipt', 'en'],
      ['within 2₅ days of receipt', 'en'],
      ['within ⑩ days of receipt', 'en'],
      ['1⁄2 day after the Start Date', 'en'],
      ['within 1/2 day of receipt', 'en'],
      ['خلال ١½ يوم من الاستلام', 'ar'],
      ['خلال ٤٥² يومًا من الاستلام', 'ar'],
    ];
    for (const [text, language] of cases) expect(readTiming(text, language), text).toEqual({ proposal: {}, basis: [], unread: [text], conflict: null });
    // A fullwidth digit is still a digit.
    expect(readTiming('within ４５ days of receipt', 'en').proposal).toMatchObject({ offset: { n: 45 } });
  });

  it('reads no count followed by a fraction of its unit', () => {
    for (const [text, language] of [
      ['within two days and a half of receipt', 'en'],
      ['within one and a half days of receipt', 'en'],
      ['خلال يومين ونصف من الاستلام', 'ar'],
      ['خلال ثلاثة أيام ونصف من الاستلام', 'ar'],
      ['خلال يوم ونصف من الاستلام', 'ar'],
    ] as const) {
      expect(readTiming(text, language), text).toEqual({ proposal: {}, basis: [], unread: [text], conflict: null });
    }
  });

  it('reads no rhythm whose meaning a word before it changes, and leaves the whole text unread', () => {
    for (const text of ['bi-weekly', 'Bi-weekly', 'bi weekly', 'semi-monthly', 'half-monthly', 'twice monthly', 'twice every month', 'thrice weekly', '3 times monthly', 'three times each month']) {
      expect(readTiming(text, 'en'), text).toEqual({ proposal: {}, basis: [], unread: [text], conflict: null });
    }
    for (const text of ['مرتين شهريًا', 'نصف شهريًا', 'مرتين كل شهر', 'ثلاث مرات شهريًا', 'مرتين أسبوعيًا']) {
      expect(readTiming(text, 'ar'), text).toEqual({ proposal: {}, basis: [], unread: [text], conflict: null });
    }
    expect(readTiming('مرة كل شهر', 'ar').proposal).toEqual({ mode: 'repeats', every: { n: 1, unit: 'months' } });
    expect(readTiming('once a month', 'en').proposal).toEqual({ mode: 'repeats', every: { n: 1, unit: 'months' } });
  });

  it('leaves unread a count or a step the calendar cannot hold', () => {
    for (const text of ['every 0 weeks', 'every 99 weeks', 'within 9999 days of receipt']) {
      expect(readTiming(text, 'en')).toEqual({ proposal: {}, basis: [], unread: [text], conflict: null });
    }
    expect(readTiming('every 52 weeks', 'en').proposal).toEqual({ mode: 'repeats', every: { n: 52, unit: 'weeks' } });
    expect(readTiming('within 3650 days of receipt', 'en').proposal).toMatchObject({ offset: { n: 3650 } });
    expect(readRhythm('every 0 weeks')).toBeNull();
    expect(readRhythm('every 60 months')).toBeNull();
  });

  it('does not read the grammar of the other language', () => {
    expect(readTiming('Every two weeks', 'ar').proposal).toEqual({});
    expect(readTiming('كل أسبوعين', 'en').proposal).toEqual({});
  });
});

describe('every count in a text', () => {
  it('lists the counts of either language, with their units', () => {
    expect(offsetsIn('The Client shall pay each valid invoice within thirty (30) days of receipt; if that day is not a working day, payment is due on the next working day.')).toEqual({
      offsets: [{ n: 30, unit: 'calendar_days', direction: 'after' }],
      conflict: false,
    });
    expect(offsetsIn('خلال ثلاثين يوم عمل من استلام الفاتورة')).toEqual({ offsets: [wd(30)], conflict: false });
    expect(offsetsIn('within 30 days of receipt, or 10 working days after approval').offsets).toEqual([
      { n: 30, unit: 'calendar_days', direction: 'after' },
      wd(10),
    ]);
  });

  it('says when words and digits disagree, and finds nothing where there is no count', () => {
    expect(offsetsIn('within thirty (31) days of receipt')).toEqual({ offsets: [], conflict: true });
    expect(offsetsIn('on the next working day')).toEqual({ offsets: [], conflict: false });
  });
});

const EN_ONES = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const EN_TEENS = ['ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const EN_TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

/** Every way English writes n below one hundred: "forty-five" and "forty five". */
function englishWords(n: number): string[] {
  if (n < 10) return [EN_ONES[n - 1]!];
  if (n < 20) return [EN_TEENS[n - 10]!];
  const tens = EN_TENS[Math.floor(n / 10) - 2]!;
  const unit = EN_ONES[(n % 10) - 1];
  return unit ? [`${tens}-${unit}`, `${tens} ${unit}`] : [tens];
}

/** One to nine: counting a masculine noun, then a feminine one, and «ثمانٍ». */
const AR_ONES = [
  ['واحد', 'واحدة'],
  ['اثنان', 'اثنين', 'اثنتان', 'اثنتين'],
  ['ثلاثة', 'ثلاث'],
  ['أربعة', 'أربع'],
  ['خمسة', 'خمس'],
  ['ستة', 'ست'],
  ['سبعة', 'سبع'],
  ['ثمانية', 'ثماني', 'ثمانٍ'],
  ['تسعة', 'تسع'],
];
/** The tens, nominative then accusative or genitive. */
const AR_TENS = [
  ['عشرون', 'عشرين'],
  ['ثلاثون', 'ثلاثين'],
  ['أربعون', 'أربعين'],
  ['خمسون', 'خمسين'],
  ['ستون', 'ستين'],
  ['سبعون', 'سبعين'],
  ['ثمانون', 'ثمانين'],
  ['تسعون', 'تسعين'],
];

/** Every way Arabic writes n below one hundred, in both genders and every case that changes the word. */
function arabicWords(n: number): string[] {
  if (n < 10) return AR_ONES[n - 1]!;
  if (n === 10) return ['عشرة', 'عشر'];
  if (n === 11) return ['أحد عشر', 'إحدى عشرة'];
  if (n === 12) return ['اثنا عشر', 'اثني عشر', 'اثنتا عشرة', 'اثنتي عشرة'];
  if (n < 20) {
    const [masculine, feminine] = AR_ONES[n - 11]!;
    return [`${masculine} عشر`, `${feminine} عشرة`];
  }
  const [nominative, oblique] = AR_TENS[Math.floor(n / 10) - 2]!;
  const unit = n % 10;
  if (unit === 0) return [nominative!, oblique!];
  if (unit === 1) return ['واحد', 'إحدى'].flatMap((u) => [`${u} و${nominative}`, `${u} و${oblique}`]);
  if (unit === 2) return [`اثنان و${nominative}`, `اثنتان و${nominative}`, `اثنين و${oblique}`, `اثنتين و${oblique}`];
  return AR_ONES[unit - 1]!.flatMap((u) => [`${u} و${nominative}`, `${u} و${oblique}`]);
}

const BELOW_HUNDRED = Array.from({ length: 99 }, (_, i) => i + 1);

describe('numbers', () => {
  it('reads every English number word below one hundred, alone, with its digits and in a due rule', () => {
    for (const n of BELOW_HUNDRED) {
      for (const words of englishWords(n)) {
        expect(readNumber(words), words).toEqual({ value: n, conflict: false });
        expect(readNumber(words.toUpperCase()), words).toEqual({ value: n, conflict: false });
        expect(readNumber(`${words} (${n})`), words).toEqual({ value: n, conflict: false });
        expect(readNumber(`${words} (${n + 1})`), words).toEqual({ value: null, conflict: true });
        expect(readTiming(`within ${words} (${n}) ${n === 1 ? 'day' : 'days'} of receipt`, 'en').proposal, words).toEqual({
          mode: 'on_event',
          event: 'delivery',
          offset: { n, unit: 'calendar_days', direction: 'after' },
        });
      }
    }
  });

  it('reads every Arabic number word below one hundred, alone, with its digits and in a due rule', () => {
    for (const n of BELOW_HUNDRED) {
      for (const words of arabicWords(n)) {
        expect(readNumber(words), words).toEqual({ value: n, conflict: false });
        expect(readNumber(`${words} (${n})`), words).toEqual({ value: n, conflict: false });
        expect(readNumber(`${words} (${n + 1})`), words).toEqual({ value: null, conflict: true });
      }
      // One and two are counted by the noun itself: «يوم واحد», «يومين».
      const rules = n === 1 ? ['خلال يوم واحد من الاستلام'] : n === 2 ? ['خلال يومين من الاستلام'] : arabicWords(n).map((w) => `خلال ${w} ${n <= 10 ? 'أيام' : 'يومًا'} من الاستلام`);
      for (const text of rules) {
        expect(readTiming(text, 'ar').proposal, text).toEqual({ mode: 'on_event', event: 'delivery', offset: { n, unit: 'calendar_days', direction: 'after' } });
      }
    }
    // The «و» of a compound may stand apart.
    expect(readNumber('خمسة و أربعون')).toEqual({ value: 45, conflict: false });
  });

  it('reads no number word of one hundred or more', () => {
    for (const text of ['one hundred', 'a hundred', 'hundred', 'مئة', 'مائة', 'مئتان', 'ألف']) expect(readNumber(text), text).toBeNull();
    expect(readTiming('within one hundred days of receipt', 'en').proposal).toEqual({});
  });

  it('reads digits and words up to ninety in both languages', () => {
    expect(readNumber('45')).toEqual({ value: 45, conflict: false });
    expect(readNumber('٤٥')).toEqual({ value: 45, conflict: false });
    expect(readNumber('forty-five (45)')).toEqual({ value: 45, conflict: false });
    expect(readNumber('twenty four')).toEqual({ value: 24, conflict: false });
    expect(readNumber('ninety')).toEqual({ value: 90, conflict: false });
    expect(readNumber('nineteen')).toEqual({ value: 19, conflict: false });
    expect(readNumber('خمسة وأربعون')).toEqual({ value: 45, conflict: false });
    expect(readNumber('إحدى عشرة')).toEqual({ value: 11, conflict: false });
    expect(readNumber('ثلاث عشرة')).toEqual({ value: 13, conflict: false });
    expect(readNumber('عشر')).toEqual({ value: 10, conflict: false });
    expect(readNumber('ثمانون')).toEqual({ value: 80, conflict: false });
    expect(readNumber('تسعين')).toEqual({ value: 90, conflict: false });
    expect(readNumber('عشرة (١٠)')).toEqual({ value: 10, conflict: false });
  });

  it('withholds a number whose words and digits disagree', () => {
    expect(readNumber('ten (11)')).toEqual({ value: null, conflict: true });
    expect(readNumber('عشرة (١١)')).toEqual({ value: null, conflict: true });
  });

  it('refuses what is not a number alone', () => {
    expect(readNumber('ten days')).toBeNull();
    expect(readNumber('a hundred')).toBeNull();
    expect(readNumber('')).toBeNull();
  });
});

describe('rhythms', () => {
  it('reads how often something repeats, in either language', () => {
    expect(readRhythm('Every two weeks')).toEqual({ n: 2, unit: 'weeks' });
    expect(readRhythm('fortnightly')).toEqual({ n: 2, unit: 'weeks' });
    expect(readRhythm('every other week')).toEqual({ n: 2, unit: 'weeks' });
    expect(readRhythm('Weekly')).toEqual({ n: 1, unit: 'weeks' });
    expect(readRhythm('Monthly')).toEqual({ n: 1, unit: 'months' });
    expect(readRhythm('once a month')).toEqual({ n: 1, unit: 'months' });
    expect(readRhythm('every 3 months')).toEqual({ n: 3, unit: 'months' });
    expect(readRhythm('كل أسبوعين')).toEqual({ n: 2, unit: 'weeks' });
    expect(readRhythm('أسبوعيًا')).toEqual({ n: 1, unit: 'weeks' });
    expect(readRhythm('شهريًا')).toEqual({ n: 1, unit: 'months' });
    expect(readRhythm('مرة في الشهر')).toEqual({ n: 1, unit: 'months' });
  });

  it('reads no rhythm from what is not one', () => {
    expect(readRhythm('Daily')).toBeNull();
    expect(readRhythm('When it happens')).toBeNull();
    expect(readRhythm('every two (3) weeks')).toBeNull();
  });

  it('reads no rhythm whose meaning a word before it changes', () => {
    for (const text of ['bi-weekly', 'Bi-weekly', 'semi-monthly', 'twice monthly', 'twice every month', 'three times a week', 'مرتين شهريًا', 'نصف شهريًا', 'مرتين كل شهر']) {
      expect(readRhythm(text), text).toBeNull();
    }
  });

  it('picks no rhythm when the text gives two that differ, and reads one given twice', () => {
    for (const text of ['monthly and weekly', 'Weekly, or every two weeks', 'كل أسبوعين وشهريًا', 'monthly, or every 99 weeks']) expect(readRhythm(text), text).toBeNull();
    expect(readRhythm('monthly (once a month)')).toEqual({ n: 1, unit: 'months' });
    expect(readRhythm('every two weeks, fortnightly')).toEqual({ n: 2, unit: 'weeks' });
  });
});
