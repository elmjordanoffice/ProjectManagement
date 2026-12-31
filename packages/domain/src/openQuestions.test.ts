import { describe, expect, it } from 'vitest';
import { isClauseOf, joinQuestions, namesClause, sentenceAround, sharedWords, type JoinInput, type JoinQuote } from './openQuestions';

/** A quote as the reading keeps it: where it sits in its passage. */
function quote(passageId: string, clause: string | null, text: string, words: string): JoinQuote {
  const start = text.indexOf(words);
  if (start < 0) throw new Error(`"${words}" is not in the passage`);
  return { passageId, clause, text, start, end: start + words.length };
}

const B4 = "The production environment will be hosted by Bayan Hosting in its Riyadh data centre, subject to the Client's written approval under clause 11.2.";
const B5 = 'The hosting subcontractor shall have the production environment ready by 15 May 2027.';
const C112 = 'The Supplier may use a hosting subcontractor approved in writing by the Client. The Supplier remains responsible for the work of its subcontractors.';
const C43 = 'The release for user acceptance testing is due on 15 June 2027.';
const B2 = 'M4 Release for user acceptance testing: 22 June 2027. M5 User acceptance testing complete: 3 August 2027.';
const C11 = '"Portal" means the web and mobile patient portal described in Annex A.';

/** The demo project's open questions, findings and registers, by the records' own words. */
function demo(over: Partial<JoinInput> = {}): JoinInput {
  return {
    questions: [
      { id: 'q1', text: 'Which date for the testing release has the Client agreed to: 15 June or 22 June 2027?', quotes: [quote('p43', '4.3', C43, 'is due on 15 June 2027'), quote('pb2', 'B.2', B2, 'M4 Release for user acceptance testing: 22 June 2027')] },
      { id: 'q2', text: 'Do you have Annex A, which describes the portal and its interfaces?', quotes: [quote('p11', '1.1', C11, 'described in Annex A')] },
      { id: 'q3', text: 'Has the Client already approved Bayan Hosting in writing?', quotes: [quote('pb4', 'B.4', B4, 'hosted by Bayan Hosting in its Riyadh data centre')] },
    ],
    findings: [
      { id: 'f1', title: 'Two dates for the testing release', quotes: [quote('p43', '4.3', C43, 'is due on 15 June 2027'), quote('pb2', 'B.2', B2, 'M4 Release for user acceptance testing: 22 June 2027')] },
      { id: 'f2', title: 'Annex A is missing', quotes: [quote('p11', '1.1', C11, 'described in Annex A')] },
      { id: 'f3', title: 'No date for approving the hosting company', quotes: [quote('p112', '11.2', C112, 'approved in writing by the Client'), quote('pb5', 'B.5', B5, 'ready by 15 May 2027')] },
      {
        id: 'f4',
        title: 'Two reporting rhythms',
        quotes: [quote('p62', '6.2', 'The Supplier shall send the Client a written progress report every two weeks.', 'written progress report every two weeks'), quote('pb3', 'B.3', 'The Supplier reports progress to the steering committee monthly.', 'monthly')],
      },
    ],
    entries: [
      { id: 'd1', kind: 'dependency', title: 'The client’s written approval of the hosting company.', tasks: [{ id: 'production', datedBy: ['Annex B, B.5'] }], entryIds: [], recordIds: [] },
      { id: 'r1', kind: 'risk', title: 'The production environment is late because hosting is not approved.', tasks: [{ id: 'production', datedBy: ['Annex B, B.5'] }], entryIds: [], recordIds: [] },
      { id: 'r2', kind: 'risk', title: 'Integration slips while test environments are unavailable.', tasks: [{ id: 'integration', datedBy: ['Annex B, M3'] }], entryIds: [], recordIds: [] },
    ],
    signs: [
      { id: 's1', entryIds: ['d1'], sources: [] },
      { id: 's2', entryIds: [], sources: ['Clause 4.3', 'Annex B, M4'] },
      { id: 's3', entryIds: ['r2'], sources: [] },
    ],
    names: ['Qamar Health Cluster', 'Bayan Hosting'],
    ...over,
  };
}

describe('joinQuestions', () => {
  it('counts one approval once, though a question, an issue, a dependency, a risk and a sign rest on it', () => {
    const joined = joinQuestions(demo());
    expect(joined.map((j) => [j.key, j.questionId, j.findingIds, j.entryIds, j.signIds])).toEqual([
      ['question:q1', 'q1', ['f1'], [], ['s2']],
      ['question:q2', 'q2', ['f2'], [], []],
      ['question:q3', 'q3', ['f3'], ['d1', 'r1'], ['s1']],
      ['finding:f4', null, ['f4'], [], []],
    ]);
  });

  it('keeps every record: what joins no question stays apart', () => {
    const joined = joinQuestions(demo());
    const placed = joined.flatMap((j) => j.entryIds);
    expect(placed).not.toContain('r2');
    expect(new Set(placed).size).toBe(placed.length);
  });

  it('never joins two questions with each other, even over the same quote', () => {
    const base = demo();
    const joined = joinQuestions({ ...base, questions: [...base.questions, { id: 'q9', text: 'Who signs Annex A for the Client?', quotes: base.questions[1]!.quotes }] });
    expect(joined.filter((j) => j.questionId).map((j) => j.questionId)).toEqual(['q1', 'q2', 'q3', 'q9']);
    // The issue fits both questions by the same quote; its words fit the first better, and it joins that one alone.
    expect(joined.filter((j) => j.findingIds.includes('f2'))).toHaveLength(1);
  });

  it('leaves an issue apart when two questions fit it equally', () => {
    const quotes = demo().questions[1]!.quotes;
    const joined = joinQuestions({ ...demo(), questions: [{ id: 'a', text: 'Is Annex A signed?', quotes }, { id: 'b', text: 'Is Annex A final?', quotes }], findings: [{ id: 'f2', title: 'Annex A is missing', quotes }], entries: [], signs: [] });
    expect(joined.map((j) => j.key)).toEqual(['question:a', 'question:b', 'finding:f2']);
  });

  it('does not join a dependency on the clause alone: its words have to be about the same thing', () => {
    const entries = [{ id: 'd2', kind: 'dependency' as const, title: 'Test accounts for the portal’s single sign-on.', tasks: [{ id: 'release', datedBy: ['Clause 4.3'] }], entryIds: [], recordIds: [] }];
    expect(joinQuestions(demo({ entries, signs: [] })).flatMap((j) => j.entryIds)).toEqual([]);
  });

  it('does not join a dependency on words alone: a date of its task has to come from a clause the question stands on', () => {
    const entries = [{ id: 'd3', kind: 'dependency' as const, title: 'The client’s written approval of the hosting company.', tasks: [{ id: 'other', datedBy: ['Clause 9.1'] }], entryIds: [], recordIds: [] }];
    expect(joinQuestions(demo({ entries, signs: [] })).flatMap((j) => j.entryIds)).toEqual([]);
  });

  it('joins an entry raised from the issue, or linked to a joined entry, whatever its words', () => {
    const entries = [
      ...demo().entries,
      { id: 'i1', kind: 'issue' as const, title: 'Nobody has said who decides.', tasks: [], entryIds: [], recordIds: ['f4'] },
      { id: 'i2', kind: 'issue' as const, title: 'The contract with Bayan is unsigned.', tasks: [], entryIds: ['d1'], recordIds: [] },
    ];
    const joined = joinQuestions(demo({ entries, signs: [] }));
    expect(joined.find((j) => j.key === 'finding:f4')!.entryIds).toEqual(['i1']);
    expect(joined.find((j) => j.key === 'question:q3')!.entryIds).toEqual(['d1', 'r1', 'i2']);
  });

  it('joins in Arabic too, by the clause the sentence names and the words they share', () => {
    const b4 = 'تُستضاف بيئة الإنتاج لدى بيان للاستضافة في مركز بياناتها بالرياض، بشرط موافقة العميل الخطية بموجب البند ١١٫٢.';
    const c112 = 'يجوز للمورّد الاستعانة بمقاول استضافة يوافق عليه العميل خطيًا.';
    const b5 = 'تكون بيئة الإنتاج لدى شركة الاستضافة جاهزة بحلول 15 مايو 2027.';
    const joined = joinQuestions({
      questions: [{ id: 'q', text: 'هل لدينا موافقة العميل الخطية على شركة الاستضافة؟', quotes: [quote('pb4', 'B.4', b4, 'تُستضاف بيئة الإنتاج')] }],
      findings: [{ id: 'f', title: 'موعد موافقة العميل على شركة الاستضافة غير محدد', quotes: [quote('p112', '11.2', c112, 'يوافق عليه العميل خطيًا'), quote('pb5', 'B.5', b5, 'جاهزة بحلول 15 مايو 2027')] }],
      entries: [{ id: 'd', kind: 'dependency', title: 'موافقة العميل الخطية على شركة الاستضافة.', tasks: [{ id: 't', datedBy: ['الملحق B، B.5'] }], entryIds: [], recordIds: [] }],
      signs: [],
      names: ['تجمع قمر الصحي'],
    });
    expect(joined).toEqual([{ key: 'question:q', questionId: 'q', findingIds: ['f'], entryIds: ['d'], signIds: [], taskIds: ['t'] }]);
  });

  it('names the tasks a joined dependency holds, so nothing else calls the same day a second thing', () => {
    expect(joinQuestions(demo()).find((j) => j.key === 'question:q3')!.taskIds).toEqual(['production']);
  });
});

describe('namesClause', () => {
  it('finds a clause named in words, and not a number that only looks like one', () => {
    expect(namesClause('subject to approval under clause 11.2.', '11.2')).toBe(true);
    expect(namesClause('under clauses 4.3 and 11.2', '11.2')).toBe(true);
    expect(namesClause('a fee of 11.2 million', '11.2')).toBe(false);
    expect(namesClause('under clause 11.20', '11.2')).toBe(false);
    expect(namesClause('under clause 11.2.1', '11.2')).toBe(false);
    expect(namesClause('Annex B, B.5', 'B.5')).toBe(true);
    expect(namesClause('Annex B, B.51', 'B.5')).toBe(false);
    expect(namesClause('وفق البند ١١٫٢', '11.2')).toBe(true);
  });
});

describe('isClauseOf', () => {
  const table = { clause: 'B.1', text: 'M1 Project kick-off: 17 January 2027. M2 Solution design document accepted: 7 March 2027. The Supplier invoices after M3 is met.' };

  it('knows the clause by its number', () => {
    expect(isClauseOf('Clause 4.4', { clause: '4.4', text: 'Go-live shall take place no later than 31 August 2027.' })).toBe(true);
    expect(isClauseOf('Clause 4.4', { clause: '4.3', text: 'See clause 4.4.' })).toBe(false);
  });

  it('knows it by the row of its own list that the date was entered with, and by none that it only mentions', () => {
    expect(['Annex B, M1', 'Annex B, M2', 'الملحق ب، M2'].map((source) => isClauseOf(source, table))).toEqual([true, true, true]);
    expect(['Annex B, M3', 'Annex B, M20', 'Annex B', 'Clause 2'].map((source) => isClauseOf(source, table))).toEqual([false, false, false, false]);
  });
});

describe('sentenceAround', () => {
  it('gives the sentence a quote sits in, and no more', () => {
    const at = C112.indexOf('approved in writing');
    expect(sentenceAround(C112, at, at + 10)).toBe('The Supplier may use a hosting subcontractor approved in writing by the Client.');
  });

  it('does not take the point of a clause number for the end of a sentence', () => {
    expect(sentenceAround(B4, 0, 10)).toBe(B4);
  });
});

describe('sharedWords', () => {
  it('counts words that mean the same thing, and leaves out the parties’ names and the words of every contract', () => {
    expect(sharedWords('Has the Client approved Bayan Hosting in writing?', 'The client’s written approval of the hosting company.', ['Bayan Hosting'])).toBe(3);
    expect(sharedWords('The client signs the contract', 'The client reads the contract', [])).toBe(0);
  });
});
