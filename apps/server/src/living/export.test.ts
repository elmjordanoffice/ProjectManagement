/**
 * The payment request's layout for what the database tests cannot reach with the demo contract,
 * whose every passage has a clause number: a passage without one is named as the contract itself,
 * and a reader who may not read the quotes is told whose copy has the full text.
 */
import { describe, expect, it } from 'vitest';
import { isolate } from '@almodeer/i18n';
import type { ExportDoc } from '../exports/render';
import { layoutOutgoing, outgoingText, type OutgoingSource, type QuoteView } from './export';

const ID = {
  task: '01a2309e-0000-7000-8000-000000000001',
  acceptance: '01a2309e-0000-7000-8000-000000000002',
  silence: '01a2309e-0000-7000-8000-000000000003',
  instalment: '01a2309e-0000-7000-8000-000000000004',
  fee: '01a2309e-0000-7000-8000-000000000005',
  vat: '01a2309e-0000-7000-8000-000000000006',
  due: '01a2309e-0000-7000-8000-000000000007',
};

function source(quotes: Record<string, QuoteView>, change: Partial<OutgoingSource> = {}, vat: 'excluded' | 'included' = 'excluded'): OutgoingSource {
  return {
    sequence: 3,
    title: 'Release accepted',
    status: 'sent',
    approvedBy: 'Layla Haddad',
    approvedOn: '2027-03-09',
    sentOn: '2027-03-10',
    invoiceReceivedOn: null,
    dueOn: null,
    dueNonWorking: false,
    project: { name: 'Qamar patient portal', code: 'QPP' },
    organisation: 'Sarab Systems',
    client: 'Qamar Health Cluster',
    sentBy: null,
    content: {
      kind: 'payment_request',
      milestone: { taskId: ID.task, label: 'Release accepted' },
      acceptance: { id: ID.acceptance, status: 'deemed', on: '2027-03-08', evidence: 'other', answeredBy: null, silenceCitationIds: [ID.silence] },
      event: null,
      basis: { method: 'percentage', percentage: 30, instalmentCitationIds: [ID.instalment], feeMinor: '480000000', currency: 'SAR', digits: 2, feeCitationId: ID.fee },
      amountMinor: '144000000',
      rounded: false,
      vat: { basis: vat, citationId: ID.vat },
      due: { days: 45, unit: 'calendar_days', citationIds: [ID.due] },
      note: '',
    },
    quotes: new Map(Object.entries(quotes)),
    ...change,
  };
}

/** Every passage of the contract without a clause number, read in full. */
const unnumbered = Object.fromEntries(Object.values(ID).map((id) => [id, { quote: `the words of ${id.slice(-1)}`, clause: null }]));

function texts(doc: ExportDoc): string[] {
  return doc.sections.flatMap((s) =>
    s.blocks.flatMap((b) => {
      if (b.type === 'paragraph' || b.type === 'note') return [b.text];
      if (b.type === 'fields') return b.rows.map((r) => `${r.label}: ${r.value}`);
      return [];
    }),
  );
}

describe('a payment request whose passages have no clause number', () => {
  it('names the contract instead of a clause, in English and Arabic', () => {
    const en = texts(layoutOutgoing(source(unnumbered), 'en'));
    expect(en).toEqual(
      expect.arrayContaining([
        'Counted as accepted on 8 March 2027 under the contract',
        `The contract: “${isolate('the words of 3')}”`,
        `The contract: “${isolate('the words of 4')}”`,
        'VAT: Not included, as the contract states; the invoice adds it',
      ]),
    );
    expect(en.join('\n')).not.toContain('Clause');
    expect(texts(layoutOutgoing(source(unnumbered, {}, 'included'), 'en'))).toContain('VAT: Included, as the contract states');
    const ar = texts(layoutOutgoing(source(unnumbered), 'ar'));
    expect(ar).toEqual(expect.arrayContaining([`العقد: «${isolate('the words of 4')}»`, 'ضريبة القيمة المضافة: غير مشمولة كما ينص العقد، وتُضاف في الفاتورة']));
    expect(texts(layoutOutgoing(source(unnumbered, {}, 'included'), 'ar'))).toContain('ضريبة القيمة المضافة: مشمولة كما ينص العقد');
  });

  it('shows a reader who may not read the quotes where each comes from, and whose copy has the full text', () => {
    const withheld = Object.fromEntries(Object.values(ID).map((id) => [id, { quote: null, clause: id === ID.instalment ? '8.2' : null }]));
    const en = texts(layoutOutgoing(source(withheld, { sentBy: 'Layla Haddad' }), 'en'));
    expect(en).toEqual(expect.arrayContaining(['Clause 8.2', 'The contract', 'The full text is in the copy Layla Haddad sent you.']));
    expect(en.join('\n')).not.toContain('the words of');
    expect(texts(layoutOutgoing(source(withheld, { sentBy: 'Layla Haddad' }), 'ar'))).toContain('النص الكامل في النسخة المُرسَلة إليك من Layla Haddad.');
    // The managers read every quote, so their copy says nothing of the kind.
    expect(texts(layoutOutgoing(source(unnumbered, { sentBy: null }), 'en')).join('\n')).not.toContain('full text');
  });

  it('dates an approval with the project’s day it was given, not the day in UTC', () => {
    // The day comes from the database in the project's time zone; the layout never moves it.
    const approved = source(unnumbered, { status: 'approved', sentOn: null, approvedOn: '2027-03-10' });
    expect(layoutOutgoing(approved, 'en').meta).toContain('Approved by Layla Haddad on 10 March 2027');
    expect(layoutOutgoing(approved, 'ar').meta.join('\n')).toContain('2027');
  });

  it('keeps an English quote in its own order inside an Arabic request', () => {
    // Clause 8.2 of the demo starts with a figure: set in an Arabic line without its own direction,
    // "10% on signature" would be drawn as "on signature %10".
    const numbered = { ...unnumbered, [ID.instalment]: { quote: '10% on signature', clause: '8.2' }, [ID.fee]: { quote: 'The total fee is SAR 4,800,000, excluding VAT.', clause: '8.1' } };
    const ar = texts(layoutOutgoing(source(numbered), 'ar'));
    expect(ar).toEqual(expect.arrayContaining(['البند 8.2: «\u206810% on signature\u2069»', 'البند 8.1: «\u2068The total fee is SAR 4,800,000, excluding VAT.\u2069»']));
    // An English request isolates the quote the same way, for a contract written in Arabic.
    expect(texts(layoutOutgoing(source(numbered), 'en'))).toContain('Clause 8.2: “\u206810% on signature\u2069”');
  });

  it('names a clause in the app’s digits where an Arabic contract writes its own', () => {
    const arabic = { ...unnumbered, [ID.fee]: { quote: 'قيمة العقد 4,800,000 ريال.', clause: '٨-١' }, [ID.instalment]: { quote: null, clause: '٨-٢' } };
    for (const language of ['ar', 'en'] as const) expect(texts(layoutOutgoing(source(arabic), language)).join('\n')).not.toMatch(/[٠-٩]/);
    expect(texts(layoutOutgoing(source(arabic), 'ar'))).toContain('البند 8-2');
  });

  it('opens with what is asked: how much, and by when', () => {
    const lead = (change: Partial<OutgoingSource>, language: 'en' | 'ar' = 'en', vat: 'excluded' | 'included' = 'excluded') => layoutOutgoing(source(unnumbered, change, vat), language).lead?.replaceAll('\u00a0', ' ');
    expect(lead({})).toBe('Please pay SAR 1,440,000, excluding VAT, within 45 days of receiving the valid invoice.');
    expect(lead({}, 'en', 'included')).toContain('SAR 1,440,000, including VAT,');
    // Once the invoice has arrived, the day itself stands in the place of the days.
    const due = { invoiceReceivedOn: '2027-03-10', dueOn: '2027-04-24' };
    expect(lead(due)).toBe('Please pay SAR 1,440,000, excluding VAT, by 24 April 2027.');
    expect(lead({}, 'ar')).toContain('خلال 45 يومًا من تسلّم الفاتورة الصحيحة.');
    expect(lead(due, 'ar')).toContain('في موعد أقصاه 24 أبريل 2027.');
    // The words to paste in an email open the same way.
    expect(outgoingText(layoutOutgoing(source(unnumbered), 'en')).split('\n')[2]).toMatch(/^Please pay /);
  });

  it('titles the request «طلب دفعة» in Arabic, with Western digits', () => {
    expect(layoutOutgoing(source(unnumbered), 'ar').title).toBe('طلب دفعة رقم 3');
  });
});
