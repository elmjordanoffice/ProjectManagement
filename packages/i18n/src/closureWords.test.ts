import { describe, expect, it } from 'vitest';
import { closurePhrase, codeLetter, handoverMetLine, itemChangedLine, packAwaitingLine, packLetterLines, packLinkLine, packSentence, packTitle } from './closureWords';
import { isolate } from './format';
import { sinceLineText } from './sinceWords';

const Q = 'Qamar Health Cluster';

describe('the closure pack’s words', () => {
  it('counts items, flags and milestones with every Arabic plural form, nought in a phrase of its own', () => {
    expect([0, 1, 2, 3, 12, 100].map((n) => closurePhrase('en', 'items', n))).toEqual(['no items', '1 item', '2 items', '3 items', '12 items', '100 items']);
    expect([0, 1, 2, 3, 12, 100].map((n) => closurePhrase('ar', 'items', n))).toEqual(['لا عناصر', 'عنصر واحد', 'عنصران', '3 عناصر', '12 عنصرًا', '100 عنصر']);
    expect([1, 2, 3, 12, 100].map((n) => closurePhrase('ar', 'flags', n))).toEqual(['تنبيه واحد', 'تنبيهان', '3 تنبيهات', '12 تنبيهًا', '100 تنبيه']);
    expect([1, 2, 3, 12, 100].map((n) => closurePhrase('ar', 'milestones', n))).toEqual(['معلَم واحد', 'معلَمان', '3 معالم', '12 معلَمًا', '100 معلَم']);
  });

  it('answers a draft pack first: what goes to the party and the flags to settle, or ready for approval', () => {
    expect(packSentence('en', { state: 'draft', party: Q, items: 9, milestones: 1, flags: 1 })).toBe('9 items and 1 milestone for Qamar Health Cluster; 1 flag to settle before approval.');
    expect(packSentence('en', { state: 'draft', party: Q, items: 8, milestones: 1, flags: 0 })).toBe('8 items and 1 milestone for Qamar Health Cluster; ready for approval.');
    expect(packSentence('en', { state: 'draft', party: Q, items: 0, milestones: 6, flags: 0 })).toBe('No items and 6 milestones for Qamar Health Cluster; ready for approval.');
    expect(packSentence('ar', { state: 'draft', party: Q, items: 9, milestones: 1, flags: 1 })).toBe(`9 عناصر ومعلَم واحد إلى ${isolate(Q)}؛ ويلزم البتّ في تنبيه واحد قبل الاعتماد.`);
    expect(packSentence('ar', { state: 'draft', party: Q, items: 8, milestones: 1, flags: 0 })).toBe(`8 عناصر ومعلَم واحد إلى ${isolate(Q)}، وهو جاهز للاعتماد.`);
  });

  it('answers each later state, naming a person after a dot or a colon', () => {
    expect(packSentence('en', { state: 'sent', party: Q, sentOn: '2027-03-10', answerBy: '2027-03-24' })).toBe('Sent to Qamar Health Cluster on 10 March 2027; an answer is asked by 24 March 2027.');
    expect(packSentence('en', { state: 'accepted', on: '2027-03-15', name: 'Salma Rahman' })).toBe('Accepted in Almodeer on 15 March 2027 · Salma Rahman.');
    expect(packSentence('ar', { state: 'accepted', on: '2027-03-15', name: 'Salma Rahman' })).toBe(`قُبل في التطبيق في 15 مارس 2027 · ${isolate('Salma Rahman')}.`);
    expect(packSentence('en', { state: 'signed', on: '2027-03-15', copy: true })).toBe('Signed on 15 March 2027; the signed copy is in the archive.');
    expect(packSentence('en', { state: 'returned', on: '2027-03-15', party: Q, reason: 'The user guide has no Arabic edition.' })).toBe(
      'Returned on 15 March 2027 · Qamar Health Cluster: The user guide has no Arabic edition.',
    );
    expect(packSentence('en', { state: 'approved', approvedOn: '2027-03-10' })).toBe('Approved on 10 March 2027; export it or make a link, send it, then mark it sent.');
  });

  it('writes code’s own letter in either language', () => {
    expect(codeLetter('en', { party: Q, org: 'Sarab Systems', agreement: 'Qamar lab results app agreement', answerBy: '2027-03-24' })).toBe(
      'This pack sets out what was delivered to Qamar Health Cluster by Sarab Systems under Qamar lab results app agreement, the acceptance recorded for each milestone, and the files handed over. Please review it, sign the certificate in section 6 and return it by 24 March 2027.',
    );
    expect(codeLetter('ar', { party: Q, org: 'Sarab Systems', agreement: null, answerBy: '2027-03-24' })).toBe(
      `يبيّن هذا الملف ما سُلِّم إلى ${isolate(Q)} من ${isolate('Sarab Systems')}، والقبول المسجَّل لكل معلَم، والملفات المسلَّمة. يُرجى مراجعته وتوقيع الشهادة في القسم 6 وإعادتها بحلول 24 مارس 2027.`,
    );
  });

  it('says the archive check’s line, the changed item, the link’s history, handover met and the pack’s title', () => {
    expect(packAwaitingLine('en', { number: 1, party: Q, sentOn: '2027-03-10' })).toBe(
      'Closure pack 1 to Qamar Health Cluster was sent on 10 March 2027 and has no answer yet. Once the project is archived, recording one needs it restored.',
    );
    expect(itemChangedLine('en', 'The results screen at the first clinic on go-live day.')).toBe(
      'An item changed since the pack was approved: The results screen at the first clinic on go-live day. Prepare it again.',
    );
    expect(packLinkLine('en', { by: 'Hana Aziz', madeOn: '2027-03-10', expiresOn: '2027-04-09', opens: 2, lastOpenedOn: '2027-03-11' })).toBe(
      'Link made by Hana Aziz on 10 March 2027, expires 9 April 2027; opened 2 times, last on 11 March 2027.',
    );
    expect(packLinkLine('en', { by: 'Hana Aziz', madeOn: '2027-03-10', expiresOn: '2027-04-09', opens: 0, lastOpenedOn: null })).toBe('Link made by Hana Aziz on 10 March 2027, expires 9 April 2027; not opened yet.');
    expect(handoverMetLine('en', { on: '2027-03-15', party: Q, via: 'app' })).toBe('Closure pack accepted on 15 March 2027 · Qamar Health Cluster');
    expect(handoverMetLine('en', { on: '2027-03-15', party: Q, via: 'paper' })).toBe('Closure pack signed on 15 March 2027 · Qamar Health Cluster');
    expect(packTitle('ar', { number: 1, party: Q })).toBe(`ملف الإغلاق 1 إلى ${isolate(Q)}`);
  });
});

describe('the pack’s lines, numbered for the letter', () => {
  const pack = {
    organisation: 'Sarab Systems',
    party: { name: Q },
    agreement: 'Qamar lab results app agreement',
    number: 1,
    preparedOn: '2027-03-10',
    milestones: [{ name: 'Go-live', dueOn: '2026-09-30', clause: 'Clause 4.3', doneOn: '2026-11-03', acceptance: { how: 'app' as const, on: '2026-11-03', by: 'Salma Rahman', clause: null } }],
    items: [
      { type: 'file' as const, title: 'User guide', description: null, kind: 'deliverable', label: null, version: 1, versions: 1, lifecycle: 'approved', datedOn: '2026-11-03' },
      { type: 'outgoing' as const, title: 'Change request 1', description: null, kind: 'change_request', label: '1', version: null, versions: null, lifecycle: 'signed', datedOn: '2026-06-09' },
      { type: 'plan' as const, title: 'schedule', description: null, kind: 'schedule', label: null, version: 1, versions: 2, lifecycle: 'replaced', datedOn: '2026-09-14' },
    ],
    payments: [{ number: 2, instalment: 'Acceptance of the delivery under clause 4.3', amountMinor: '84000000', digits: 2, currency: 'SAR', sentOn: '2026-11-10', paidOn: null }],
    open: [],
  };

  it('numbers the heading, each milestone, item, payment and what is still open, in English', () => {
    expect(packLetterLines('en', pack)).toEqual([
      { ref: 'H1', kind: 'heading', text: 'Handover and acceptance from Sarab Systems to Qamar Health Cluster under Qamar lab results app agreement; pack 1 · 10 March 2027.' },
      {
        ref: 'H2',
        kind: 'milestone',
        text: 'Go-live: due 30 September 2026 (Clause 4.3); done on 3 November 2026; accepted in Almodeer on 3 November 2026 · Salma Rahman.',
        name: 'Go-live',
        accepted: true,
        done: true,
        delivered: true,
      },
      { ref: 'H3', kind: 'item', text: 'User guide (deliverable), approved on 3 November 2026.', name: 'User guide' },
      { ref: 'H4', kind: 'item', text: 'CR-1: Change request 1 (document sent), signed on 9 June 2026.', name: 'CR-1: Change request 1' },
      { ref: 'H5', kind: 'item', text: 'Schedule baseline (plan version), replaced on 14 September 2026, version 1 of 2.', name: 'Schedule baseline' },
      { ref: 'H6', kind: 'payment', text: 'Payment request 2 (Acceptance of the delivery under clause 4.3): SAR\u00a0840,000.00, sent on 10 November 2026; no payment recorded.' },
      { ref: 'H7', kind: 'open', text: 'Nothing is still open between Qamar Health Cluster and us.' },
    ]);
  });

  it('writes the same lines in Arabic, each name in its own direction', () => {
    const lines = packLetterLines('ar', pack);
    expect(lines.map((l) => l.kind)).toEqual(['heading', 'milestone', 'item', 'item', 'item', 'payment', 'open']);
    expect(lines[1]!.text).toBe(`${isolate('Go-live')}: الاستحقاق 30 سبتمبر 2026 (${isolate('Clause 4.3')})؛ أُنجز في 3 نوفمبر 2026؛ قُبل في التطبيق في 3 نوفمبر 2026 · ${isolate('Salma Rahman')}.`);
    expect(lines[6]!.text).toBe(`لا شيء مفتوح بيننا وبين ${isolate(Q)}.`);
  });
});

describe('the party’s answer in “Since you last looked” (Phase 5’s join)', () => {
  it('says how the pack was answered, with its title set apart in Arabic', () => {
    const title = 'Closure pack 1 to Qamar Health Cluster';
    expect(sinceLineText('en', { kind: 'pack_answer', title, answer: 'accepted' })).toBe('Handover accepted in Almodeer: Closure pack 1 to Qamar Health Cluster');
    expect(sinceLineText('en', { kind: 'pack_answer', title, answer: 'signed' })).toBe('Handover signed on paper: Closure pack 1 to Qamar Health Cluster');
    expect(sinceLineText('en', { kind: 'pack_answer', title, answer: 'returned' })).toBe('Returned with comments: Closure pack 1 to Qamar Health Cluster');
    expect(sinceLineText('ar', { kind: 'pack_answer', title, answer: 'accepted' })).toBe(`قُبل التسليم في التطبيق: ${isolate(title)}`);
    expect(sinceLineText('ar', { kind: 'pack_answer', title, answer: 'returned' })).toBe(`أُعيد مع ملاحظات: ${isolate(title)}`);
  });
});
