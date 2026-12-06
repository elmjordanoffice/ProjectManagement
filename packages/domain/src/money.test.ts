import { describe, expect, it } from 'vitest';
import { findAmounts, minorToDecimal, readVatBasis, toMinor, vatMentions } from './money';

const CLAUSE_8_1 = 'The total fee is SAR 4,800,000 (four million eight hundred thousand Saudi riyals), excluding VAT.';

describe('amounts in the contract', () => {
  it('finds the fee in clause 8.1 with its offsets', () => {
    const found = findAmounts(CLAUSE_8_1);
    expect(found).toEqual([{ amount: '4800000', currency: 'SAR', start: 17, end: 30 }]);
    expect(CLAUSE_8_1.slice(found[0]!.start, found[0]!.end)).toBe('SAR 4,800,000');
  });

  it('finds an amount written before its code, and amounts with decimals', () => {
    expect(findAmounts('A fee of 4,800,000 SAR is payable.')).toMatchObject([{ amount: '4800000', currency: 'SAR' }]);
    expect(findAmounts('USD 1,250.50 and EUR 300')).toMatchObject([
      { amount: '1250.50', currency: 'USD' },
      { amount: '300', currency: 'EUR' },
    ]);
    expect(findAmounts('A fee of 4,800,000 Saudi riyals')).toMatchObject([{ amount: '4800000', currency: 'SAR' }]);
  });

  it('finds the Arabic forms, with Western or Arabic-Indic digits', () => {
    const text = 'إجمالي الأتعاب 4,800,000 ريال سعودي، غير شامل ضريبة القيمة المضافة.';
    const [found] = findAmounts(text);
    expect(found).toMatchObject({ amount: '4800000', currency: 'SAR' });
    expect(text.slice(found!.start, found!.end)).toBe('4,800,000 ريال سعودي');
    expect(findAmounts('مبلغ ٤٬٨٠٠٬٠٠٠ ر.س')).toMatchObject([{ amount: '4800000', currency: 'SAR' }]);
    expect(findAmounts('مبلغ ٩٦٠٬٠٠٠٫٥٠ ريالًا سعوديًا')).toMatchObject([{ amount: '960000.50', currency: 'SAR' }]);
    expect(findAmounts('بقيمة 1,000 دينار كويتي')).toMatchObject([{ amount: '1000', currency: 'KWD' }]);
  });

  it('reads an amount with a scale word exactly, in either language', () => {
    const text = 'The total fee is SAR 4.8 million, excluding VAT.';
    const [found] = findAmounts(text);
    expect(found).toMatchObject({ amount: '4800000', currency: 'SAR' });
    expect(text.slice(found!.start, found!.end)).toBe('SAR 4.8 million');
    expect(findAmounts('SAR 4,800 thousand')).toMatchObject([{ amount: '4800000', currency: 'SAR' }]);
    expect(findAmounts('A fee of 4.8 million Saudi riyals')).toMatchObject([{ amount: '4800000', currency: 'SAR' }]);
    expect(findAmounts('USD 1.2345678 million')).toMatchObject([{ amount: '1234567.8', currency: 'USD' }]);
    expect(findAmounts('USD 0.5 billion')).toMatchObject([{ amount: '500000000', currency: 'USD' }]);
    expect(findAmounts('إجمالي الأتعاب 4.8 مليون ريال سعودي')).toMatchObject([{ amount: '4800000', currency: 'SAR' }]);
    expect(findAmounts('مبلغ ٤٫٨ مليون ريال سعودي')).toMatchObject([{ amount: '4800000', currency: 'SAR' }]);
    expect(findAmounts('مبلغ 4 ملايين ريال سعودي')).toMatchObject([{ amount: '4000000', currency: 'SAR' }]);
  });

  it('reads digits grouped by spaces, and never part of a group', () => {
    const narrow = 'The fee is 4\u202f800\u202f000 SAR.';
    const [found] = findAmounts(narrow);
    expect(found).toMatchObject({ amount: '4800000', currency: 'SAR' });
    expect(narrow.slice(found!.start, found!.end)).toBe('4\u202f800\u202f000 SAR');
    expect(findAmounts('4 800 000 SAR')).toMatchObject([{ amount: '4800000', currency: 'SAR' }]);
    expect(findAmounts('SAR 4 800 000')).toMatchObject([{ amount: '4800000', currency: 'SAR' }]);
    expect(findAmounts('SAR 4\u00a0800\u00a0000.50')).toMatchObject([{ amount: '4800000.50', currency: 'SAR' }]);
    // Groups that are not threes are not an amount, and no part of them is read as one.
    expect(findAmounts('SAR 4 80 000')).toEqual([]);
    expect(findAmounts('48 00 000 SAR')).toEqual([]);
    expect(findAmounts('SAR 4.800.000')).toEqual([]);
    expect(findAmounts("SAR 4'800'000")).toEqual([]);
  });

  it('refuses an abbreviated scale, which could mean more than one thing', () => {
    expect(findAmounts('SAR 4.8m')).toEqual([]);
    expect(findAmounts('SAR 4.8 m')).toEqual([]);
    expect(findAmounts('SAR 4.8 bn')).toEqual([]);
    expect(findAmounts('4.8m SAR')).toEqual([]);
    expect(findAmounts('SAR 480k')).toEqual([]);
  });

  it('reads no amount from a fraction, a superscript or a circled number', () => {
    for (const text of ['SAR 4½ million', 'SAR 1½ million', 'SAR 480²', 'SAR 4,800,000³', 'SAR ⑤', '480² SAR', 'SAR 2⁄3', 'SAR 2/3', '2/3 SAR']) expect(findAmounts(text), text).toEqual([]);
  });

  it('reads no amount from a percentage', () => {
    for (const text of ['The fee is SAR 10% of the total', 'SAR 10 per cent', 'SAR 10 percent', 'مبلغ 10٪ ريال سعودي', 'مبلغ 10 بالمئة ريال سعودي']) expect(findAmounts(text), text).toEqual([]);
    // The fee beside a percentage is still found: the percentage takes nothing from it.
    const text = 'Contract value 4,800,000 SAR 20% payable on acceptance';
    const [found, ...rest] = findAmounts(text);
    expect(rest).toEqual([]);
    expect(found).toMatchObject({ amount: '4800000', currency: 'SAR' });
    expect(text.slice(found!.start, found!.end)).toBe('4,800,000 SAR');
    expect(findAmounts('SAR 4,800,000 and 10% retention')).toMatchObject([{ amount: '4800000' }]);
  });

  it('reads no half of a range, and no part of an amount written in pieces', () => {
    for (const text of [
      '2,000-3,000 SAR',
      'SAR 2,000–3,000',
      'SAR 2,000 – 3,000',
      'SAR 2,000 to 3,000',
      'SAR 2,000 to SAR 3,000',
      '2,000 SAR to 3,000 SAR',
      'between SAR 2,000 and SAR 3,000',
      'between 2,000 SAR and 3,000 SAR',
      'SAR 2,000 and 3,000',
      'من 2,000 إلى 3,000 ريال سعودي',
      'SAR 1 million 200 thousand',
      'SAR 1 million and 200 thousand',
      '1 million 200 thousand SAR',
      'one million and 200 thousand SAR',
      'SAR 1.5 thousand million',
      'مليون و200 ألف ريال سعودي',
    ]) {
      expect(findAmounts(text), text).toEqual([]);
    }
  });

  it('lists two amounts that each name their currency, and both readings of a currency word between two numbers', () => {
    expect(findAmounts('SAR 2,000 and SAR 3,000')).toMatchObject([{ amount: '2000' }, { amount: '3000' }]);
    expect(findAmounts('USD 1,000,000 / SAR 3,750,000')).toMatchObject([
      { amount: '1000000', currency: 'USD' },
      { amount: '3750000', currency: 'SAR' },
    ]);
    expect(findAmounts('SAR 4,800,000 USD 1,280,000')).toMatchObject([
      { amount: '4800000', currency: 'SAR' },
      { amount: '1280000', currency: 'USD' },
    ]);
    // "SAR" could close the first amount or open the second: the manager sees both.
    const text = 'Fee: 4,800,000 SAR 500 is retained';
    expect(findAmounts(text).map((f) => [f.amount, text.slice(f.start, f.end)])).toEqual([
      ['4800000', '4,800,000 SAR'],
      ['500', 'SAR 500'],
    ]);
    expect(findAmounts('SAR 4,800,000/-')).toMatchObject([{ amount: '4800000' }]);
  });

  it('finds nothing where no currency stands beside a number', () => {
    expect(findAmounts('The Client shall pay each valid invoice within forty-five (45) days of receipt.')).toEqual([]);
    expect(findAmounts('The fee is payable in instalments: 10% on signature; 20% on acceptance.')).toEqual([]);
    // A bare «ريال» could be Saudi, Qatari or Omani: it is not guessed.
    expect(findAmounts('مبلغ 500 ريال')).toEqual([]);
  });
});

describe('VAT', () => {
  it('reads "excluding VAT" from clause 8.1, with its place', () => {
    expect(readVatBasis(CLAUSE_8_1)).toBe('excluded');
    const [mention] = vatMentions(CLAUSE_8_1);
    expect(CLAUSE_8_1.slice(mention!.start, mention!.end)).toBe('excluding VAT');
  });

  it('reads the other English and Arabic forms', () => {
    expect(readVatBasis('The fee excludes VAT.')).toBe('excluded');
    expect(readVatBasis('The fee does not include VAT.')).toBe('excluded');
    expect(readVatBasis('Fees are excl. VAT.')).toBe('excluded');
    expect(readVatBasis('VAT is payable in addition.')).toBe('excluded');
    expect(readVatBasis('VAT shall be charged in addition.')).toBe('excluded');
    expect(readVatBasis('Prices are in SAR, VAT extra.')).toBe('excluded');
    expect(readVatBasis('The fee includes VAT.')).toBe('included');
    expect(readVatBasis('تضاف ضريبة القيمة المضافة إلى الأتعاب.')).toBe('excluded');
    expect(readVatBasis('الأتعاب يضاف إليها ضريبة القيمة المضافة.')).toBe('excluded');
    expect(readVatBasis('The fee is SAR 100, inclusive of VAT.')).toBe('included');
    expect(readVatBasis('Prices are exclusive of value added tax.')).toBe('excluded');
    expect(readVatBasis('Prices do not including VAT.')).toBe('excluded');
    expect(readVatBasis('Amounts are plus VAT.')).toBe('excluded');
    expect(readVatBasis('المبلغ غير شامل ضريبة القيمة المضافة.')).toBe('excluded');
    expect(readVatBasis('الأسعار غير شاملة لضريبة القيمة المضافة')).toBe('excluded');
    expect(readVatBasis('المبلغ شامل ضريبة القيمة المضافة.')).toBe('included');
  });

  it('says nothing when the text says neither, or both', () => {
    expect(readVatBasis('The total fee is SAR 4,800,000.')).toBeNull();
    expect(readVatBasis('The fee is subject to VAT.')).toBeNull();
    expect(readVatBasis('Excluding VAT for services, including VAT for licences.')).toBeNull();
  });
});

describe('minor units', () => {
  it('converts exactly, for currencies with 0, 2 and 3 minor digits', () => {
    expect(toMinor('4800000', 2)).toBe(480_000_000n);
    expect(toMinor('1250.5', 2)).toBe(125_050n);
    expect(toMinor('1250.50', 2)).toBe(125_050n);
    expect(toMinor('1000', 0)).toBe(1000n);
    expect(toMinor('1.250', 3)).toBe(1250n);
    expect(toMinor('1.000', 0)).toBe(1n);
    expect(toMinor('999999999999999.99', 2)).toBe(99_999_999_999_999_999n);
  });

  it('refuses an amount the currency cannot hold, and anything that is not a plain decimal', () => {
    expect(() => toMinor('10.005', 2)).toThrow(RangeError);
    expect(() => toMinor('1.5', 0)).toThrow(RangeError);
    expect(() => toMinor('4,800,000', 2)).toThrow(RangeError);
    expect(() => toMinor('-5', 2)).toThrow(RangeError);
  });

  it('writes minor units back with every minor digit', () => {
    expect(minorToDecimal(96_000_000n, 2)).toBe('960000.00');
    expect(minorToDecimal(480_000_000n, 2)).toBe('4800000.00');
    expect(minorToDecimal(42n, 2)).toBe('0.42');
    expect(minorToDecimal(5n, 3)).toBe('0.005');
    expect(minorToDecimal(1000n, 0)).toBe('1000');
    expect(minorToDecimal(-150n, 2)).toBe('-1.50');
  });
});
