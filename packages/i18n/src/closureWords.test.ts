import { describe, expect, it } from 'vitest';
import { setApart } from './arabicJoin';
import { clauseLabel } from './clauseLabel';
import { closurePhrase, codeLetter, handoverMetLine, itemChangedLine, packAwaitingLine, packItemLine, packItemName, packItemShownKind, packItemShownName, packItemState, packLetterLines, packLinkLine, packMilestoneLine, packSentence, packTitle, packToPartySentence, packsSummary } from './closureWords';
import { isolate, textDirection } from './format';
import { ar } from './messages/ar';
import { en } from './messages/en';
import { sinceLineText } from './sinceWords';

const Q = 'Qamar Health Cluster';

describe('the closure pack’s words', () => {
  it('counts items, flags and milestones with every Arabic plural form, nought in a phrase of its own', () => {
    expect([0, 1, 2, 3, 12, 100].map((n) => closurePhrase('en', 'items', n))).toEqual(['no items', '1 item', '2 items', '3 items', '12 items', '100 items']);
    expect([0, 1, 2, 3, 12, 100].map((n) => closurePhrase('ar', 'items', n))).toEqual(['لا عناصر', 'عنصر واحد', 'عنصران', '3 عناصر', '12 عنصرًا', '100 عنصر']);
    expect([1, 2, 3, 12, 100].map((n) => closurePhrase('ar', 'flags', n))).toEqual(['تنبيه واحد', 'تنبيهين', '3 تنبيهات', '12 تنبيهًا', '100 تنبيه']);
    expect([1, 2, 3, 12, 100].map((n) => closurePhrase('ar', 'milestones', n))).toEqual(['مَعلَم واحد', 'مَعلَمان', '3 معالم', '12 مَعلَمًا', '100 مَعلَم']);
  });

  it('answers a draft pack first: what goes to the party and the flags to settle, or ready for approval', () => {
    expect(packSentence('en', { state: 'draft', party: Q, items: 9, milestones: 1, flags: 1 })).toBe('9 items and 1 milestone for Qamar Health Cluster; 1 flag to settle before approval.');
    expect(packSentence('en', { state: 'draft', party: Q, items: 8, milestones: 1, flags: 0 })).toBe('8 items and 1 milestone for Qamar Health Cluster; ready for approval.');
    expect(packSentence('en', { state: 'draft', party: Q, items: 0, milestones: 6, flags: 0 })).toBe('No items and 6 milestones for Qamar Health Cluster; ready for approval.');
    // With no item, a pack says how many of its milestones are done, never that it is ready (QPP's: its kick-off is done).
    expect(packSentence('en', { state: 'draft', party: Q, items: 0, milestones: 6, flags: 0, done: 1 })).toBe('No item to hand over yet; 1 of the 6 milestones is done.');
    expect(packSentence('ar', { state: 'draft', party: Q, items: 0, milestones: 6, flags: 0, done: 1 })).toBe('لا عنصر يُسلَّم بعد؛ وأُنجز مَعلَم واحد من معالمها الـ6.');
    expect(packSentence('en', { state: 'draft', party: Q, items: 0, milestones: 2, flags: 0, done: 2 })).toBe('No item to hand over yet; its 2 milestones are done.');
    // An empty pack is never called ready: no item and none of its milestones done (screen review item 14).
    expect(packSentence('en', { state: 'draft', party: Q, items: 0, milestones: 6, flags: 0, done: 0 })).toBe('Nothing to hand over yet: no item, and none of the 6 milestones is done.');
    expect(packSentence('ar', { state: 'draft', party: Q, items: 0, milestones: 6, flags: 0, done: 0 })).toBe('لا شيء يُسلَّم بعد: لا عنصر، ولم يُنجز أيٌّ من معالمها الـ6.');
    // The party's name is set apart and kept whole on one line; the pack is «حزمة», feminine.
    expect(packSentence('ar', { state: 'draft', party: Q, items: 9, milestones: 1, flags: 1 })).toBe(`9 عناصر ومَعلَم واحد إلى ${setApart(Q)}؛ ويلزم البتّ في تنبيه واحد قبل الاعتماد.`);
    expect(packSentence('ar', { state: 'draft', party: Q, items: 8, milestones: 1, flags: 0 })).toBe(`8 عناصر ومَعلَم واحد إلى ${setApart(Q)}، وهي جاهزة للاعتماد.`);
    // «و» stands apart before a count in digits, as joinList writes it (screen review item 3).
    expect(packSentence('ar', { state: 'draft', party: Q, items: 0, milestones: 6, flags: 0 })).toBe(`لا عناصر و6 معالم إلى ${setApart(Q)}، وهي جاهزة للاعتماد.`);
  });

  it('answers each later state, naming a person after a dot or a colon', () => {
    expect(packSentence('en', { state: 'sent', party: Q, sentOn: '2027-03-10', answerBy: '2027-03-24' })).toBe('Given to Qamar Health Cluster on 10 March 2027; an answer is asked by 24 March 2027.');
    expect(packSentence('en', { state: 'accepted', on: '2027-03-15', name: 'Salma Rahman' })).toBe('Accepted in Almodeer on 15 March 2027 · Salma Rahman.');
    expect(packSentence('ar', { state: 'accepted', on: '2027-03-15', name: 'Salma Rahman' })).toBe(`قُبلت في التطبيق في 15 مارس 2027 · ${setApart('Salma Rahman')}.`);
    // A long reason is set in «…», its own full stop kept with it.
    expect(packSentence('ar', { state: 'returned', on: '2027-03-15', party: Q, reason: 'The user guide has no Arabic edition.' })).toBe(
      `أُعيدت في 15 مارس 2027 · ${setApart(Q)}: \u2068«The user guide has no Arabic edition.»\u2069`,
    );
    // The party's own representative reads who handed it over and by when to answer (screen review item 15).
    expect(packToPartySentence('en', { org: 'Sarab Systems', sentOn: '2027-03-10', answerBy: '2027-03-24' })).toBe('Sarab Systems handed this over on 10 March 2027; please answer by 24 March 2027.');
    expect(packSentence('en', { state: 'signed', on: '2027-03-15', copy: true })).toBe('Signed on 15 March 2027; the signed copy is in the archive.');
    expect(packSentence('en', { state: 'returned', on: '2027-03-15', party: Q, reason: 'The user guide has no Arabic edition.' })).toBe(
      'Returned on 15 March 2027 · Qamar Health Cluster: The user guide has no Arabic edition.',
    );
    expect(packSentence('en', { state: 'approved', approvedOn: '2027-03-10' })).toBe('Approved on 10 March 2027; export it or make a link, give it to them, then mark it as given.');
  });

  it('says a milestone is done with no day when none is recorded, never the day it was planned for', () => {
    const line = { name: 'Go-live', dueOn: '2026-09-30', clause: 'Clause 4.3', done: true, acceptance: { how: 'none' as const, on: null, by: null, clause: null } };
    expect(packMilestoneLine('en', { ...line, doneOn: null })).toBe('Go-live: due 30 September 2026 (Clause 4.3); done; no acceptance recorded.');
    expect(packMilestoneLine('en', { ...line, doneOn: '2026-11-03' })).toBe('Go-live: due 30 September 2026 (Clause 4.3); done on 3 November 2026; no acceptance recorded.');
    expect(packMilestoneLine('en', { ...line, done: false, doneOn: null })).toBe('Go-live: due 30 September 2026 (Clause 4.3); not done yet.');
    expect(packMilestoneLine('ar', { ...line, doneOn: null })).toContain('أُنجز');
  });

  it('writes code’s own letter in either language', () => {
    expect(codeLetter('en', { party: Q, org: 'Sarab Systems', agreement: 'Qamar lab results app agreement', answerBy: '2027-03-24' })).toBe(
      'This pack sets out what was delivered to Qamar Health Cluster by Sarab Systems under Qamar lab results app agreement, the acceptance recorded for each milestone, and the files handed over. Please review it, sign the certificate at the end and return it by 24 March 2027.',
    );
    expect(codeLetter('ar', { party: Q, org: 'Sarab Systems', agreement: null, answerBy: '2027-03-24' })).toBe(
      `تبيّن هذه الحزمة ما سُلِّم إلى ${setApart(Q)} من ${setApart('Sarab Systems')}، والقبول المسجَّل لكل مَعلَم، والملفات المسلَّمة. يُرجى مراجعتها وتوقيع الشهادة في آخرها وإعادتها بحلول 24 مارس 2027.`,
    );
  });

  it('says the archive check’s line, the changed item, the link’s history, handover met and the pack’s title', () => {
    expect(packAwaitingLine('en', { number: 1, party: Q, sentOn: '2027-03-10' })).toBe(
      'Closure pack 1 was given to Qamar Health Cluster on 10 March 2027 and has no answer yet. Once the project is archived, recording one needs it restored.',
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
    expect(packTitle('ar', { number: 1, party: Q })).toBe(`حزمة الإغلاق 1 إلى ${setApart(Q)}`);
    expect(handoverMetLine('ar', { on: '2027-03-15', party: Q, via: 'app' })).toBe(`حزمة الإغلاق قُبلت في 15 مارس 2027 · ${setApart(Q)}`);
  });

  it('answers the packs list: each pack with where it stands (screen review item 21)', () => {
    expect(packsSummary('en', [{ state: 'sent', party: Q }])).toBe('1 closure pack: given to Qamar Health Cluster, no answer yet.');
    expect(packsSummary('en', [{ state: 'returned', party: Q }, { state: 'accepted', party: Q }])).toBe('2 closure packs: returned by Qamar Health Cluster; accepted by Qamar Health Cluster.');
    expect(packsSummary('ar', [{ state: 'sent', party: Q }])).toBe(`حزمة إغلاق واحدة: سُلِّمت إلى ${setApart(Q)}، ولا رد بعد.`);
    // Anyone but the managers reads the packs shared with them alone, so an empty list says nothing of the project's.
    expect(packsSummary('en', [], true)).toBe('No closure pack has been shared with you yet.');
    expect(packsSummary('ar', [], true)).toBe('لم تُشارَك معك أي حزمة إغلاق بعد.');
    expect(packsSummary('en', [])).toBe('0 closure packs.');
  });

  it('names an item on a page by its own title and kind, never "Report: {title}" or "Document sent" (screen review item 19)', () => {
    const report = { type: 'outgoing' as const, title: 'Milestone and closure report: Go-live', kind: 'report', label: null };
    expect(packItemShownName('en', report)).toBe('Milestone and closure report: Go-live');
    expect(packItemShownKind('en', report)).toBe('Report');
    expect(packItemShownKind('en', { type: 'outgoing', kind: 'payment_request' })).toBe('Payment request');
    expect(packItemShownName('en', { type: 'outgoing', title: '30% on signing', kind: 'payment_request', label: '1' })).toBe('Payment request 1: 30% on signing');
  });

  it('names a report’s state by the verb of its own button, and a request’s by its own', () => {
    const sent = { type: 'outgoing' as const, lifecycle: 'sent' };
    expect((['en', 'ar'] as const).map((l) => [packItemState(l, { ...sent, kind: 'report' }), packItemState(l, { ...sent, kind: 'payment_request' })])).toEqual([
      ['Given', 'Sent'],
      ['مسلَّم', 'مرسَل'],
    ]);
    const report = { ...sent, kind: 'report', title: 'Monthly report', description: null, label: null, version: null, versions: null, datedOn: '2027-03-10' };
    expect(packItemLine('en', report, true)).toBe('Monthly report (report), given on 10 March 2027.');
    // The line Deputy reads stays as its recorded evaluation read it.
    expect(packItemLine('en', report)).toBe('Report: Monthly report (document sent), sent on 10 March 2027.');
  });
});

describe('the pack’s lines, numbered for the letter', () => {
  const pack = {
    organisation: 'Sarab Systems',
    party: { name: Q },
    agreement: 'Qamar lab results app agreement',
    number: 1,
    preparedOn: '2027-03-10',
    milestones: [{ name: 'Go-live', dueOn: '2026-09-30', clause: 'Clause 4.3', doneOn: '2026-10-28', acceptance: { how: 'app' as const, on: '2026-11-03', by: 'Salma Rahman', clause: null } }],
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
        text: 'Go-live: due 30 September 2026 (Clause 4.3); done on 28 October 2026; accepted in Almodeer on 3 November 2026 · Salma Rahman.',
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
    expect(lines[1]!.text).toBe(`${isolate('Go-live')}: الاستحقاق 30 سبتمبر 2026 (${isolate('Clause 4.3')})؛ أُنجز في 28 أكتوبر 2026؛ قُبل في التطبيق في 3 نوفمبر 2026 · ${isolate('Salma Rahman')}.`);
    expect(lines[6]!.text).toBe(`لا شيء مفتوح بيننا وبين ${isolate(Q)}.`);
  });

  it('writes the clause and the money of an Arabic page in the reader’s language, and keeps the lines Deputy reads as they were recorded', () => {
    const shown = packLetterLines('ar', pack, { shown: true });
    expect(shown[1]!.text).toContain(`(${clauseLabel('ar', 'Clause 4.3')})`);
    expect(shown[1]!.text).toContain('(البند 4.3)');
    expect(shown[5]!.text).toContain('840,000.00 ريال');
    const read = packLetterLines('ar', pack);
    expect(read[1]!.text).toContain(`(${isolate('Clause 4.3')})`);
    expect(read[5]!.text).toContain('SAR');
    expect(packLetterLines('en', pack, { shown: true })[5]!.text).toBe(packLetterLines('en', pack)[5]!.text);
  });
});

describe('a change request’s line in Arabic', () => {
  const change = { type: 'outgoing' as const, title: 'Show results in Arabic first', description: null, kind: 'change_request', label: '1', version: null, versions: null, lifecycle: 'signed', datedOn: '2026-06-09' };
  const pack = { organisation: 'Sarab Systems', party: { name: Q }, agreement: null, number: 1, preparedOn: '2027-03-10', milestones: [], items: [change], payments: [], open: [] };

  it('is shown with its number in its own direction, so the line reads right to left', () => {
    expect(packItemShownName('ar', change)).toBe(`${isolate('CR-1')}: ${isolate('Show results in Arabic first')}`);
    const shown = packLetterLines('ar', pack, { shown: true })[1]!;
    expect(shown.text.startsWith(`${isolate('CR-1')}: `)).toBe(true);
    // The first letter that sets the line's direction is Arabic, and a page's link to the record is the start of the line.
    expect(textDirection(shown.text, 'ltr')).toBe('rtl');
    expect(shown.text.startsWith(shown.lead!)).toBe(true);
    // English has nothing to set apart.
    expect(packItemShownName('en', change)).toBe('CR-1: Show results in Arabic first');
  });

  it('stays as recorded in the lines Deputy reads', () => {
    expect(packLetterLines('ar', pack)[1]!.text.startsWith(`CR-1: ${isolate('Show results in Arabic first')}`)).toBe(true);
  });
});

describe('a plan’s one name', () => {
  const plan = (kind: string) => ({ type: 'plan' as const, title: kind, description: null, kind, label: null, version: 1, versions: 1, lifecycle: 'approved', datedOn: '2027-05-02' });
  const pack = (kind: string) => ({ organisation: 'Sarab Systems', party: { name: Q }, agreement: null, number: 1, preparedOn: '2027-09-10', milestones: [], items: [plan(kind)], payments: [], open: [] });

  it('is the name Charter and plans gives it, on every page and file', () => {
    expect(packItemShownName('en', plan('charter'))).toBe(en.planKinds.charter);
    expect(packItemName('en', plan('charter'))).toBe('Charter');
    expect(packItemShownName('ar', plan('schedule'))).toBe(ar.planKinds.schedule);
    expect(packLetterLines('en', pack('charter'), { shown: true })[1]!.text).toContain('Charter (plan version)');
  });

  it('stays as recorded in the lines Deputy reads', () => {
    expect(packLetterLines('en', pack('charter'))[1]!.text).toContain('Project charter (plan version)');
    expect(packLetterLines('ar', pack('schedule'))[1]!.text).toContain('خط أساس الجدول');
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
