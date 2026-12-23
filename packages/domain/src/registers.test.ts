import { describe, expect, it } from 'vitest';
import {
  accountability,
  changeLabel,
  dateThatMatters,
  DecisionEvidenceSchema,
  DecisionOptionsSchema,
  emptyFields,
  ENTRY_FIELDS,
  ENTRY_STATUSES,
  ENTRY_STATUSES_3B,
  entryLabel,
  EntryInputSchema,
  foldRating,
  impactPoint,
  impactWord,
  isEntryStatus,
  isOpenEntry,
  lessEngagedThanNeeded,
  likelihoodPoint,
  likelihoodWord,
  lineNameKey,
  logCounts,
  messageCounts,
  messageRhythm,
  waitsForEvent,
  nextEntryNumber,
  OPEN_STATUS,
  parseEntryLabel,
  parseFields,
  parseProposalChanges,
  asksIfHeld,
  entryNeedsAttention,
  lacks,
  pastItsDate,
  ratedOnThreeLevels,
  REGISTER_KINDS,
  REGISTER_ORIGINS_3B,
  RegisterRefsSchema,
  ratingNeedsAttention,
  riskNeedsAttention,
  stakeholderQuarter,
  subjectKey,
  toLookBackOn,
  type RegisterEntryView,
  type RiskRating,
} from './index';

const uuid = (n: number) => `00000000-0000-7000-8000-${String(n).padStart(12, '0')}`;
const TODAY = '2027-03-10';

describe('entry numbers', () => {
  it('read as the kind’s letter and the number, and a draft has none', () => {
    expect(entryLabel('risk', 4)).toBe('R4');
    expect(entryLabel('assumption', 2)).toBe('A2');
    expect(entryLabel('issue', 1)).toBe('I1');
    expect(entryLabel('dependency', 3)).toBe('D3');
    expect(entryLabel('lesson', 1)).toBe('L1');
    expect(entryLabel('benefit', 2)).toBe('B2');
    expect(entryLabel('risk', null)).toBeNull();
  });

  it('are read back from what a person types, and nothing else is', () => {
    expect(parseEntryLabel('R4')).toEqual({ kind: 'risk', number: 4 });
    expect(parseEntryLabel(' a12 ')).toEqual({ kind: 'assumption', number: 12 });
    for (const text of ['R0', 'R', 'X4', 'R4a', 'CR1', '4']) expect([text, parseEntryLabel(text)]).toEqual([text, null]);
  });

  it('take the next number after the highest so far, as the database gives it on first confirmation', () => {
    expect(nextEntryNumber([])).toBe(1);
    expect(nextEntryNumber([1, 2, null, 6])).toBe(7);
    expect(changeLabel(3)).toBe('CR3');
  });
});

describe('statuses', () => {
  it('each kind has its own, starts open (a benefit planned), and step 3b keeps benefits planned', () => {
    for (const kind of REGISTER_KINDS) {
      expect(isEntryStatus(kind, OPEN_STATUS[kind])).toBe(true);
      expect(isOpenEntry({ kind, status: OPEN_STATUS[kind] })).toBe(true);
    }
    expect(isEntryStatus('risk', 'happened')).toBe(true);
    expect(isEntryStatus('risk', 'met')).toBe(false);
    expect(isOpenEntry({ kind: 'assumption', status: 'confirmed' })).toBe(false);
    expect(ENTRY_STATUSES.benefit).toEqual(['planned', 'realised', 'not_realised']);
    expect(ENTRY_STATUSES_3B.benefit).toEqual(['planned']);
    expect(REGISTER_ORIGINS_3B).not.toContain('minutes');
  });
});

describe('the risk scale', () => {
  it('stores 1 to 5 and shows words; the phone’s map folds 1–2, 3 and 4–5', () => {
    expect(likelihoodPoint('likely')).toBe(4);
    expect(impactPoint('major')).toBe(4);
    expect(likelihoodWord(1)).toBe('rare');
    expect(impactWord(5)).toBe('severe');
    expect([1, 2, 3, 4, 5].map((p) => foldRating(p as RiskRating))).toEqual(['low', 'low', 'medium', 'high', 'high']);
    expect(foldRating('medium')).toBe('medium');
    expect(ratedOnThreeLevels('high')).toBe(true);
    expect(ratedOnThreeLevels(4)).toBe(false);
    expect(ratedOnThreeLevels(null)).toBe(false);
  });

  it('the demo’s five risks fold so that three need attention', () => {
    const risks: [RiskRating, RiskRating][] = [
      [4, 4],
      [3, 4],
      [3, 4],
      [3, 3],
      [2, 4],
    ];
    const attention = risks.map(([likelihood, impact]) =>
      riskNeedsAttention({ status: 'open', likelihood, impact, ownerOnProject: true, response: 'A response.', reviewOn: '2027-03-15' }, TODAY),
    );
    expect(attention).toEqual([true, true, true, false, false]);
  });

  it('one rule says which of the 25 ratings call for attention: one high and the other at least medium', () => {
    const points = [1, 2, 3, 4, 5] as const;
    const rows = [...points].reverse().map((likelihood) => points.map((impact) => (ratingNeedsAttention(likelihood, impact) ? 'x' : '.')).join(''));
    expect(rows).toEqual(['..xxx', '..xxx', '...xx', '.....', '.....']);
  });

  it('a risk also needs attention without an owner on the project, without a response or past its review date, and never once it is closed', () => {
    const base = { status: 'open', likelihood: 1 as RiskRating, impact: 1 as RiskRating, ownerOnProject: true, response: 'A response.', reviewOn: '2027-03-15' };
    expect(riskNeedsAttention(base, TODAY)).toBe(false);
    expect(riskNeedsAttention({ ...base, ownerOnProject: false }, TODAY)).toBe(true);
    expect(riskNeedsAttention({ ...base, response: '  ' }, TODAY)).toBe(true);
    expect(riskNeedsAttention({ ...base, reviewOn: '2027-03-09' }, TODAY)).toBe(true);
    expect(riskNeedsAttention({ ...base, reviewOn: TODAY }, TODAY)).toBe(false);
    expect(riskNeedsAttention({ ...base, likelihood: 'high', impact: 'medium' }, TODAY)).toBe(true);
    expect(riskNeedsAttention({ ...base, likelihood: null, impact: 5 }, TODAY)).toBe(false);
    expect(riskNeedsAttention({ ...base, status: 'closed', ownerOnProject: false }, TODAY)).toBe(false);
  });
});

describe('the fields of each kind', () => {
  it('start empty, and every kind’s empty fields pass its schema', () => {
    for (const kind of REGISTER_KINDS) expect(parseFields(kind, emptyFields(kind))).toEqual(emptyFields(kind));
  });

  it('refuse an unknown field, a rating off the scale, a date that is not a calendar date and an empty word', () => {
    expect(() => parseFields('risk', { ...emptyFields('risk'), score: 12 })).toThrow();
    expect(() => parseFields('risk', { ...emptyFields('risk'), likelihood: 6 })).toThrow();
    expect(() => parseFields('risk', { ...emptyFields('risk'), likelihood: 'very high' })).toThrow();
    expect(parseFields('risk', { ...emptyFields('risk'), likelihood: 'high', impact: 4 })).toMatchObject({ likelihood: 'high', impact: 4 });
    expect(() => parseFields('assumption', { ...emptyFields('assumption'), confirmBy: '2027-02-30' })).toThrow();
    expect(() => parseFields('dependency', { ...emptyFields('dependency'), direction: 'sideways' })).toThrow();
    expect(() => parseFields('lesson', { ...emptyFields('lesson'), learned: '   ' })).toThrow();
    expect(ENTRY_FIELDS.benefit.safeParse({ measure: 'Bookings through the portal.', startingValue: null, target: null, targetDate: '2027-12-31' }).success).toBe(true);
  });

  it('give each RAID kind the date that matters for it, and say when an open entry is past it', () => {
    const dependency = { kind: 'dependency' as const, status: 'open', reviewOn: null, fields: { ...emptyFields('dependency'), neededBy: '2027-01-25' } };
    expect(dateThatMatters(dependency)).toBe('2027-01-25');
    expect(pastItsDate(dependency, TODAY)).toBe(true);
    expect(pastItsDate({ ...dependency, status: 'met' }, TODAY)).toBe(false);
    const assumption = { kind: 'assumption' as const, status: 'open', reviewOn: '2027-01-01', fields: { ...emptyFields('assumption'), confirmBy: '2027-03-11' } };
    expect(dateThatMatters(assumption)).toBe('2027-03-11');
    expect(pastItsDate(assumption, TODAY)).toBe(false);
    expect(dateThatMatters({ kind: 'risk', reviewOn: '2027-03-15', fields: emptyFields('risk') })).toBe('2027-03-15');
    expect(dateThatMatters({ kind: 'lesson', reviewOn: '2027-03-15', fields: emptyFields('lesson') })).toBeNull();
  });

  it('keep sources as labels and ids, never quotes, at most twelve', () => {
    const ref = { kind: 'comment', id: uuid(1), label: 'Comment of 8 March 2027' };
    expect(RegisterRefsSchema.parse([ref])).toEqual([ref]);
    expect(() => RegisterRefsSchema.parse([{ ...ref, quote: 'Section 5 is half written.' }])).toThrow();
    expect(() => RegisterRefsSchema.parse(Array.from({ length: 13 }, () => ref))).toThrow();
    expect(() => RegisterRefsSchema.parse([{ ...ref, kind: 'checkin' }])).toThrow();
  });

  it('a manager’s entry has a title and nothing the database decides', () => {
    const entry = { title: ' Testers are not trained in time. ', description: null, ownerPersonId: uuid(2), namedPersonIds: [], reviewOn: '2027-03-25', sharing: 'internal' };
    expect(EntryInputSchema.parse(entry).title).toBe('Testers are not trained in time.');
    expect(() => EntryInputSchema.parse({ ...entry, title: '' })).toThrow();
    expect(() => EntryInputSchema.parse({ ...entry, sharing: 'public' })).toThrow();
  });
});

describe('what an entry lacks, and what needs attention', () => {
  const holds = (over: Partial<Parameters<typeof lacks>[0]>) => lacks({ kind: 'risk', open: true, hasOwner: true, hasResponse: true, reviewOn: '2027-04-01', ...over });
  it('a risk lacks an owner, a response or a review date', () => {
    expect(holds({})).toEqual([]);
    expect(holds({ reviewOn: null })).toEqual(['review_date']);
    expect(holds({ hasOwner: false, hasResponse: false, reviewOn: null })).toEqual(['owner', 'response', 'review_date']);
    expect(holds({ open: false, hasOwner: false })).toEqual([]);
  });

  it('an assumption lacks who can verify it, and never an owner, which nothing asks of it', () => {
    const assumption = { kind: 'assumption' as const, open: true, hasOwner: false };
    expect(lacks({ ...assumption, hasVerifier: true })).toEqual([]);
    expect(lacks({ ...assumption, hasVerifier: false })).toEqual(['verifier']);
    expect(lacks({ kind: 'issue', open: true, hasOwner: false })).toEqual(['owner']);
    expect(lacks({ kind: 'dependency', open: true, hasOwner: false })).toEqual(['owner']);
  });

  it('asks whether an assumption held once all the work that rests on it is done, instead of calling it late', () => {
    const a = { kind: 'assumption' as const, status: 'open', reviewOn: null, fields: { ...emptyFields('assumption'), confirmBy: '2027-01-10' } };
    expect(asksIfHeld(a, true, TODAY)).toBe(true);
    expect(asksIfHeld(a, false, TODAY)).toBe(false);
    // No date to verify it by, and the work is done: the same question. A date still to come is left alone.
    expect(asksIfHeld({ ...a, fields: { ...a.fields, confirmBy: null } }, true, TODAY)).toBe(true);
    expect(asksIfHeld({ ...a, fields: { ...a.fields, confirmBy: '2027-06-07' } }, true, TODAY)).toBe(false);
    expect(asksIfHeld({ ...a, status: 'confirmed' }, true, TODAY)).toBe(false);
    expect(asksIfHeld({ kind: 'issue', status: 'open', reviewOn: '2027-01-10', fields: {} }, true, TODAY)).toBe(false);
  });

  it('needs attention when late, asked about, short of someone to answer for it, or by the risk rule; never for a missing review date alone', () => {
    const on = { id: 'p1', name: 'Salma Rahman', onProject: true };
    const view = (over: Partial<Parameters<typeof entryNeedsAttention>[0]>) =>
      entryNeedsAttention({ kind: 'assumption', open: true, owner: null, verifier: on, reviewOn: null, fields: { ...emptyFields('assumption'), whoCanConfirm: 'p1' }, pastItsDate: false, asksIfHeld: false, needsAttention: null, ...over } as Parameters<typeof entryNeedsAttention>[0]);
    expect(view({})).toBe(false);
    expect(view({ verifier: { ...on, onProject: false } })).toBe(true);
    expect(view({ verifier: null })).toBe(true);
    expect(view({ asksIfHeld: true })).toBe(true);
    expect(view({ pastItsDate: true })).toBe(true);
    expect(view({ open: false, verifier: null })).toBe(false);
    const risk = { kind: 'risk' as const, owner: on, fields: { ...emptyFields('risk'), response: 'Ask now.' } };
    expect(view({ ...risk, needsAttention: false } as never)).toBe(false);
    expect(view({ ...risk, needsAttention: true } as never)).toBe(true);
    expect(view({ kind: 'dependency', fields: emptyFields('dependency') } as never)).toBe(true);
  });
});

describe('stakeholders', () => {
  it('sit in the quarter their influence and interest give them, and nowhere until both are rated', () => {
    expect(stakeholderQuarter('high', 'high')).toBe('manage_closely');
    expect(stakeholderQuarter('high', 'medium')).toBe('keep_satisfied');
    expect(stakeholderQuarter('medium', 'high')).toBe('keep_informed');
    expect(stakeholderQuarter('medium', 'low')).toBe('watch');
    expect(stakeholderQuarter(null, 'high')).toBeNull();
  });

  it('an assessment says when someone is less engaged than the project needs', () => {
    expect(lessEngagedThanNeeded({ engagementNow: 'medium', engagementWanted: 'high' })).toBe(true);
    expect(lessEngagedThanNeeded({ engagementNow: 'high', engagementWanted: 'medium' })).toBe(false);
    expect(lessEngagedThanNeeded({ engagementNow: null, engagementWanted: 'high' })).toBe(false);
  });
});

describe('the responsibility matrix', () => {
  it('keys a row’s subject as the database does', () => {
    expect(subjectKey({ kind: 'deliverable', factKey: 'deliverable:design' })).toBe('deliverable:deliverable:design');
    expect(subjectKey({ kind: 'task', taskId: uuid(3) })).toBe(`task:${uuid(3)}`);
    expect(subjectKey({ kind: 'activity', activity: ' Progress report every two weeks ' })).toBe('activity:progress report every two weeks');
  });

  it('counts who holds A among the people still on the project', () => {
    const onProject = new Set([uuid(1), uuid(2)]);
    expect(accountability([{ letter: 'R', personId: uuid(1) }], onProject)).toBe('none');
    expect(accountability([{ letter: 'A', personId: uuid(1) }, { letter: 'A', personId: uuid(1) }], onProject)).toBe('one');
    expect(accountability([{ letter: 'A', personId: uuid(1) }, { letter: 'A', personId: uuid(2) }], onProject)).toBe('several');
    // Someone who left still holds the letter, and no longer counts.
    expect(accountability([{ letter: 'A', personId: uuid(9) }], onProject)).toBe('none');
  });
});

describe('proposed changes', () => {
  it('may change only the columns a proposal may change, with a kind’s own statuses and fields', () => {
    expect(parseProposalChanges('register_entry', { status: 'confirmed', closed_on: TODAY }, 'assumption')).toEqual({ status: 'confirmed', closed_on: TODAY });
    expect(() => parseProposalChanges('register_entry', { sharing: 'external_safe' }, 'risk')).toThrow(/sharing/);
    expect(() => parseProposalChanges('register_entry', { status: 'met' }, 'risk')).toThrow(/status/);
    expect(() => parseProposalChanges('register_entry', { status: 'realised' }, 'benefit')).toThrow(/status/);
    expect(() => parseProposalChanges('register_entry', { fields: { likelihood: 9 } }, 'risk')).toThrow();
    expect(() => parseProposalChanges('register_entry', { title: 'x' })).toThrow(/kind/);
    expect(() => parseProposalChanges('stakeholder', {})).toThrow(/changes something/);
    expect(parseProposalChanges('raci_assignment', { letter: 'C' })).toEqual({ letter: 'C' });
    expect(() => parseProposalChanges('raci_assignment', { person_id: uuid(1) })).toThrow();
  });
});

describe('the budget and decisions', () => {
  it('matches a cost line’s name ignoring case and spacing', () => {
    expect(lineNameKey('Hosting (Bayan Hosting)')).toBe(lineNameKey(' hosting  (bayan hosting) '));
    expect(lineNameKey('Build and integrate')).not.toBe(lineNameKey('Build'));
  });

  it('lists a decided decision to look back on once its date has come and it has no outcome', () => {
    const decision = { status: 'decided' as const, lookBackOn: TODAY, outcome: null };
    expect(toLookBackOn(decision, TODAY)).toBe(true);
    expect(toLookBackOn(decision, '2027-03-09')).toBe(false);
    expect(toLookBackOn({ ...decision, outcome: 'worse' }, TODAY)).toBe(false);
    expect(toLookBackOn({ ...decision, status: 'open' }, TODAY)).toBe(false);
  });

  it('keeps options with their origin and the evidence as facts, contract dates and task dates', () => {
    expect(DecisionOptionsSchema.parse([{ id: 'workshop', label: 'One review workshop with the client', origin: 'manager', consequence: null }])).toHaveLength(1);
    expect(() => DecisionOptionsSchema.parse([{ id: 'x', label: 'Best option', origin: 'deputy', consequence: null, recommended: true }])).toThrow();
    const evidence = { facts: [], dueDates: [{ ruleId: uuid(4), on: '2027-03-24' }], tasks: [{ id: uuid(5), start: '2027-02-15', finish: '2027-02-28', deadline: null }] };
    expect(DecisionEvidenceSchema.parse(evidence)).toEqual(evidence);
    expect(() => DecisionEvidenceSchema.parse({ ...evidence, tasks: [{ id: uuid(5), start: '15 Feb', finish: null, deadline: null }] })).toThrow();
  });
});

describe('what a log’s sentence reads', () => {
  const someone = { id: uuid(1), name: 'Layla Haddad', onProject: true };
  const entry = (over: Partial<RegisterEntryView>) =>
    ({ kind: 'dependency', open: true, owner: someone, verifier: null, reviewOn: null, dueOn: null, fields: {}, pastItsDate: false, asksIfHeld: false, ...over }) as RegisterEntryView;

  it('counts the open entries, those past their date, those nobody answers for and those that ask whether they held', () => {
    const entries = [
      entry({ owner: null, dueOn: '2027-03-15' }),
      entry({ open: false, owner: null }),
      entry({ kind: 'assumption', owner: null, pastItsDate: true }),
      entry({ kind: 'assumption', owner: null, verifier: someone, asksIfHeld: true }),
      entry({ kind: 'assumption', verifier: { ...someone, onProject: false } }),
    ];
    expect(logCounts(entries, 'dependency', TODAY)).toEqual({ total: 2, open: 1, late: 0, unanswered: 1, asks: 0, due: '2027-03-15', today: TODAY });
    expect(logCounts(entries, 'assumption', TODAY)).toEqual({ total: 3, open: 3, late: 1, unanswered: 2, asks: 1, due: null, today: TODAY });
    expect(logCounts([], 'issue', TODAY)).toMatchObject({ total: 0, open: 0 });
  });

  it('reads how often a message goes out in either language, and none in a notice that waits for an event', () => {
    expect(['Daily', 'every day', 'يوميًا', 'كل يوم'].map(messageRhythm)).toEqual(Array(4).fill({ every: 'day', n: 1 }));
    expect(messageRhythm('Every two weeks')).toEqual({ every: 'week', n: 2 });
    expect(messageRhythm('شهريًا')).toEqual({ every: 'month', n: 1 });
    expect(messageRhythm('Every sprint')).toBe('as_written');
    expect(messageRhythm('Within 24 hours of becoming aware of it')).toBeNull();
    expect(messageRhythm('')).toBeNull();
    expect(messageRhythm(null)).toBeNull();
  });

  it('tells a notice from a regular message by its own words, before a rule for it is confirmed', () => {
    expect(['Within 24 hours of becoming aware of it', 'خلال 24 ساعة من العلم به'].map(waitsForEvent)).toEqual([true, true]);
    expect(['Every two weeks', 'Daily', 'شهريًا', 'Every sprint', '', null].map(waitsForEvent)).toEqual(Array(6).fill(false));
    const items = [{ id: 'a', frequency: 'Daily' }, { id: 'b', frequency: 'Within 24 hours' }, { id: 'c', frequency: null }, { id: 'd', frequency: null }];
    const dates = { a: { nextOn: null, notice: false }, b: { nextOn: null, notice: true }, c: { nextOn: null, notice: false }, d: { nextOn: '2027-04-01', notice: false } };
    expect(messageCounts(items, dates)).toEqual({ total: 4, notices: 1, unscheduled: 1 });
  });
});
