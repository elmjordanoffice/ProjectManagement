/**
 * What turning a message into a record can answer, and the words for it: a refusal or a kind with no words
 * would reach a screen as a bare name.
 */
import { describe, expect, it } from 'vitest';
import { CONVERSATION_RECORD_REFUSALS, RECORD_KINDS } from '@almodeer/domain';
import { ar, en } from '@almodeer/i18n';

describe('a message’s way to a record in words', () => {
  it('says every refusal in both languages, and words none that cannot happen', () => {
    for (const words of [en, ar]) expect(Object.keys(words.conversationRecords.refusals).sort()).toEqual([...CONVERSATION_RECORD_REFUSALS].sort());
  });

  it('names every kind a message can become, and says what stays when the message goes', () => {
    for (const words of [en, ar]) {
      const { kinds, removing } = words.conversationRecords;
      expect(Object.keys(kinds).sort()).toEqual([...RECORD_KINDS].sort());
      expect(Object.keys(removing).filter((k) => k !== 'waits').sort()).toEqual([...RECORD_KINDS].sort());
    }
  });
});
