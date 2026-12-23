import { describe, expect, it } from 'vitest';
import { aboutPassedDate, applyAnswers, findGaps, groupGaps, inRegister, type GapAnswer, type GapEntry, type GapFinding, type GapInput } from './gapChecks';
import { GAP_CHECKS } from './registers';

const L = 'p-layla';
const Y = 'p-yousef';
const S = 'p-sami';
const GONE = 'p-left';

const entry = (over: Partial<GapEntry> & Pick<GapEntry, 'id' | 'kind'>): GapEntry => ({
  title: `${over.kind} ${over.id}`,
  status: over.kind === 'benefit' ? 'planned' : 'open',
  ownerPersonId: Y,
  reviewOn: null,
  fields: {},
  ...over,
});

/** A project with no gap at all: every check stays silent on it. */
function clean(): GapInput {
  return {
    today: '2027-03-10',
    people: new Map([
      [L, 'Layla Haddad'],
      [Y, 'Yousef Karim'],
      [S, 'Sami Odeh'],
      [GONE, 'Former Colleague'],
    ]),
    onProject: new Set([L, Y, S]),
    deliverables: [{ factId: 'f-design', key: 'k-design', name: 'Solution design document', hash: 'h1', criteria: 1, accepted: false }],
    letters: [
      { subjectKey: 'deliverable:k-design', subjectKind: 'deliverable', subject: 'Solution design document', factId: 'f-design', personId: L, letter: 'A' },
      { subjectKey: 'deliverable:k-design', subjectKind: 'deliverable', subject: 'Solution design document', factId: 'f-design', personId: Y, letter: 'R' },
    ],
    entries: [
      entry({ id: 'r1', kind: 'risk', reviewOn: '2027-04-01', fields: { response: 'Ask for the approval now.' } }),
      entry({ id: 'a1', kind: 'assumption', fields: { confirmBy: '2027-04-01' } }),
      entry({ id: 'i1', kind: 'issue', ownerPersonId: S, reviewOn: '2027-04-01' }),
      entry({ id: 'd1', kind: 'dependency', fields: { neededBy: '2027-04-01' } }),
      entry({ id: 'b1', kind: 'benefit', ownerPersonId: L, fields: { measure: 'Bookings made through the portal.' } }),
    ],
    checks: [{ subjectKey: 'deliverable:k-design', status: 'passed' }],
    parties: [
      { id: 'ours', name: 'Sarab Systems', ourSide: true },
      { id: 'client', name: 'Qamar Health Cluster', ourSide: false },
    ],
    reached: new Set(['client']),
    lines: [{ id: 'line-design', name: 'Design', plannedMinor: '48000000', spentMinor: '28800000' }],
  };
}

const replace = (input: GapInput, id: string, over: Partial<GapEntry>): GapInput => ({ ...input, entries: input.entries.map((e) => (e.id === id ? { ...e, ...over } : e)) });
const of = (findings: GapFinding[], check: string) => findings.filter((f) => f.check === check);

describe('gap checks on a project with no gap', () => {
  it('stay silent, every one of them', () => {
    expect(findGaps(clean())).toEqual([]);
  });
});

/**
 * Each check of section 7.1 and each date check of section 7.2 fires on a fixture with its gap and
 * stays silent on the clean one, which differs from it in that one fact.
 */
const CASES: { check: string; gap: (i: GapInput) => GapInput; expect: Partial<GapFinding> }[] = [
  {
    check: 'no_accountable',
    gap: (i) => ({ ...i, letters: i.letters.filter((l) => l.letter !== 'A') }),
    expect: { subject: 'row:deliverable:k-design', params: { name: 'Solution design document' }, register: 'responsibilities', fix: 'accountable' },
  },
  {
    check: 'two_accountable',
    gap: (i) => ({ ...i, letters: i.letters.map((l) => (l.personId === Y ? { ...l, letter: 'A' as const } : l)) }),
    expect: { params: { name: 'Solution design document', names: ['Layla Haddad', 'Yousef Karim'] } },
  },
  { check: 'risk_without_owner', gap: (i) => replace(i, 'r1', { ownerPersonId: null }), expect: { subject: 'entry:r1', variant: null, register: 'risks', fix: 'owner' } },
  { check: 'assumption_unconfirmed', gap: (i) => replace(i, 'a1', { fields: { confirmBy: null } }), expect: { subject: 'entry:a1', variant: 'none', register: 'assumptions' } },
  { check: 'risk_without_response', gap: (i) => replace(i, 'r1', { fields: { response: '  ' } }), expect: { subject: 'entry:r1', fix: 'response' } },
  { check: 'entry_without_owner', gap: (i) => replace(i, 'i1', { ownerPersonId: null }), expect: { subject: 'entry:i1', variant: 'issue', register: 'issues' } },
  { check: 'entry_without_date', gap: (i) => replace(i, 'd1', { fields: { neededBy: null } }), expect: { subject: 'entry:d1', variant: 'dependency', fix: 'neededBy' } },
  {
    check: 'deliverable_without_criteria',
    gap: (i) => ({ ...i, deliverables: i.deliverables.map((d) => ({ ...d, criteria: 0 })) }),
    expect: { subject: 'deliverable:k-design', params: { name: 'Solution design document' }, register: 'deliverables' },
  },
  {
    check: 'accepted_with_open_checks',
    gap: (i) => ({ ...i, deliverables: i.deliverables.map((d) => ({ ...d, accepted: true })), checks: [...i.checks, { subjectKey: 'deliverable:k-design', status: 'failed' as const }] }),
    expect: { params: { name: 'Solution design document', count: 1 } },
  },
  {
    check: 'party_not_reached',
    gap: (i) => ({ ...i, parties: [...i.parties, { id: 'vendor', name: 'Bayan Hosting', ourSide: false }] }),
    expect: { subject: 'party:vendor', params: { name: 'Bayan Hosting' }, register: 'communication', fix: 'audience' },
  },
  { check: 'benefit_incomplete', gap: (i) => replace(i, 'b1', { fields: { measure: null } }), expect: { subject: 'entry:b1', variant: 'measure', fix: 'measure' } },
  {
    check: 'line_over_budget',
    gap: (i) => ({ ...i, lines: i.lines.map((l) => ({ ...l, spentMinor: '48000001' })) }),
    expect: { subject: 'line:line-design', params: { name: 'Design', spentMinor: '48000001', plannedMinor: '48000000' }, register: 'budget' },
  },
  { check: 'risk_review_due', gap: (i) => replace(i, 'r1', { reviewOn: '2027-03-09' }), expect: { params: { title: 'risk r1', date: '2027-03-09' }, dismissible: false } },
  { check: 'issue_review_due', gap: (i) => replace(i, 'i1', { reviewOn: '2027-03-01' }), expect: { params: { title: 'issue i1', date: '2027-03-01' }, dismissible: false } },
  {
    check: 'dependency_overdue',
    gap: (i) => replace(i, 'd1', { fields: { neededBy: '2027-01-25' } }),
    expect: { params: { title: 'dependency d1', date: '2027-01-25' }, dismissible: false, fix: 'status' },
  },
];

describe('each check', () => {
  it('has a fixture for every check the database knows, and every date check', () => {
    expect(CASES.map((c) => c.check).filter((c) => (GAP_CHECKS as readonly string[]).includes(c)).sort()).toEqual([...GAP_CHECKS].sort());
  });

  it.each(CASES)('$check fires on a fixture with the gap and stays silent on one without', ({ check, gap, expect: wanted }) => {
    expect(of(findGaps(clean()), check)).toEqual([]);
    const found = of(findGaps(gap(clean())), check);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject(wanted);
  });
});

describe('what the checks read', () => {
  it('the matrix checks wait for the first confirmed letter', () => {
    expect(of(findGaps({ ...clean(), letters: [] }), 'no_accountable')).toEqual([]);
    // A task or activity becomes a row once it has a letter; with no A it raises the check too.
    const withActivity = clean();
    withActivity.letters = [...withActivity.letters, { subjectKey: 'activity:progress report', subjectKind: 'activity', subject: 'Progress report', factId: null, personId: Y, letter: 'R' }];
    expect(of(findGaps(withActivity), 'no_accountable').map((f) => f.params.name)).toEqual(['Progress report']);
  });

  it('reads someone who left as no owner, and no A, and says who left', () => {
    const left = replace(clean(), 'r1', { ownerPersonId: GONE });
    expect(of(findGaps(left), 'risk_without_owner')[0]).toMatchObject({ variant: 'left', params: { title: 'risk r1', name: 'Former Colleague' } });
    const noA = { ...clean(), letters: clean().letters.map((l) => (l.letter === 'A' ? { ...l, personId: GONE } : l)) };
    expect(of(findGaps(noA), 'no_accountable')).toHaveLength(1);
  });

  it('reads an assumption past its date as one check, never also as a date passed', () => {
    const late = replace(clean(), 'a1', { fields: { confirmBy: '2027-01-10' } });
    const found = findGaps(late);
    expect(found.map((f) => [f.check, f.variant, f.params.date])).toEqual([['assumption_unconfirmed', 'late', '2027-01-10']]);
    expect(aboutPassedDate(found[0]!)).toBe(true);
  });

  it('asks whether an assumption held once the work that rests on it is done, in a line of its own, and never calls it late', () => {
    let input = replace(clean(), 'a1', { fields: { confirmBy: '2027-01-10' }, workDone: true });
    input = { ...input, entries: [...input.entries, entry({ id: 'a2', kind: 'assumption', fields: { confirmBy: '2027-03-01' }, workDone: false })] };
    const found = findGaps(input);
    expect(found.map((f) => [f.subject, f.check, f.variant, f.fix])).toEqual([
      ['entry:a1', 'assumption_unconfirmed', 'work_done', 'status'],
      ['entry:a2', 'assumption_unconfirmed', 'late', 'confirmBy'],
    ]);
    expect(groupGaps(found).map((g) => [g.key, g.variant])).toEqual([['assumption_unconfirmed:work_done', 'work_done'], ['assumption_unconfirmed', null]]);
    // A reason given while it was late no longer holds: what the check saw has changed.
    expect(found[0]!.seen).not.toBe(findGaps(replace(clean(), 'a1', { fields: { confirmBy: '2027-01-10' } }))[0]!.seen);
    // A date still to come raises nothing, the work done or not.
    expect(findGaps(replace(clean(), 'a1', { workDone: true }))).toEqual([]);
  });

  it('reads closed entries and a met dependency as settled', () => {
    let closed = replace(clean(), 'r1', { status: 'closed', ownerPersonId: null, reviewOn: '2027-01-01' });
    closed = replace(closed, 'd1', { status: 'met', fields: { neededBy: '2027-01-01' } });
    expect(findGaps(closed)).toEqual([]);
  });

  it('marks passed dates first and keeps what each check saw, so the same facts give the same fingerprint', () => {
    const a = findGaps(replace(clean(), 'r1', { ownerPersonId: null }));
    const b = findGaps(replace(clean(), 'r1', { ownerPersonId: null }));
    expect(a[0]!.seen).toBe(b[0]!.seen);
    const other = findGaps(replace(clean(), 'r1', { ownerPersonId: GONE }));
    expect(other[0]!.seen).not.toBe(a[0]!.seen);
  });
});

describe('grouping', () => {
  it('groups identical checks into one line that stands for every entry, and words owner and date checks by kind', () => {
    let input = clean();
    input = { ...input, entries: [...input.entries, entry({ id: 'r2', kind: 'risk', reviewOn: '2027-04-01', ownerPersonId: null, fields: { response: 'x' } })] };
    input = replace(input, 'r1', { ownerPersonId: null });
    input = replace(input, 'i1', { ownerPersonId: null });
    input = replace(input, 'd1', { ownerPersonId: null });
    const groups = groupGaps(findGaps(input));
    expect(groups.map((g) => [g.key, g.items.map((f) => f.subject)])).toEqual([
      ['risk_without_owner', ['entry:r1', 'entry:r2']],
      ['entry_without_owner:issue', ['entry:i1']],
      ['entry_without_owner:dependency', ['entry:d1']],
    ]);
    expect(groups.filter((g) => g.items.some((f) => inRegister(f, 'raid'))).length).toBe(3);
  });
});

describe('dismissing', () => {
  const fingerprint = (f: GapFinding) => `fp:${f.seen}`;
  const keyOf = (subject: string) => subject;

  it('holds while the facts are the same, and returns with the earlier reason when they change', () => {
    const before = findGaps(replace(clean(), 'a1', { fields: { confirmBy: null } }));
    const answer: GapAnswer = {
      check: 'assumption_unconfirmed',
      subjectKey: 'entry:a1',
      fingerprint: fingerprint(before[0]!),
      reason: 'Annex A is being chased through the open question to Qamar.',
      by: 'Layla Haddad',
      on: '2027-03-10',
    };
    const held = applyAnswers(before, [answer], keyOf, fingerprint);
    expect(held.open).toEqual([]);
    expect(held.dismissed.map((d) => d.answer.reason)).toEqual([answer.reason]);
    // A verify-by date is given and the day moves past it: the check returns, showing the reason.
    const after = findGaps({ ...replace(clean(), 'a1', { fields: { confirmBy: '2027-03-12' } }), today: '2027-03-15' });
    const back = applyAnswers(after, [answer], keyOf, fingerprint);
    expect(back.dismissed).toEqual([]);
    expect(back.open.map((o) => [o.check, o.variant, o.earlier?.reason])).toEqual([['assumption_unconfirmed', 'late', answer.reason]]);
  });

  it('never lets a date check be dismissed', () => {
    const found = findGaps(replace(clean(), 'r1', { reviewOn: '2027-03-01' }));
    const answer = { check: 'risk_review_due', subjectKey: 'entry:r1', fingerprint: fingerprint(found[0]!), reason: 'x', by: 'L', on: '' } as unknown as GapAnswer;
    expect(applyAnswers(found, [answer], keyOf, fingerprint).open).toHaveLength(1);
  });
});
