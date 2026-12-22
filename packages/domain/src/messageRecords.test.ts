import { describe, expect, it } from 'vitest';
import {
  alikeRecords, draftGap, draftTitle, kindsOffered, phaseUnderWay, RECORD_KINDS, RecordDraftSchema, recordKindNow, RecordMessageSchema, titleFrom, turnsInto,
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
    const send = (about: object) => RecordMessageSchema.safeParse({ projectId: ID(3), draft: decision, language: 'en', ...about }).success;
    expect([send({ messageId: ID(4) }), send({ proposalId: ID(5) }), send({}), send({ messageId: ID(4), proposalId: ID(5) })]).toEqual([true, true, false, false]);
  });
});
