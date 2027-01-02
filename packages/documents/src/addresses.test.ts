import { describe, expect, it } from 'vitest';
import { addressesIn, addressesMissing } from './addresses';

describe('addressesIn', () => {
  it('finds web and e-mail addresses in both languages, whatever stands round them', () => {
    for (const [text, found] of [
      ['Confirm at https://example.com/pay?id=4.', ['https://example.com/pay?id=4']],
      ['أكّد الدفع عبر https://example.com/دفع، ثم أرسل الإيصال.', ['https://example.com/دفع']],
      ['See www.example.com, or write to pay@example.com!', ['www.example.com', 'pay@example.com']],
      ['راسل (pay@example.com) أو زر «example.net/ar».', ['pay@example.com', 'example.net/ar']],
      ['[the form](http://example.org/f) and mailto:x@example.org', ['http://example.org/f', 'x@example.org']],
      ['Visit:example.com', ['example.com']],
      ['ftp://example.com and HTTPS://EXAMPLE.COM', ['ftp://example.com', 'HTTPS://EXAMPLE.COM']],
      ['ｗｗｗ．example．com', ['www.example.com']],
      ['exam\u200bple.com', ['example.com']],
    ] as const)
      expect(addressesIn(text), text).toEqual(found);
  });

  it('takes no number, date, clause, file name or end of a sentence for one', () => {
    for (const text of ['SAR 1,250.50 on 05.06.2027', 'Clause 4.2.1 (b)', 'plan.docx, QPP_v2.1.pdf', 'e.g. the tests, i.e. two rounds', 'It is done.The next step waits', 'the team @ 9.30', 'البند ٤.٢ من العقد.'])
      expect(addressesIn(text), text).toEqual([]);
  });

  it('reads a very long word at once', () => {
    const start = performance.now();
    for (const word of ['a'.repeat(200_000), 'a.'.repeat(100_000), 'www.'.repeat(50_000), '://'.repeat(60_000), 'a@'.repeat(100_000), `${'!'.repeat(200_000)}.a`, `${'.'.repeat(200_000)}a`, `a@b${'.'.repeat(200_000)}a`]) addressesIn(word);
    expect(performance.now() - start).toBeLessThan(1500);
  });
});

describe('addressesMissing', () => {
  const sources = 'The portal is at https://portal.example.com/projects/qpp. Notices go to notices@example.com.';
  it('gives back an address that the sources don’t hold, and none that they do', () => {
    expect(addressesMissing('Open portal.example.com/projects or write to Notices@example.com.', sources)).toEqual([]);
    expect(addressesMissing('Open http://portal.example.com.', sources)).toEqual([]);
    expect(addressesMissing('Open portal.example.co or portal.example.com/other, or write to pay@example.com.', sources)).toEqual(['portal.example.co', 'portal.example.com/other', 'pay@example.com']);
  });
});
