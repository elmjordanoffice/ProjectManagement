import { describe, expect, it } from 'vitest';
import type { ReviewFacts } from '@almodeer/domain';
import { checkHabit, habitRequest, namesAnyone, renderHabit, suggestHabit, type HabitOutput } from './habit';
import { FixtureProvider } from './fixture';

/** Layla's review of Solution design accepted, as docs/foresight.md section 14.4 records it, with her own words and habit set. */
const FACTS: ReviewFacts = {
  milestone: { taskId: 'm2', name: 'Solution design accepted', occasion: 'passed', on: '2027-03-07' },
  from: '2027-01-17',
  to: '2027-03-07',
  early: [],
  late: [
    { id: 'F1', kind: 'low_checkin', record: { kind: 'task', id: 'ux', name: 'UX design and clickable prototype' }, signOn: '2027-03-04', confidence: 'at_risk', eventOn: '2027-02-10', followedBy: null, party: false },
    { id: 'F2', kind: 'overdue_no_sign', record: { kind: 'task', id: 'review', name: 'Client review of the design' }, signOn: null, eventOn: '2027-02-28', party: true },
    { id: 'F3', kind: 'contract_date_missed', record: { kind: 'task', id: 'm2', name: 'Solution design accepted' }, signOn: null, eventOn: '2027-03-07', party: true },
  ],
  decisions: [{ id: 'd1', question: 'How do we run the client’s design review?', decidedOn: '2027-02-24', lookBackOn: null, outcome: null, outcomeOn: null }],
  lastHabit: { key: null, own: 'Keep the sponsor close.', bearing: [] },
};
const PEOPLE = ['Layla Haddad', 'Hana Aziz', 'Yousef Karim'];
const input = habitRequest('en', FACTS, PEOPLE);
const good: HabitOutput = {
  habit: 'Ask the client for word a week before each of their reviews ends.',
  reasoning: 'The client’s review of the design was due on 28 February 2027 with nothing asked before it.',
  facts: ['F2'],
  from: 'H2',
};

describe('suggest_habit’s request', () => {
  it('reads the review’s facts numbered F1…, the decisions following on, and the six fixed habits; never the habit chosen last time or anyone’s name', () => {
    const text = renderHabit(input);
    expect(input.facts.map((f) => [f.ref, f.section])).toEqual([
      ['F1', 'late'],
      ['F2', 'late'],
      ['F3', 'late'],
      ['F4', 'decision'],
    ]);
    expect(text).toContain('F2 (caught late) Client review of the design: Due on 28 February 2027 and not done, with no at-risk check-in or ask before it.');
    expect(text).toContain('F4 (a decision of theirs) How do we run the client’s design review?: Decided on 24 February 2027. No outcome recorded yet.');
    expect(input.habits.map((h) => h.ref)).toEqual(['H1', 'H2', 'H3', 'H4', 'H5', 'H6']);
    expect(text).not.toContain('Keep the sponsor close.');
    for (const p of PEOPLE) expect(text).not.toContain(p);
  });

  it('reads the facts in Arabic when asked in Arabic', () => {
    expect(renderHabit(habitRequest('ar', FACTS, PEOPLE))).toContain('F3 (caught late) Solution design accepted: فات موعد في العقد: 7 مارس 2027.');
  });
});

describe('suggest_habit’s checks', () => {
  it('keeps a habit that cites a fact, holds only the facts’ dates and names no one, with the fixed habit it is closest to', () => {
    expect(checkHabit(good, input)).toEqual({ ok: true, habit: good.habit, reasoning: good.reasoning, facts: ['F2'], fixed: 'ask_before_review_ends' });
    expect(checkHabit({ ...good, from: 'none' }, input)).toMatchObject({ ok: true, fixed: null });
  });

  it('drops a habit citing no fact, or a fact or habit it was not given', () => {
    expect(checkHabit({ ...good, facts: [] }, input)).toEqual({ ok: false, why: 'no_fact' });
    expect(checkHabit({ ...good, facts: ['F9'] }, input)).toEqual({ ok: false, why: 'unknown_ref' });
    expect(checkHabit({ ...good, from: 'H9' }, input)).toEqual({ ok: false, why: 'unknown_ref' });
  });

  it('drops a habit of more than 20 words or 200 characters, or reasoning of more than two sentences', () => {
    expect(checkHabit({ ...good, habit: Array.from({ length: 21 }, () => 'ask').join(' ') }, input)).toEqual({ ok: false, why: 'too_long' });
    expect(checkHabit({ ...good, reasoning: 'One. Two. Three.' }, input)).toEqual({ ok: false, why: 'too_long' });
    expect(checkHabit({ ...good, habit: '' }, input)).toEqual({ ok: false, why: 'too_long' });
  });

  it('drops a date or a figure its cited facts do not hold, in figures or in words', () => {
    expect(checkHabit({ ...good, reasoning: 'The review was due on 21 February 2027.' }, input)).toEqual({ ok: false, why: 'unsupported_value' });
    expect(checkHabit({ ...good, habit: 'Ask the client for word three weeks before each review ends.' }, input)).toEqual({ ok: false, why: 'unsupported_value' });
    // A date of a fact it does not cite vouches for nothing.
    expect(checkHabit({ ...good, reasoning: 'The contract date of 7 March 2027 was missed.' }, input)).toEqual({ ok: false, why: 'unsupported_value' });
    expect(checkHabit({ ...good, facts: ['F2', 'F3'], reasoning: 'The contract date of 7 March 2027 was missed.' }, input)).toMatchObject({ ok: true });
    // The fixed habit it names vouches for its own figure.
    expect(checkHabit({ ...good, habit: 'Ask each owner for a check-in two weeks before a due date.', from: 'H3' }, input)).toMatchObject({ ok: true });
  });

  it('drops a habit that names anyone, its reader included, or blames or rates a person', () => {
    expect(checkHabit({ ...good, habit: 'Ask Yousef for a check-in before each due date.' }, input)).toEqual({ ok: false, why: 'person' });
    expect(checkHabit({ ...good, reasoning: 'Layla Haddad asked nothing before the review ended.' }, input)).toEqual({ ok: false, why: 'person' });
    expect(checkHabit({ ...good, reasoning: 'The client was careless with the review.' }, input)).toEqual({ ok: false, why: 'person' });
    expect(namesAnyone('the client’s information', ['Ali Mat'])).toBe(false);
  });

  it('asks the provider once, with the task’s name, and checks what it answers', async () => {
    const provider = new FixtureProvider({ suggest_habit: () => good });
    const out = await suggestHabit(provider, input, { effort: 'high' });
    expect(out.habit).toMatchObject({ ok: true, facts: ['F2'] });
  });
});
