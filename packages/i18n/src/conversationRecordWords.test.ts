import { describe, expect, it } from 'vitest';
import {
  addButton,
  cardButton,
  conversationRecordRefusal,
  fromChannelLine,
  removingRecordLine,
  saidLaterLine,
  speakerAgreedLine,
  thingsSaidOnToday,
} from './conversationRecordWords';
import { isolate } from './format';
import { ar, en } from './index';

const YOUSEF = 'Yousef Karim';

describe('the words for what is said and becomes a record', () => {
  it('tell a manager on Today how much of what was said waits to be recorded', () => {
    expect([1, 2].map((n) => thingsSaidOnToday('en', n))).toEqual(['1 thing said is not recorded yet.', '2 things said are not recorded yet.']);
    expect([2, 3].map((n) => thingsSaidOnToday('ar', n))).toEqual(['أمران قيلا ولم يُسجَّلا بعد.', '3 أمور قيلت ولم تُسجَّل بعد.']);
    expect(thingsSaidOnToday('en', 0)).toBeNull();
  });

  it('put what Deputy read before the person who said it, and their word before the managers', () => {
    expect(speakerAgreedLine('en', YOUSEF)).toBe('Yousef Karim: that’s right');
    expect(speakerAgreedLine('ar', YOUSEF)).toBe(`${isolate(YOUSEF)}: هذا صحيح`);
  });

  it('say on the button the day it records, and open the sheet for a card that does not say all it would record', () => {
    const plan = { kind: 'commitment', inBacklog: false, due: '2027-03-11', today: '2027-03-10' } as const;
    expect([addButton('en', plan), addButton('ar', plan)]).toEqual(['Add to the plan, due Thursday 11 March', 'إضافة إلى الخطة، والاستحقاق الخميس 11 مارس']);
    expect(addButton('en', { ...plan, today: '2026-12-22' })).toBe('Add to the plan, due Thursday 11 March 2027');
    expect(addButton('en', { ...plan, kind: 'task', due: null })).toBe('Add to the plan');
    expect(addButton('en', { ...plan, inBacklog: true })).toBe('Add to the backlog');
    expect((['decision', 'risk', 'lesson', 'request'] as const).map((kind) => addButton('en', { ...plan, kind }))).toEqual(['Add to the decision log', 'Add to the register', 'Add to the register', 'Add to the change log']);

    const card = { ...plan, needsTitle: false, gap: null };
    expect(cardButton('en', card)).toEqual({ opensSheet: false, words: 'Add to the plan, due Thursday 11 March' });
    for (const not of [{ needsTitle: true }, { due: null, gap: 'dueNeeded' }]) {
      expect(cardButton('en', { ...card, ...not })).toEqual({ opensSheet: true, words: 'Check and add…' });
      expect(cardButton('ar', { ...card, ...not })).toEqual({ opensSheet: true, words: 'مراجعة وإضافة…' });
    }
    expect([saidLaterLine('en', '2027-03-10'), saidLaterLine('ar', '2027-03-10')]).toEqual(['Said later, on 10 March 2027. It may change the day.', 'قيل لاحقًا، يوم 10 مارس 2027، وقد يغيّر الموعد.']);
  });

  it('say, before a message is removed, that its record stays', () => {
    expect(removingRecordLine('en', { kind: 'commitment', title: 'Send the interface list' })).toBe(
      'This became a commitment: Send the interface list. The commitment stays, and the project’s managers keep the words it was made from.',
    );
    expect(removingRecordLine('en', { kind: 'decision', title: 'When do the clinicians see it?' })).toBe(
      'This became a decision: When do the clinicians see it? The decision stays, and the project’s managers keep the words it was made from.',
    );
    expect(removingRecordLine('ar', { kind: 'risk', title: 'تأخر الربط' })).toBe(`أصبحت هذه الرسالة خطرًا: ${isolate('تأخر الربط')}. يبقى الخطر، ويحتفظ مديرو المشروع بالكلمات التي جاء منها.`);
  });

  it('say on a record’s own page where it came from, and which day', () => {
    expect([fromChannelLine('en', '2027-03-08'), fromChannelLine('ar', '2027-03-08')]).toEqual(['From the team channel · 8 March 2027', 'من قناة الفريق · 8 مارس 2027']);
  });

  it('give a refusal its words, and leave any other code to the common words', () => {
    expect(conversationRecordRefusal('en', 'dueNeeded')).toBe('A commitment in the plan needs the day it is due.');
    expect(conversationRecordRefusal('ar', 'alreadyProposed')).toBe('لهذه الرسالة اقتراح سابق ينتظر أحد مديري المشروع.');
    for (const code of ['notFound', 'messageRemoved', 'toString', null, undefined]) expect(conversationRecordRefusal('en', code)).toBeNull();
  });

  /** Deputy suggests and people decide, and nothing says who wrote how much (docs/conversation.md sections 10 and 12). */
  it('never say that Deputy decided, or count anyone’s messages', () => {
    const strings = JSON.stringify([en.conversationRecords, ar.conversationRecords]);
    expect(strings).not.toMatch(/Deputy (?:recorded|decided|made|confirmed)|messages (?:from|by) \{|\{count\} messages|\bscore|\brating/i);
    expect(strings).not.toMatch(/(?:سجّل|قرر|أكد) النائب/);
  });
});
