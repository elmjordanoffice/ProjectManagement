import { describe, expect, it } from 'vitest';
import {
  alikeRecords, draftGap, draftTitle, kindsOffered, LinkMessageSchema, madeOfTheSame, onePromise, phaseUnderWay, ProposeRecordSchema, RECORD_KINDS, RecordDraftSchema, recordKindNow, RecordMessageSchema, repeatsRecord, titleFrom,
  turnsInto,
  type RecordDraft,
} from './messageRecords';
import { ORG_ROLES, PROJECT_ROLES } from './roles';

const ID = (n: number) => `01a2309f-0000-7000-8000-${String(n).padStart(12, '0')}`;

describe('who turns a message into a record', () => {
  it('the managers record, a team member proposes, and no one else does either', () => {
    for (const orgRole of ORG_ROLES)
      for (const projectRole of [...PROJECT_ROLES, null]) {
        const ours = orgRole !== 'guest';
        const expected = !ours ? null : projectRole === 'manager' || projectRole === 'co_manager' ? 'record' : projectRole === 'team' ? 'propose' : null;
        expect([orgRole, projectRole, turnsInto({ orgRole, projectRole }, false)]).toEqual([orgRole, projectRole, expected]);
        expect(turnsInto({ orgRole, projectRole }, true)).toBeNull();
      }
  });

  it('a client request is offered for the words of a client’s or a vendor’s person alone', () => {
    expect(kindsOffered('internal')).toEqual(['commitment', 'task', 'decision', 'risk', 'issue', 'lesson']);
    expect(kindsOffered(null)).not.toContain('request');
    expect(kindsOffered('sponsor')).not.toContain('request');
    expect(kindsOffered('client')).toEqual([...RECORD_KINDS]);
    expect(kindsOffered('vendor')).toContain('request');
  });
});

describe('the title code takes from a message', () => {
  it.each([
    ['Section 5 is half written. I will send the interface list by Thursday.', 'Section 5 is half written'],
    ['Decided: the clinicians see the booking flow before the design review, not after it.', 'Decided: the clinicians see the booking flow before the design review, not after it'],
    ['Does anyone have the list of clinics?', 'Does anyone have the list of clinics?'],
    ['Version 2.1 is out\nAnd the notes follow.', 'Version 2.1 is out'],
    ['Thanks! I will do it.', 'Thanks'],
    ['Can @Layla Haddad send it to a@b.example?', 'Can Layla Haddad send it to a@b.example?'],
    ['هل يمكن إظهار توفّر الدواء؟ سؤال بالهاتف.', 'هل يمكن إظهار توفّر الدواء؟'],
    ['  سأرسل القائمة   يوم الخميس.  ', 'سأرسل القائمة يوم الخميس'],
    ['', ''],
  ])('is its first sentence: %s', (words, title) => {
    expect(titleFrom(words)).toBe(title);
  });

  it('is the sentence that holds the date, when the message names one', () => {
    const words = 'Section 5 is half written. I will send the interface list by Thursday.';
    expect(titleFrom(words, 'by Thursday')).toBe('I will send the interface list by Thursday');
    expect(titleFrom('القسم الخامس نصفه مكتوب. سأرسل قائمة الواجهات يوم الخميس.', 'يوم الخميس')).toBe('سأرسل قائمة الواجهات يوم الخميس');
    // Words that stand in no one sentence leave it the first.
    expect(titleFrom(words, 'by Friday')).toBe('Section 5 is half written');
  });

  it('is cut at 120 characters between two words', () => {
    const long = `${'word '.repeat(40)}end.`;
    const title = titleFrom(long);
    expect([...title].length).toBeLessThanOrEqual(120);
    expect(title).toMatch(/^(?:word )+word…$/);
    expect([...titleFrom('x'.repeat(300))].length).toBe(120);
  });
});

describe('"Already in the project"', () => {
  const plan = [
    { id: 'a', title: 'Set up development and test environments' },
    { id: 'b', title: 'Test messaging between clinics' },
    { id: 'c', title: 'Training' },
    { id: 'd', title: 'Prepare the solution design document' },
    { id: 'e', title: 'Interface specifications' },
  ];
  const ids = (words: string, named?: string[]) => alikeRecords(words, plan, new Set(named)).map((r) => r.id);

  it('finds titles that share two telling words, or their only one, those named first', () => {
    expect(ids('If the test environments are not open by the end of the month, we cannot test messaging with real data.')).toEqual(['a', 'b']);
    expect(ids('When is the training?')).toEqual(['c']);
    expect(ids('Does anyone have the list of clinics?')).toEqual([]);
    expect(ids('This is what holds messaging up', ['d'])).toEqual(['d']);
    // Sharing only words every text has says nothing.
    expect(ids('We will do this and that with the document')).toEqual([]);
  });

  it('reads Arabic words with or without what is joined to them, and gives three at most', () => {
    const arabic = [
      { id: 'a', title: 'إعداد بيئات التطوير والاختبار' },
      { id: 'b', title: 'مراجعة التصميم' },
      { id: 'c', title: 'مراجعة تصميم الواجهات' },
      { id: 'd', title: 'تصميم الواجهات ومراجعة العقود' },
      { id: 'e', title: 'تصميم ومراجعة' },
    ];
    expect(alikeRecords('إن لم تُفتح بيئات الاختبار قبل نهاية الشهر فلن نختبر الرسائل.', arabic).map((r) => r.id)).toEqual(['a']);
    expect(alikeRecords('مراجعة التصميم تأخرت', arabic)).toHaveLength(3);
  });
});

describe('where a task goes', () => {
  const row = (id: string, parentId: string | null, position: number, percentComplete = 0) => ({ id, parentId, position, percentComplete });
  it('the first phase with unfinished work, by the plan’s own order', () => {
    expect(
      phaseUnderWay([row('later', null, 30), row('l1', 'later', 1), row('done', null, 10), row('d1', 'done', 1, 100), row('d2', 'done', 2, 100), row('now', null, 20, 60), row('n', 'now', 1), row('n1', 'n', 1, 40)]),
    ).toBe('now');
  });
  it('none when the plan has no phase, or every one is done', () => {
    expect(phaseUnderWay([row('a', null, 1), row('b', null, 2)])).toBeNull();
    expect(phaseUnderWay([row('p', null, 1), row('a', 'p', 1, 100)])).toBeNull();
  });
});

describe('an open record said again', () => {
  const open = (title: string, ...titles: string[]) => repeatsRecord(title, titles.map((t) => ({ title: t })));
  it('is one whose telling words are all in the other’s title, or the other’s all in it', () => {
    expect(open('Send the interface list', 'Send the interface list to the vendor')).toBe(true);
    expect(open('Send the interface list to Dana by email', 'Interface list')).toBe(true);
    expect(open('إرسال قائمة الواجهات', 'إرسال قائمة الواجهات إلى المورّد')).toBe(true);
    expect(open('Rehearsal', 'The rehearsals')).toBe(true);
  });
  it('is not one that shares some words with it, or its only word with a longer one', () => {
    expect(open('Send the interface list', 'Send the clinic list')).toBe(false);
    expect(open('Send the interface list', 'Review the interface specification')).toBe(false);
    expect(open('Print the list', 'List the clinics that open first')).toBe(false);
    expect(open('Send the interface list')).toBe(false);
    expect(open('ok', 'ok')).toBe(false);
  });
  it('is not one that names another figure: part 1 of the guide is not part 2', () => {
    expect(open('Write part 1 of the guide', 'Write part 2 of the guide')).toBe(false);
    expect(open('كتابة الجزء ١ من الدليل', 'كتابة الجزء 2 من الدليل')).toBe(false);
    expect(open('كتابة الجزء ١ من الدليل', 'كتابة الجزء 1 من الدليل')).toBe(true);
    expect(open('Send the list of 12 clinics', 'Send the list of clinics')).toBe(true);
  });
});

describe('what people made of a message while Deputy read it', () => {
  const [thursday, sunday, other] = ['2027-03-11', '2027-03-14', '2027-03-23'];
  const two = (words: string) => ({ words, days: [thursday, sunday], alone: false });
  it('is what Deputy read when it is called the same, or is for the same day and not called by other words of the message', () => {
    const words = two('I will send the load test plan by Thursday. I will book the training hall by Sunday.');
    const plan = { titles: ['Send the load test plan', 'Send the plan for the load test'], due: thursday };
    expect(madeOfTheSame({ title: 'Load test plan', due: null }, plan, words)).toBe(true);
    expect(madeOfTheSame({ title: 'Performance check', due: thursday }, plan, words)).toBe(true);
    expect(madeOfTheSame({ title: 'Book the training hall', due: sunday }, plan, words)).toBe(false);
    expect(madeOfTheSame({ title: 'Performance check', due: sunday }, plan, words)).toBe(false);
    // Two promises for one day, or for none, are told apart by the words each is called by.
    const both = { ...two('I will send the load test plan and book the training hall by Thursday.'), days: [thursday] };
    expect(madeOfTheSame({ title: 'Book the training hall', due: thursday }, plan, both)).toBe(false);
    expect(madeOfTheSame({ title: 'Book the training hall', due: null }, { ...plan, due: null }, both)).toBe(false);
  });
  it('and in Arabic', () => {
    const words = two('سأرسل خطة اختبار التحميل يوم الخميس. وسأحجز قاعة التدريب يوم الأحد.');
    const plan = { titles: ['إرسال خطة اختبار التحميل'], due: thursday };
    expect(madeOfTheSame({ title: 'خطة اختبار التحميل', due: null }, plan, words)).toBe(true);
    expect(madeOfTheSame({ title: 'فحص الأداء', due: thursday }, plan, words)).toBe(true);
    expect(madeOfTheSame({ title: 'حجز قاعة التدريب', due: sunday }, plan, words)).toBe(false);
    expect(madeOfTheSame({ title: 'حجز قاعة التدريب', due: thursday }, plan, words)).toBe(false);
  });
  it('is it too under a name and a day of their own, where the message holds one promise or theirs is called by a word of it', () => {
    for (const { words, title, theirs, strange, more } of [
      { words: 'I will send the load test plan by Thursday.', title: 'Send the load test plan', theirs: ['Load test plan to the vendor', 'Get the test plan over to the vendor'], strange: 'Vendor handover', more: 'I will send the load test plan by Thursday. The hall is booked for Sunday.' },
      { words: 'سأرسل خطة اختبار التحميل يوم الخميس.', title: 'إرسال خطة اختبار التحميل', theirs: ['تسليم خطة الاختبار للمورد', 'خطة التحميل عند المورد'], strange: 'تسليم المورد', more: 'سأرسل خطة اختبار التحميل يوم الخميس. القاعة محجوزة يوم الأحد.' },
    ]) {
      const plan = { titles: [title], due: thursday };
      const alone = { words, days: [thursday], alone: true };
      for (const name of [...theirs, strange]) for (const due of [thursday, other, null]) expect([name, due, madeOfTheSame({ title: name, due }, plan, alone)]).toEqual([name, due, true]);
      for (const name of theirs) expect([name, madeOfTheSame({ title: name, due: other }, plan, two(more))]).toEqual([name, true]);
      // The message says more, and nothing ties theirs to this part of it: Deputy's card is kept.
      expect(madeOfTheSame({ title: strange, due: other }, plan, two(more))).toBe(false);
      expect(madeOfTheSame({ title: theirs[0]!, due: sunday }, plan, two(more))).toBe(false);
    }
  });
});

describe('two promises of one name', () => {
  it('can be one when the same person made them, for the same day or with one that names none', () => {
    const his = { owners: ['yousef'], due: '2027-03-11' };
    expect([his, { ...his, due: null }, { owners: null, due: '2027-03-11' }, { owners: ['hana', 'yousef'], due: null }].map((b) => onePromise(his, b))).toEqual([true, true, true, true]);
    expect([{ ...his, owners: ['hana'] }, { ...his, due: '2027-03-18' }, { owners: [], due: null }].map((b) => onePromise(his, b))).toEqual([false, false, false]);
  });
});

describe('what a record made from a message is now', () => {
  it('reads it from the record itself', () => {
    expect(recordKindNow({ type: 'plan_task', owned: true, due: '2027-03-11' })).toBe('commitment');
    expect(recordKindNow({ type: 'plan_task', owned: true, due: null })).toBe('task');
    expect(recordKindNow({ type: 'plan_task', owned: false, due: '2027-03-11' })).toBe('task');
    expect(recordKindNow({ type: 'decision' })).toBe('decision');
    expect(recordKindNow({ type: 'change_request' })).toBe('request');
    expect(recordKindNow({ type: 'register_entry', kind: 'lesson' })).toBe('lesson');
    expect(recordKindNow({ type: 'register_entry', kind: 'benefit' })).toBeNull();
  });
});

describe('a draft', () => {
  const commitment: RecordDraft = {
    kind: 'commitment',
    fields: { title: 'Send the interface list', ownerPersonId: ID(1), due: null, dateWords: null, waits: { who: 'manager' }, place: null },
  };
  const decision: RecordDraft = {
    kind: 'decision',
    fields: { question: 'When do the clinicians see the booking flow?', context: null, decideBy: null, taskId: null, involved: [], chosen: 'Before the design review', reason: null, decided: true },
  };

  it('needs a date for a commitment in the plan, and what was chosen and why from the project manager who decides', () => {
    expect(draftGap(commitment, { place: 'plan', decides: true })).toBe('dueNeeded');
    expect(draftGap(commitment, { place: 'backlog', decides: true })).toBeNull();
    expect(draftGap({ ...commitment, fields: { ...commitment.fields, due: '2027-03-11' } }, { place: 'plan', decides: false })).toBeNull();
    expect(draftGap(decision, { place: 'plan', decides: true })).toBe('reasonNeeded');
    expect(draftGap(decision, { place: 'plan', decides: false })).toBeNull();
    expect(draftGap({ ...decision, fields: { ...decision.fields, decided: false } }, { place: 'plan', decides: true })).toBeNull();
    // Whoever records it, a decision answers a question.
    const unasked: RecordDraft = { ...decision, fields: { ...decision.fields, question: null } };
    expect([true, false].map((decides) => draftGap(unasked, { place: 'plan', decides }))).toEqual(['questionNeeded', 'questionNeeded']);
    expect(draftTitle(unasked)).toBeNull();
  });

  it('is called by its title, its question or the request’s first sentence', () => {
    expect(draftTitle(commitment)).toBe('Send the interface list');
    expect(draftTitle(decision)).toBe('When do the clinicians see the booking flow?');
    expect(draftTitle({ kind: 'request', fields: { request: 'Could the portal show it? Thanks.', receivedOn: '2027-03-09', fromPersonId: ID(2) } })).toBe('Could the portal show it?');
  });

  it('holds what its kind holds and nothing else', () => {
    expect(RecordDraftSchema.safeParse(commitment).success).toBe(true);
    expect(RecordDraftSchema.safeParse({ ...commitment, fields: { ...commitment.fields, score: 5 } }).success).toBe(false);
    expect(RecordDraftSchema.safeParse({ kind: 'commitment', fields: decision.fields }).success).toBe(false);
    expect(RecordDraftSchema.safeParse({ ...commitment, fields: { ...commitment.fields, due: '2027-02-30' } }).success).toBe(false);
    expect(RecordDraftSchema.safeParse({ ...commitment, fields: { ...commitment.fields, title: '  ' } }).success).toBe(false);
  });

  it('is about a message or a waiting proposal, never both or neither', () => {
    const send = (about: object) => RecordMessageSchema.safeParse({ projectId: ID(3), draft: decision, language: 'en', pressId: ID(6), mark: 'a'.repeat(64), ...about }).success;
    expect([send({ messageId: ID(4) }), send({ proposalId: ID(5) }), send({}), send({ messageId: ID(4), proposalId: ID(5) })]).toEqual([true, true, false, false]);
  });

  it('is sent with the id of its press and the mark of the words it was filled from, and is never "another" unless said so', () => {
    const base = { projectId: ID(3), messageId: ID(4) };
    const sends = { record: [RecordMessageSchema, { ...base, draft: decision, language: 'en' }], propose: [ProposeRecordSchema, { ...base, draft: decision }], link: [LinkMessageSchema, { ...base, kind: 'decision', recordId: ID(7) }] } as const;
    const press = { pressId: ID(6), mark: 'a'.repeat(64) };
    for (const [name, [schema, sent]] of Object.entries(sends)) {
      expect([name, schema.safeParse({ ...sent, ...press }).success]).toEqual([name, true]);
      for (const without of [{ pressId: ID(6) }, { mark: 'a'.repeat(64) }, { ...press, mark: 'today' }]) expect([name, schema.safeParse({ ...sent, ...without }).success]).toEqual([name, false]);
    }
    expect(RecordMessageSchema.parse({ ...sends.record[1], ...press }).again).toBe(false);
  });
});
