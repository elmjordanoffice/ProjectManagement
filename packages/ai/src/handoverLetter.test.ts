import { describe, expect, it } from 'vitest';
import { FixtureProvider } from './fixture';
import { checkHandoverLetter, draftHandoverLetter, HANDOVER_SYSTEM, MAX_LETTER_SENTENCES, renderHandoverLines, type HandoverLetterInput } from './handoverLetter';

/** A small fictional pack's lines, as code composes them. */
const PACK: HandoverLetterInput = {
  party: 'Qamar Health Cluster',
  number: 1,
  lines: [
    { ref: 'H1', kind: 'heading', text: 'Handover and acceptance from Sarab Systems to Qamar Health Cluster under Qamar lab results app agreement; closure pack 1, 10 March 2027.' },
    { ref: 'H2', kind: 'milestone', text: 'Go-live: due 30 September 2026 (Clause 4.3); done on 3 November 2026; accepted in Almodeer on 3 November 2026 · Salma Rahman.', accepted: true },
    { ref: 'H3', kind: 'item', text: 'User guide: file, approved on 3 November 2026, version 1 of 1.' },
    { ref: 'H4', kind: 'payment', text: 'Payment request 2: SAR 840,000.00, sent on 10 November 2026; no payment recorded.' },
    { ref: 'H5', kind: 'open', text: 'Nothing is still open between Qamar Health Cluster and us.' },
  ],
};
const check = (text: string, refs: string[], input = PACK) => checkHandoverLetter({ sentences: [{ text, refs }] }, input);

describe('the closure pack’s letter (section 11.1)', () => {
  it('keeps a sentence that rests on the lines it cites', () => {
    expect(check('This pack hands over the lab results app delivered to Qamar Health Cluster under the agreement.', ['H1'])).toMatchObject({ kept: 1, dropped: 0 });
    expect(check('Go-live was accepted in Almodeer on 3 November 2026.', ['h2'])).toMatchObject({ kept: 1, sentences: [{ refs: ['H2'] }] });
    expect(check('أُنجز الإطلاق وقُبل في التطبيق في ٣ نوفمبر ٢٠٢٦.', ['H2'])).toMatchObject({ kept: 1 });
  });

  it('drops a figure or a date none of its cited lines holds, as "Kept 2, dropped 1" counts it', () => {
    const letter = checkHandoverLetter(
      {
        sentences: [
          { text: 'This pack hands over the lab results app delivered to Qamar Health Cluster under the agreement.', refs: ['H1'] },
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
