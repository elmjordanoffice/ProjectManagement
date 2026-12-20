import { describe, expect, it } from 'vitest';
import { packLetterLines, type PackLinesInput } from '@almodeer/i18n';
import { FixtureProvider } from './fixture';
import { checkHandoverLetter, draftHandoverLetter, HANDOVER_SYSTEM, MAX_LETTER_SENTENCES, renderHandoverLines, type HandoverLetterInput } from './handoverLetter';

/** A small fictional pack's lines, as code composes them. */
const PACK: HandoverLetterInput = {
  party: 'Qamar Health Cluster',
  number: 1,
  lines: [
    { ref: 'H1', kind: 'heading', text: 'Handover and acceptance from Sarab Systems to Qamar Health Cluster under Qamar lab results app agreement; closure pack 1, 10 March 2027.' },
    {
      ref: 'H2',
      kind: 'milestone',
      text: 'Go-live: due 30 September 2026 (Clause 4.3); done on 3 November 2026; accepted in Almodeer on 3 November 2026 · Salma Rahman.',
      name: 'Go-live',
      accepted: true,
      done: true,
      delivered: true,
    },
    { ref: 'H3', kind: 'item', text: 'User guide: file, approved on 3 November 2026, version 1 of 1.', name: 'User guide' },
    { ref: 'H4', kind: 'payment', text: 'Payment request 2: SAR 840,000.00, sent on 10 November 2026; no payment recorded.' },
    { ref: 'H5', kind: 'open', text: 'Nothing is still open between Qamar Health Cluster and us.' },
  ],
};
const check = (text: string, refs: string[], input = PACK) => checkHandoverLetter({ sentences: [{ text, refs }] }, input);

describe('the closure pack’s letter (section 11.1)', () => {
  it('keeps a sentence that rests on the lines it cites', () => {
    expect(check('This pack hands over the lab results app delivered to Qamar Health Cluster under the agreement.', ['H1', 'H2'])).toMatchObject({ kept: 1, dropped: 0 });
    // The heading names the document, "Handover and acceptance": on its own it licenses no state (review finding 3).
    expect(check('This pack hands over the lab results app delivered to Qamar Health Cluster under the agreement.', ['H1']).drops).toEqual(['state_word']);
    expect(check('Go-live was accepted in Almodeer on 3 November 2026.', ['h2'])).toMatchObject({ kept: 1, sentences: [{ refs: ['H2'] }] });
    expect(check('أُنجز الإطلاق وقُبل في التطبيق في ٣ نوفمبر ٢٠٢٦.', ['H2'])).toMatchObject({ kept: 1 });
  });

  it('drops a figure or a date none of its cited lines holds, as "Kept 2, dropped 1" counts it', () => {
    const letter = checkHandoverLetter(
      {
        sentences: [
          { text: 'This pack hands over the lab results app delivered to Qamar Health Cluster under the agreement.', refs: ['H1', 'H2'] },
          { text: 'Go-live was accepted in Almodeer on 3 November 2026.', refs: ['H2'] },
          { text: 'The app now serves 14 clinics.', refs: ['H1'] },
        ],
      },
      PACK,
    );
    expect([letter.kept, letter.dropped, letter.drops]).toEqual([2, 1, ['unsupported_value']]);
    expect(check('Go-live was accepted on 4 November 2026.', ['H2']).drops).toEqual(['unsupported_value']);
  });

  it('says accepted, signed, handed over, paid, complete or done only when a cited line says so', () => {
    expect(check('Payment request 2 was paid.', ['H4']).drops).toEqual(['state_word']);
    expect(check('The user guide was signed.', ['H3']).drops).toEqual(['state_word']);
    expect(check('The work is complete.', ['H5']).drops).toEqual(['state_word']);
    expect(check('سُدِّد طلب الدفعة 2.', ['H4']).drops).toEqual(['state_word']);
    expect(check('Go-live was accepted.', ['H3']).drops).toEqual(['state_word']);
  });

  it('says every milestone was accepted only when every milestone’s line says so', () => {
    const notAll: HandoverLetterInput = { ...PACK, lines: [...PACK.lines, { ref: 'H6', kind: 'milestone', text: 'Training: due 15 October 2026; delivered on 15 October 2026; no acceptance recorded.', accepted: false }] };
    expect(check('All milestones were accepted, Go-live in Almodeer.', ['H2'], notAll).drops).toEqual(['all_accepted']);
    expect(check('قُبلت جميع المعالم في التطبيق.', ['H2'], notAll).drops).toEqual(['all_accepted']);
    expect(check('All milestones were accepted, Go-live in Almodeer.', ['H2']).kept).toBe(1);
  });

  it('drops the first person, a greeting or signature, thanks, judging words and any instruction to the party', () => {
    for (const [text, why] of [
      ['We handed over the user guide.', 'person'],
      ['Dear Qamar Health Cluster, the pack hands over the user guide.', 'person'],
      ['Thank you for accepting Go-live.', 'person'],
      ['Go-live was successfully accepted in Almodeer.', 'person'],
      ['Please sign the certificate in section 6.', 'instruction'],
      ['Your team accepted Go-live in Almodeer.', 'instruction'],
      ['يُرجى توقيع الشهادة.', 'instruction'],
      ['نحن سلّمنا دليل المستخدم.', 'person'],
    ] as const) {
      expect([text, check(text, ['H1', 'H2', 'H3']).drops]).toEqual([text, [why]]);
    }
  });

  it('drops a sentence citing nothing or a line it was not given, and counts sentences past four as dropped', () => {
    expect(check('The pack hands over the user guide.', []).drops).toEqual(['no_ref']);
    expect(check('The pack hands over the user guide.', ['H9']).drops).toEqual(['unknown_ref']);
    const five = Array.from({ length: MAX_LETTER_SENTENCES + 1 }, () => ({ text: 'The handover covers the user guide.', refs: ['H1', 'H3'] }));
    expect(checkHandoverLetter({ sentences: five }, PACK)).toMatchObject({ kept: 4, dropped: 1 });
  });

  it('asks with the pack’s numbered lines and the rules, and checks what comes back', async () => {
    expect(renderHandoverLines(PACK)).toContain('H2 (milestone): Go-live: due 30 September 2026');
    expect(HANDOVER_SYSTEM).toMatch(/Never invent a date/);
    const provider = new FixtureProvider({ draft_handover_letter: () => ({ sentences: [{ text: 'The app now serves 14 clinics.', refs: ['H1'] }] }) });
    const out = await draftHandoverLetter(provider, PACK, 'en', { effort: 'medium' });
    expect([out.letter.kept, out.letter.dropped, out.replayed]).toEqual([0, 1, true]);
  });
});

describe('the Arabic of the checks', () => {
  it('reads «دُفع» as paid but never the «دفعة» of an instalment', () => {
    const lines: HandoverLetterInput = { party: 'Qamar Health Cluster', number: 1, lines: [{ ref: 'H1', kind: 'payment', text: 'طلب الدفعة 2: 840,000.00 ريال، أُرسلت في 10 نوفمبر 2026؛ لم يُسجَّل سداد.' }] };
    expect(checkHandoverLetter({ sentences: [{ text: 'دُفع طلب الدفعة 2.', refs: ['H1'] }] }, lines).drops).toEqual(['state_word']);
    expect(checkHandoverLetter({ sentences: [{ text: 'أُرسل طلب الدفعة 2 في 10 نوفمبر 2026.', refs: ['H1'] }] }, lines).kept).toBe(1);
  });
});

/**
 * The review of Phase 5 (finding 3): the heading line licensed "accepted" and "handed over" about anything, and a
 * line saying "no acceptance recorded" or "not done yet" licensed "accepted" and "done". The state words are now
 * checked against the facts of the milestones a sentence names, the heading is out of the pool, and those phrases
 * are read as saying the state is not so. The pack is the review's: Go-live accepted in Almodeer, Training
 * delivered with no acceptance recorded, Data migration not done; lines as the server composes them.
 */
describe('the state words against the milestones’ facts (review finding 3)', () => {
  const pack: PackLinesInput = {
    organisation: 'Sarab Systems',
    party: { name: 'Qamar Health Cluster' },
    agreement: 'Agreement',
    number: 1,
    preparedOn: '2027-03-10',
    milestones: [
      { name: 'Go-live', dueOn: '2026-09-30', clause: 'Clause 4.3', doneOn: '2026-11-03', acceptance: { how: 'app', on: '2026-11-03', by: 'Salma Rahman', clause: null } },
      { name: 'Training', dueOn: '2026-10-30', clause: null, doneOn: '2026-10-28', acceptance: { how: 'delivered', on: '2026-10-28', by: null, clause: null } },
      { name: 'Data migration', dueOn: '2027-04-30', clause: null, doneOn: null, acceptance: { how: 'none', on: null, by: null, clause: null } },
    ],
    items: [{ type: 'file', title: 'User guide', description: null, kind: 'deliverable', label: null, version: 1, versions: 1, lifecycle: 'approved', datedOn: '2026-11-03' }],
    payments: [],
    open: [],
  };
  const letter = (language: 'en' | 'ar', text: string, refs: string[]) =>
    checkHandoverLetter({ sentences: [{ text, refs }] }, { party: 'Qamar Health Cluster', number: 1, lines: packLetterLines(language, pack) });

  it('drops the review’s English sentences: accepted of a milestone delivered with no acceptance, handed over on the heading alone, done of one not done', () => {
    // H1 heading, H2 Go-live, H3 Training, H4 Data migration, H5 the user guide, H6 nothing open.
    for (const [text, refs] of [
      ['Training was accepted on 28 October 2026.', ['H3']],
      ['Training and data migration were accepted and handed over.', ['H1']],
      ['Data migration is done.', ['H4']],
      ['Training was accepted on 3 November 2026.', ['H2', 'H3']],
      ['Data migration was handed over.', ['H4', 'H5']],
      ['Training is complete and accepted.', ['H3']],
      ['Go-live and Training were accepted in Almodeer on 3 November 2026.', ['H2', 'H3']],
    ] as const) {
      expect([text, letter('en', text, [...refs]).drops]).toEqual([text, ['state_word']]);
    }
  });

  it('drops the review’s Arabic sentences, and their kind, by the cited milestones’ facts', () => {
    for (const [text, refs] of [
      ['قُبل التدريب في 28 أكتوبر 2026.', ['H3']],
      ['سُلِّم ترحيل البيانات وقُبل.', ['H1']],
      ['أُنجز ترحيل البيانات.', ['H4']],
      ['قُبل Training في 28 أكتوبر 2026.', ['H2', 'H3']],
    ] as const) {
      expect([text, letter('ar', text, [...refs]).drops]).toEqual([text, ['state_word']]);
    }
  });

  it('keeps what the cited lines say, “no acceptance recorded” and “not done yet” among it, in both languages', () => {
    for (const [language, text, refs] of [
      ['en', 'Go-live was accepted in Almodeer on 3 November 2026.', ['H2']],
      ['en', 'Training was delivered on 28 October 2026, with no acceptance recorded yet.', ['H3']],
      ['en', 'Data migration, due 30 April 2027, is not done yet.', ['H4']],
      ['en', 'The pack hands over the user guide.', ['H1', 'H5']],
      ['en', 'Go-live was accepted on 3 November 2026; Training was handed over on 28 October 2026.', ['H2', 'H3']],
      ['ar', 'قُبل الإطلاق في التطبيق في 3 نوفمبر 2026.', ['H2']],
      ['ar', 'سُلِّم التدريب في 28 أكتوبر 2026، ولم يُسجَّل قبوله بعد.', ['H3']],
      ['ar', 'لم يُنجز بعد ترحيل البيانات، والاستحقاق 30 أبريل 2027.', ['H4']],
      ['ar', 'يُسلِّم الملف دليل المستخدم.', ['H1', 'H5']],
    ] as const) {
      expect([language, text, letter(language, text, [...refs]).kept]).toEqual([language, text, 1]);
    }
  });

  it('reads a name as what a sentence is about, never as a state: an item titled with a state word states nothing', () => {
    const certificate: PackLinesInput = { ...pack, items: [{ ...pack.items[0]!, title: 'Acceptance certificate', kind: 'approval', lifecycle: 'signed' }] };
    const lines = packLetterLines('en', certificate);
    const kept = checkHandoverLetter({ sentences: [{ text: 'The pack hands over the signed acceptance certificate.', refs: ['H5'] }] }, { party: 'Qamar Health Cluster', number: 1, lines });
    expect(kept.kept).toBe(1);
  });
});
