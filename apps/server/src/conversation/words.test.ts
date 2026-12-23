/**
 * What the conversation's rules can answer, and the words for it: a refusal or a place with no words would
 * reach a screen as a bare name, and a limit written in a sentence has to be the limit that is kept.
 */
import { describe, expect, it } from 'vitest';
import { CONVERSATION_LIMITS, CONVERSATION_REFUSALS, SAID_WHERE } from '@almodeer/domain';
import { ar, conversationRefusal, en, formatNumber } from '@almodeer/i18n';

describe('the conversation’s rules in words', () => {
  it('says every refusal in both languages, and words none that cannot happen', () => {
    for (const words of [en, ar]) expect(Object.keys(words.conversation.refusals).sort()).toEqual([...CONVERSATION_REFUSALS].sort());
  });

  it('names every place something can be said', () => {
    for (const words of [en, ar]) {
      expect(Object.keys(words.conversation.said.places).sort()).toEqual([...SAID_WHERE].sort());
      expect(Object.keys(words.conversation.said.line).sort()).toEqual([...SAID_WHERE].sort());
    }
  });

  it('writes the limits that are kept', () => {
    const L = CONVERSATION_LIMITS;
    for (const locale of ['en', 'ar'] as const) {
      const said = [
        ['messageTooLong', L.words],
        ['tooManyFiles', L.files],
        ['badReferences', L.records],
        ['badLastDay', L.announcementDaysAtMost],
        ['tooManyAnnouncements', L.announcements],
        ['tooManyPins', L.pins],
      ] as const;
      for (const [refusal, limit] of said) expect(conversationRefusal(locale, refusal), refusal).toContain(formatNumber(locale, limit));
      expect((locale === 'ar' ? ar : en).conversation.files.tooLarge).toContain(formatNumber(locale, L.fileBytes / 1024 / 1024));
    }
  });
});
