import { describe, expect, it } from 'vitest';
import { cleanText, detectLanguage, findQuote, fold } from './text';
import { dateAppears, datesIn, numberAppears, numbersIn } from './values';
import { visualToLogical } from './bidi';

describe('findQuote', () => {
  const passage = 'The Client shall pay each valid invoice within forty-five (45) days of receipt.';

  it('finds a quote word for word and returns its exact offsets', () => {
    const m = findQuote(passage, 'pay each valid invoice within forty-five (45) days');
    expect(m.ok).toBe(true);
    if (m.ok) expect(passage.slice(m.start, m.end)).toBe('pay each valid invoice within forty-five (45) days');
  });

  it('ignores differences a reader cannot see: spacing, line breaks, quote marks and dashes', () => {
    const text = 'The “Portal” means the\nweb  and mobile patient portal – described in Annex A.';
    const m = findQuote(text, '"Portal" means the web and mobile patient portal - described');
    expect(m.ok).toBe(true);
    if (m.ok) expect(text.slice(m.start, m.end)).toBe('“Portal” means the\nweb  and mobile patient portal – described');
  });

  it('ignores composition differences (NFC and NFD)', () => {
    const text = 'Le prestataire livrera le rapport de conception détaillée.';
    expect(findQuote(text, 'rapport de conception détaillée').ok).toBe(true);
  });

  it('ignores Arabic tatweel and keeps offsets in the stored text', () => {
    const text = 'يلتزم المقـــاول بتسليم التقرير خلال ثلاثين يومًا.';
    const m = findQuote(text, 'يلتزم المقاول بتسليم التقرير');
    expect(m.ok).toBe(true);
    if (m.ok) expect(text.slice(m.start, m.end)).toBe('يلتزم المقـــاول بتسليم التقرير');
  });

  it('strips quote marks the model wrapped around the quote', () => {
    expect(findQuote(passage, '“within forty-five (45) days of receipt.”').ok).toBe(true);
  });

  it('refuses a quote that changes a word', () => {
    expect(findQuote(passage, 'pay each valid invoice within thirty (30) days')).toEqual({ ok: false, reason: 'not_found' });
  });

  it('refuses a quote that skips words with an ellipsis', () => {
    expect(findQuote(passage, 'The Client shall pay … within forty-five (45) days')).toEqual({ ok: false, reason: 'elided' });
  });

  it('finds words that trail off as they were written, however the dots are drawn, and calls elided only what is not there', () => {
    for (const [text, quote] of [
      ['Section 5 is done. I will send the interface list by Thursday...', 'I will send the interface list by Thursday...'],
      ['I will send the interface list by Thursday…', 'I will send the interface list by Thursday...'],
      ['I will send the interface list... by Thursday.', '“the interface list… by Thursday”'],
      ['انتهى القسم الخامس. سأرسل قائمة الواجهات يوم الخميس...', 'سأرسل قائمة الواجهات يوم الخميس…'],
    ] as const) {
      const m = findQuote(text, quote);
      expect([quote, m.ok && text.slice(m.start, m.end).replace('…', '...')]).toEqual([quote, quote.replace(/[“”]/g, '').replace('…', '...')]);
    }
    expect(findQuote('I will send the interface list by Thursday.', 'I will send the interface list...')).toEqual({ ok: false, reason: 'elided' });
    expect(findQuote('سأرسل قائمة الواجهات يوم الخميس.', 'سأرسل … يوم الخميس')).toEqual({ ok: false, reason: 'elided' });
    expect(findQuote(passage, '…')).toEqual({ ok: false, reason: 'elided' });
  });

  it('refuses a quote too short to be evidence, unless it is the whole passage', () => {
    expect(findQuote(passage, '(45) days')).toEqual({ ok: false, reason: 'too_short' });
    expect(findQuote('10% on signature', '10% on signature').ok).toBe(true);
    expect(findQuote('Go-live', 'Go-live').ok).toBe(true);
  });
});

describe('fold', () => {
  it('maps every folded character back to the source', () => {
    const f = fold('a  “b”');
    expect(f.text).toBe('a "b"');
    expect(f.starts).toEqual([0, 1, 3, 4, 5]);
  });
});

describe('cleanText', () => {
  it('turns Arabic presentation forms and ligatures into plain letters and drops invisible marks', () => {
    expect(cleanText('ﻓﻲ‏ ﺍﻟﻌﻘﺪ ﻻ')).toBe('في العقد لا');
    expect(cleanText('ﬁnal  report­')).toBe('final report');
  });
});

describe('detectLanguage', () => {
  it('reads the language from the letters', () => {
    expect(detectLanguage('يلتزم المقاول بتسليم التقرير (Annex B)')).toBe('ar');
    expect(detectLanguage('The Supplier shall deliver المورد')).toBe('en');
  });
});

describe('numbers and dates in quotes', () => {
  it('reads numbers written with digits in either script', () => {
    expect(numbersIn('SAR 4,800,000 and 0.5% of the fee, within 45 days')).toEqual(new Set(['4800000', '0.5', '45']));
    expect(numbersIn('مبلغ ٢٥٠٬٠٠٠ ريال وغرامة ١٫٥٪')).toEqual(new Set(['250000', '1.5']));
    expect(numberAppears(4800000, ['The total fee is SAR 4,800,000.'])).toBe(true);
    expect(numberAppears(45, ['within forty-five days'])).toBe(false);
  });

  it('reads dates in English and Arabic, day first when numeric', () => {
    expect(datesIn('due on 15 June 2027, or June 22, 2027')).toEqual(new Set(['2027-06-15', '2027-06-22']));
    expect(datesIn('موعد التسليم ١٥ يونيو ٢٠٢٧')).toEqual(new Set(['2027-06-15']));
    expect(datesIn('يبدأ في 10 كانون الثاني 2027')).toEqual(new Set(['2027-01-10']));
    expect(datesIn('by 03/04/2027')).toEqual(new Set(['2027-04-03']));
    expect(dateAppears('2027-08-31', ['no later than 31 August 2027'])).toBe(true);
  });

  it('does not read a Hijri date as Gregorian', () => {
    expect(datesIn('في 15/06/1448هـ')).toEqual(new Set());
    for (const text of ['يبدأ التنفيذ في 15/06/1448ه وكذلك', 'في 15/06/1448 ه وكذلك', 'في 15/06/1448ه', 'في 15/06/1448ه.', 'في 15/06/1448 هـ', 'في 15/06/1448 هجرية']) {
      expect([text, datesIn(text)]).toEqual([text, new Set()]);
    }
    // Written year first, as an ISO date would be.
    for (const text of ['في 1448-06-15هـ', 'في 1448-06-15 ه', 'في 1448-06-15ه.', 'في 1448-06-15 هجري']) {
      expect([text, datesIn(text)]).toEqual([text, new Set()]);
    }
    // "Of the Hijra" written out, and the mark in the presentation forms some PDFs and fonts produce.
    for (const text of ['في 15/06/1448 للهجرة', 'في 15/06/1448للهجرة', 'في 15/06/1448ﻫـ', 'في 1448-06-15 ﻩ']) {
      expect([text, datesIn(text)]).toEqual([text, new Set()]);
    }
    expect(dateAppears('1448-06-15', ['يبدأ التنفيذ في 15/06/1448ه'])).toBe(false);
    expect(dateAppears('1448-06-15', ['يبدأ التنفيذ في 1448-06-15ه'])).toBe(false);
    // A Hijri year is never a Gregorian date, even where the text does not mark it.
    expect(dateAppears('1448-06-15', ['يبدأ التنفيذ في 15/06/1448'])).toBe(false);
    expect(dateAppears('1448-06-15', ['يبدأ التنفيذ في 1448-06-15 من التقويم الهجري'])).toBe(false);
    // A Gregorian date followed by a word that starts with the same letter is still read.
    expect(datesIn('في 15/06/2027 هذا التاريخ')).toEqual(new Set(['2027-06-15']));
    expect(datesIn('في 2027-06-15 هذا التاريخ')).toEqual(new Set(['2027-06-15']));
  });
});

describe('visualToLogical', () => {
  const visual = (logical: string) => Array.from(logical).reverse().join('');

  it('reverses an Arabic line drawn left to right', () => {
    expect(visualToLogical(visual('يلتزم المقاول'))).toBe('يلتزم المقاول');
  });

  it('keeps numbers, percentages and Latin words in reading order inside Arabic', () => {
    expect(visualToLogical(`${visual('ريال')} 250,000 ${visual('مبلغ')}`)).toBe('مبلغ 250,000 ريال');
    expect(visualToLogical(`${visual('من القيمة')} %1.5 ${visual('غرامة')}`)).toBe('غرامة 1.5% من القيمة');
    expect(visualToLogical(`${visual('المورد')} Sarab Systems ${visual('شركة')}`)).toBe('شركة Sarab Systems المورد');
  });

  it('leaves the mark that closes a Latin name with it, and the Arabic line its own', () => {
    // An English question that is a name of its own, at the start of an Arabic row; one inside a line; and a name before an Arabic comma or stop.
    expect(visualToLogical(`${visual('موافقتك')} for eight weeks?`)).toBe('for eight weeks? موافقتك');
    expect(visualToLogical(`${visual('المورد')} Acme Inc. ${visual('شركة')}`)).toBe('شركة Acme Inc. المورد');
    expect(visualToLogical(`${visual('في')} ،Layla Haddad`)).toBe('Layla Haddad، في');
    expect(visualToLogical(`.Go-live ${visual('موعد')}`)).toBe('موعد Go-live.');
    expect(visualToLogical(`Go-live:${visual('المعلم')}`)).toBe('المعلم:Go-live');
  });

  it('mirrors brackets and keeps Arabic-Indic clause numbers in order', () => {
    expect(visualToLogical(`(${visual('المقاول')})`)).toBe('(المقاول)');
    expect(visualToLogical(`${visual('نطاق العمل')} ٢-١`)).toBe('١-٢ نطاق العمل');
    expect(visualToLogical(`${visual('عام')} ٢٠٢٦`)).toBe('٢٠٢٦ عام');
  });

  it('reverses only the Arabic inside an English line', () => {
    expect(visualToLogical(`The Supplier (${visual('المورد')}) shall`)).toBe('The Supplier (المورد) shall');
  });
});
