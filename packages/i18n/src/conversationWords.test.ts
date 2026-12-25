import { describe, expect, it } from 'vitest';
import { conversationRefusal, removedMessageLine, saidElsewhereName } from './conversationWords';
import { isolate } from './format';
import { ar, en } from './index';

const HANA = 'Hana Aziz';

describe('the conversation’s words', () => {
  it('say who said words added by hand, where and when, and who added them, so they never look like the person’s own post', () => {
    const said = { name: 'Sami Odeh', where: 'teams', on: '2027-03-08', by: HANA } as const;
    expect(saidElsewhereName('en', said)).toBe('Added by Hana Aziz, said by Sami Odeh');
    expect(saidElsewhereName('ar', said)).toBe(`الإضافة: ${isolate(HANA)}، والكلام لـ ${isolate('Sami Odeh')}`);
  });

  it('leave a removed message its place, and name the project manager alone when they removed it', () => {
    expect((['writer', 'quoted', 'manager'] as const).map((how) => removedMessageLine('en', how))).toEqual(['Message removed', 'Message removed', 'Removed by the project manager']);
    expect(removedMessageLine('ar', 'writer')).toBe('أُزيلت الرسالة');
  });

  it('give a refusal its words, and leave any other code to the app’s common words', () => {
    expect(conversationRefusal('en', 'tooManyAtOnce')).toBe('That is a lot at once. Try again in a minute.');
    expect(conversationRefusal('en', 'tooManyPins')).toBe('10 messages are pinned. Unpin one first.');
    expect(conversationRefusal('ar', 'tooManyFiles')).toBe('تتسع الرسالة لـ 10 ملفات كحد أقصى.');
    for (const code of ['notFound', 'toString', '', null, undefined]) expect(conversationRefusal('en', code)).toBeNull();
  });

  /** No string may say who has read, and none may count anybody's messages (docs/conversation.md section 10). */
  it('never say that anyone has read, or count who wrote', () => {
    const strings = JSON.stringify([en.conversation, ar.conversation]);
    expect(strings).not.toMatch(/\bseen\b|\bhas read\b|\bhave read\b(?! it already)|messages (?:from|by) \{|\{count\} messages(?! mention you)/i);
    expect(en.conversation.removing.body).toContain('People may have read it already.');
  });
});
