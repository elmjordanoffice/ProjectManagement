import { describe, expect, it } from 'vitest';
import {
  addButton, becameLine, cardButton, conversationRecordRefusal, dateFromLine, deputyReadLine, fromChannelLine, cameFromChannelLine, removingRecordLine, saidLaterLine, sheetLead, speakerAgreedLine,
  thingsSaidLine, thingsSaidOnToday, yourCommitmentLine,
} from './conversationRecordWords';
import { isolate } from './format';
import { ar, en } from './index';

const YOUSEF = 'Yousef Karim';
const NONE = { tasks: 0, decisions: 0, risksAndIssues: 0, lessons: 0, requests: 0 };

describe('the words for what is said and becomes a record', () => {
  it('open the channel with what waits to be recorded, for a manager', () => {
    const line = (locale: 'en' | 'ar', waiting: number, recorded = 0) => thingsSaidLine(locale, { does: 'record', waiting, recorded });
    expect([1, 2].map((n) => line('en', n))).toEqual(['1 thing said here is not recorded yet.', '2 things said here are not recorded yet.']);
    expect([1, 2, 3, 12, 100].map((n) => line('ar', n))).toEqual([
      'أمر واحد قيل هنا ولم يُسجَّل بعد.',
      'أمران قيلا هنا ولم يُسجَّلا بعد.',
      '3 أمور قيلت هنا ولم تُسجَّل بعد.',
      '12 أمرًا قيلت هنا ولم تُسجَّل بعد.',
      '100 أمر قيلت هنا ولم تُسجَّل بعد.',
    ]);
    expect(line('en', 0, 2)).toBe('Nothing waits to be recorded. 2 records came from this channel.');
    expect(line('ar', 0, 2)).toBe('لا شيء ينتظر التسجيل. نتج عن هذه القناة سجلان.');
    expect(line('en', 0)).toBe('Nothing waits to be recorded.');
    expect([1, 2].map((n) => thingsSaidOnToday('en', n))).toEqual(['1 thing said is not recorded yet.', '2 things said are not recorded yet.']);
    expect([2, 3].map((n) => thingsSaidOnToday('ar', n))).toEqual(['أمران قيلا ولم يُسجَّلا بعد.', '3 أمور قيلت ولم تُسجَّل بعد.']);
    expect(thingsSaidOnToday('en', 0)).toBeNull();
  });

  it('open it for a team member with what may be theirs, else with what came of the channel', () => {
    const line = (locale: 'en' | 'ar', waiting: number, recorded = 0) => thingsSaidLine(locale, { does: 'propose', waiting, recorded });
    expect([1, 2].map((n) => line('en', n))).toEqual(['1 thing you said may be a commitment.', '2 things you said may be commitments.']);
    expect([1, 2, 3, 12, 100].map((n) => line('ar', n))).toEqual([
      'أمر واحد مما قلته قد يكون التزامًا.',
      'أمران مما قلته قد يكونان التزامين.',
      '3 أمور مما قلته قد تكون التزامات.',
      '12 أمرًا مما قلته قد تكون التزامات.',
      '100 أمر مما قلته قد تكون التزامات.',
    ]);
    expect([0, 1, 5].map((n) => line('en', 0, n))).toEqual(['Nothing recorded from this channel yet.', '1 record came from this channel.', '5 records came from this channel.']);
    expect([1, 3, 12, 100].map((n) => line('ar', 0, n))).toEqual([
      'نتج عن هذه القناة سجل واحد.',
      'نتجت عن هذه القناة 3 سجلات.',
      'نتج عن هذه القناة 12 سجلًا.',
      'نتج عن هذه القناة 100 سجل.',
    ]);
    expect(thingsSaidLine('en', { does: null, waiting: 0, recorded: 2 })).toBe('2 records came from this channel.');
  });

  it('say what the conversation became, leaving out what it did not', () => {
    expect(cameFromChannelLine('en', { ...NONE, tasks: 2, decisions: 1, risksAndIssues: 1, lessons: 3 })).toBe('2 commitments and tasks, 1 decision, 1 risk or issue and 3 lessons came from this channel.');
    expect(cameFromChannelLine('en', { ...NONE, tasks: 1, requests: 1 })).toBe('1 commitment or task and 1 client request came from this channel.');
    expect(cameFromChannelLine('en', NONE)).toBe('Nothing recorded from this channel yet.');
    // «و» joins a word and stands apart before a figure.
    expect(cameFromChannelLine('ar', { tasks: 3, decisions: 1, risksAndIssues: 12, lessons: 2, requests: 1 })).toBe(
      'نتج عن هذه القناة: 3 من الالتزامات والمهام، وقرار واحد، و 12 من المخاطر والمشكلات، ودرسان، وطلب واحد من العميل.',
    );
    expect(cameFromChannelLine('ar', { ...NONE, decisions: 11 })).toBe('نتج عن هذه القناة: 11 قرارًا.');
  });

  it('open the sheet with who owes it and by when, or ask', () => {
    const commitment = { kind: 'commitment', name: YOUSEF, due: '2027-03-11', inBacklog: false } as const;
    expect(sheetLead('en', commitment)).toBe('A commitment by Yousef Karim, due Thursday, 11 March 2027.');
    expect(sheetLead('ar', commitment)).toBe(`التزام، المسؤول: ${isolate(YOUSEF)}، والاستحقاق الخميس، 11 مارس 2027.`);
    expect(sheetLead('en', { ...commitment, due: null })).toBe('A commitment by Yousef Karim. When is it due?');
    expect(sheetLead('ar', { ...commitment, due: null })).toBe(`التزام، المسؤول: ${isolate(YOUSEF)}. ما موعد استحقاقه؟`);
    expect(sheetLead('en', { ...commitment, due: null, inBacklog: true })).toBe('A commitment by Yousef Karim. Its sprint sets the date.');
    expect(sheetLead('en', { ...commitment, name: null })).toBe('A commitment. Who owes it?');
    expect(sheetLead('en', { ...commitment, kind: 'task', name: null })).toBe('A task, with no owner yet.');
    expect(sheetLead('en', { ...commitment, kind: 'request', name: 'Khalid Mansour' })).toBe('A request by Khalid Mansour.');
    expect(sheetLead('ar', { ...commitment, kind: 'lesson' })).toBe('درس يستحق الحفظ.');
    expect(dateFromLine('en', { words: 'by Thursday', on: '2027-03-08' })).toBe('“by Thursday”, said on 8 March 2027');
    expect(dateFromLine('ar', { words: 'يوم الخميس', on: '2027-03-08' })).toBe(`من «${isolate('يوم الخميس')}» في كلام يوم 8 مارس 2027`);
  });

  it('put what Deputy read before the person who said it, and their word before the managers', () => {
    expect(yourCommitmentLine('en', { title: 'Send the interface list', due: '2027-03-11' })).toBe('Deputy read this as your commitment: Send the interface list, due Thursday, 11 March 2027.');
    // Called by the sentence itself, it does not say "by Thursday" twice.
    expect(yourCommitmentLine('en', { title: 'I will send the interface list by Thursday', due: '2027-03-11' })).toBe('Deputy read this as your commitment: I will send the interface list by Thursday, due Thursday, 11 March 2027.');
    expect(yourCommitmentLine('en', { title: 'Send the interface list', due: null })).toBe('Deputy read this as your commitment: Send the interface list.');
    expect(yourCommitmentLine('ar', { title: 'إرسال قائمة الواجهات', due: null })).toBe(`قرأ النائب في هذا الكلام التزامًا عليك: ${isolate('إرسال قائمة الواجهات')}.`);
    expect(speakerAgreedLine('en', YOUSEF)).toBe('Yousef Karim: that’s right');
    expect(speakerAgreedLine('ar', YOUSEF)).toBe(`${isolate(YOUSEF)}: هذا صحيح`);
    expect(deputyReadLine('en', '2027-03-10')).toBe('Deputy read this channel up to 10 March 2027.');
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

  it('link a message and its record both ways', () => {
    expect(becameLine('en', { kind: 'commitment', due: '2027-03-11' })).toBe('Commitment · Due 11 March 2027');
    expect(becameLine('ar', { kind: 'commitment', due: '2027-03-11' })).toBe('التزام · الاستحقاق 11 مارس 2027');
    expect([becameLine('en', { kind: 'commitment', due: null }), becameLine('en', { kind: 'request', due: null })]).toEqual(['Commitment', 'Client request']);
    expect(fromChannelLine('en', '2027-03-08')).toBe('From the team channel · 8 March 2027');
    expect(fromChannelLine('ar', '2027-03-08')).toBe('من قناة الفريق · 8 مارس 2027');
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
