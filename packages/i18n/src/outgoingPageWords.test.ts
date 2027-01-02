import { describe, expect, it } from 'vitest';
import { paperNamed, paperState, paperStateWithin, paymentNamed, whoReads } from './outgoingPageWords';

const plain = (s: string) => s.replaceAll('\u00a0', ' ');
const en = { locale: 'en', today: '2027-03-10' } as const;
const ar = { locale: 'ar', today: '2027-03-10' } as const;

describe('how far a paper that goes out has come', () => {
  it('says today in the place of a day', () => {
    expect(paperState(en, { status: 'approved', approvedOn: '2027-03-10', sentOn: null })).toBe('Approved today');
    expect(paperState(ar, { status: 'sent', sentOn: '2027-03-10' })).toBe('مرسَل اليوم');
  });
  it('names its state as Documents does', () => {
    expect(plain(paperState(en, { status: 'sent', sentOn: '2027-03-08' }))).toBe('Sent 8 March');
    expect(paperState(en, { status: 'draft', sentOn: null })).toBe('Draft');
    expect(paperState(ar, { status: 'cancelled', sentOn: null })).toBe('ملغى');
  });
  it('says what came of it once something did', () => {
    const sent = { status: 'sent', sentOn: '2027-02-01' } as const;
    expect(plain(paperState(en, { ...sent, outcome: 'paid', outcomeOn: '2027-03-01' }))).toBe('Paid 1 March');
    expect(plain(paperState(en, { ...sent, outcome: 'signed', outcomeOn: '2026-10-22' }))).toBe('Signed 22 October 2026');
    expect(plain(paperState(ar, { ...sent, outcome: 'declined', outcomeOn: '2027-03-01' }))).toBe('مرفوض في 1 مارس');
  });
});

describe('the same after its number', () => {
  it('says the day it was paid, and never that it is only sent', () => {
    const paid = { status: 'sent', sentOn: '2027-02-01', outcome: 'paid', outcomeOn: '2027-03-09' } as const;
    expect(plain(paperStateWithin(en, paid))).toBe('paid 9 March');
    expect(plain(paperStateWithin(ar, paid))).toBe('مسدَّد في 9 مارس');
    expect(paperStateWithin(en, { status: 'cancelled', sentOn: null })).toBe('cancelled');
  });
});

describe('who else reads it', () => {
  it('counts one and more', () => {
    expect(whoReads('en', [], true)).toBe('Everyone at the client and the managers read it here.');
    expect(whoReads('en', ['sponsor'], false)).toBe('Everyone at the client, the managers and the sponsor read it here once it is marked as sent.');
    expect(whoReads('en', ['sponsor', 'team', 'observer'], true)).toBe('Everyone at the client, the managers, the sponsor, the team and the observers read it here.');
    expect(whoReads('ar', ['sponsor', 'team'], true)).toBe('يقرؤه هنا كل من لدى العميل وإدارة المشروع والراعي والفريق.');
  });
});

describe('what a paper that goes out is called', () => {
  it('names a payment request by its number, not by what it asks payment of', () => {
    const of = { kind: 'payment_request', sequence: 1, title: '10% of the fee: Signature' };
    expect(paperNamed('en', of)).toBe('Payment request 1');
    expect(paperNamed('ar', of)).toBe('طلب دفعة رقم 1');
    expect(paperNamed('en', { ...of, kind: 'change_request', title: 'Change request 2' })).toBe('Change request 2');
  });

  it('calls a payment by its share and what releases it, and a sum the contract gives by what releases it', () => {
    expect(paymentNamed('en', { percent: 12.5, releases: 'Signature' })).toBe('12.5% of the fee: Signature');
    // As the migration that named the earlier ones writes it.
    expect(paymentNamed('ar', { percent: 12.5, releases: 'التوقيع' })).toBe('12.5\u200e%\u200e من الأتعاب: التوقيع');
    expect(paymentNamed('en', { percent: null, releases: 'Signature' })).toBe('Signature');
  });
});
