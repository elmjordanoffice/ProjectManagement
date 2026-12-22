import { describe, expect, it } from 'vitest';
import { channelReadersLine, conversationRefusal, mentionsLine, removedMessageLine, repliesPhrase, saidElsewhereLine, saidElsewhereName } from './conversationWords';
import { isolate } from './format';
import { ar, en } from './index';

const [LAYLA, HANA, YOUSEF] = ['Layla Haddad', 'Hana Aziz', 'Yousef Karim'];

describe('the conversation’s words', () => {
  it('say who reads the channel, and Deputy only when it does', () => {
    expect(channelReadersLine('en', [LAYLA!, HANA!, YOUSEF!], true)).toBe('Read by Layla Haddad, Hana Aziz and Yousef Karim. Deputy reads it too and suggests commitments and decisions.');
    expect(channelReadersLine('en', [LAYLA!, HANA!], false)).toBe('Read by Layla Haddad and Hana Aziz.');
    // «و» stands apart before Latin letters, and joins an Arabic name.
    expect(channelReadersLine('ar', [LAYLA!, HANA!, YOUSEF!], true)).toBe(
      `يقرؤها: ${isolate(LAYLA!)} و ${isolate(HANA!)} و ${isolate(YOUSEF!)}. ويقرؤها النائب أيضًا ويقترح الالتزامات والقرارات.`,
    );
    expect(channelReadersLine('ar', [LAYLA!, 'هناء عزيز'], false)).toBe(`يقرؤها: ${isolate(LAYLA!)} و${isolate('هناء عزيز')}.`);
  });

  it('say who said words added by hand, where and when, and who added them, so they never look like the person’s own post', () => {
    const said = { name: 'Sami Odeh', where: 'teams', on: '2027-03-08', by: HANA! } as const;
    expect(saidElsewhereLine('en', said)).toBe('Sami Odeh, in Teams on 8 March 2027 · added by Hana Aziz');
    expect(saidElsewhereLine('en', { ...said, where: 'phone' })).toBe('Sami Odeh, by phone on 8 March 2027 · added by Hana Aziz');
    expect(saidElsewhereLine('ar', said)).toBe(`${isolate('Sami Odeh')}، عبر Teams في 8 مارس 2027 · الإضافة: ${isolate(HANA!)}`);
    expect(saidElsewhereName('en', said)).toBe('Added by Hana Aziz, said by Sami Odeh');
    expect(saidElsewhereName('ar', said)).toBe(`الإضافة: ${isolate(HANA!)}، والكلام لـ ${isolate('Sami Odeh')}`);
    // Someone nobody names any more is said so, never left as a gap.
    expect(saidElsewhereLine('en', { ...said, name: null })).toBe('Someone who has left, in Teams on 8 March 2027 · added by Hana Aziz');
  });

  it('count replies and the reader’s own mentions with every Arabic plural form', () => {
    expect([1, 2, 5].map((n) => repliesPhrase('en', n))).toEqual(['1 reply', '2 replies', '5 replies']);
    expect([0, 1, 2, 3, 12, 100].map((n) => repliesPhrase('ar', n))).toEqual(['لا ردود', 'رد واحد', 'ردّان', '3 ردود', '12 ردًا', '100 رد']);
    expect([1, 4].map((n) => mentionsLine('en', n))).toEqual(['1 message mentions you.', '4 messages mention you.']);
    expect([1, 2, 3, 12, 100].map((n) => mentionsLine('ar', n))).toEqual([
      'رسالة واحدة فيها إشارة إليك.',
      'رسالتان فيهما إشارة إليك.',
      '3 رسائل فيها إشارة إليك.',
      '12 رسالة فيها إشارة إليك.',
      '100 رسالة فيها إشارة إليك.',
    ]);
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
