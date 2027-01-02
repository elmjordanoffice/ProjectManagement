import { describe, expect, it } from 'vitest';
import { buildCommitments, managerMatters, waitingOnOf, type CommitmentTaskInput } from '@almodeer/domain';
import { commitmentPageWords, partyPageWords, waitWords } from '@almodeer/i18n';
import { partyHeadline, sidesOf } from '../../people/partyView';
import type { PlanTask } from '../../plan/data';
import { pastTheirDates } from '../../run/view';
import type { CommitmentsData } from '../data';
import { dayOf, foldOf, leadOf, waitsOf, type Wait, type WaitLink } from './lists';
import { piecesOf } from './view';

const TODAY = '2027-03-10';
const late = { status: 'in_progress', progress: 'late' } as const;
const task = (id: string, name: string, who: string, finish: string, over: Partial<CommitmentTaskInput> = {}): CommitmentTaskInput => ({ id, name, row: id.charCodeAt(0), summary: false, milestone: false, start: '2027-02-01', finish, deadline: null, baselineFinish: null, percentComplete: 0, status: 'not_started', progress: 'on_track', critical: false, totalSlack: 5, waitingOn: [], assignees: [who], owedToPartyId: null, notes: null, ...over });

// Yousef's document and Dana's prototype hold up Salma's review, the review Layla's milestone, the milestone Tariq's build; the document alone holds the handbook too.
const PLAN = [
  task('a', 'Document', 'yousef', '2027-02-14', { percentComplete: 60, ...late }),
  task('b', 'Prototype', 'dana', '2027-02-10', late),
  task('c', 'Review', 'salma', '2027-02-28'),
  task('d', 'Design accepted', 'layla', '2027-03-07', { milestone: true, owedToPartyId: 'qamar' }),
  task('e', 'Build', 'tariq', '2027-04-11'),
  task('f', 'Handbook', 'yousef', '2027-07-25'),
];
const LINKS: WaitLink[] = [['a', 'c'], ['b', 'c'], ['c', 'd'], ['d', 'e'], ['a', 'f']].map(([predecessorId, successorId]) => ({ predecessorId: predecessorId!, successorId: successorId! }));

const PEOPLE = [['layla', 'Layla Haddad', 'internal'], ['yousef', 'Yousef Karim', 'internal'], ['dana', 'Dana Yassin', 'internal'], ['tariq', 'Tariq Habib', 'internal'], ['salma', 'Salma Rahman', 'client']] as const;

function dataOf(tasks: CommitmentTaskInput[], links: readonly WaitLink[]): CommitmentsData {
  const status = new Map(tasks.map((t) => [t.id, t.status]));
  const all = links.map((l) => ({ ...l, type: 'FS' as const }));
  return {
    today: TODAY,
    myPersonId: 'layla',
    managerPersonId: 'layla',
    commitments: buildCommitments({ today: TODAY, links: all, checkins: [], managerPersonId: 'layla', tasks: tasks.map((t) => ({ ...t, waitingOn: waitingOnOf(all.filter((l) => l.successorId === t.id), (id) => status.get(id)) })) }),
    people: PEOPLE.map(([id, name, partyKind]) => ({ id, name, partyKind, partyId: partyKind === 'internal' ? 'us' : 'qamar', partyName: '', roleTitle: null, hasAccount: true, onProject: true, told: false })),
    parties: [{ id: 'us', name: 'Sarab Systems', kind: 'internal' }, { id: 'qamar', name: 'Qamar Health Cluster', kind: 'client' }],
    told: [],
  } as unknown as CommitmentsData;
}
const pieces = (data: CommitmentsData, tasks: CommitmentTaskInput[], links = LINKS) => piecesOf(data, tasks.map((t) => ({ ...t, expected: null, due: t.finish, late: t.progress === 'late', deadlines: [] })) as unknown as PlanTask[], { manages: true, dated: false }, links.map((l) => ({ ...l, type: 'FS' })));
function waits(who: string, tasks = PLAN, links = LINKS) {
  const data = dataOf(tasks, links);
  return waitsOf(data, pieces(data, tasks, links), links, who);
}
const names = (row: Wait) => [...row.people.map((p) => p.name.split(' ')[0]), ...row.parties.map((p) => p.name)];

describe('the two lists', () => {
  it('lead with the same person as Today, whichever late piece holds the most, and so does Run', () => {
    const none = { pm: true, factsToCheck: 0, reading: null, people: new Map(), asked: new Map(), slips: [], questions: [], questionsFor: null, deliveries: [], sponsorAsks: [], exceptions: [], requests: [], toCarry: [], decisions: [], entries: [], unassigned: [], pastContract: [], unlinked: [], replan: null, sprint: null, due: [], accepted: [], lookBacks: [] };
    // The licence is latest of all and holds the least: a path of its own, after the other two.
    const plan = [...PLAN, task('s', 'Licence', 'rami', '2027-01-10', late), task('t', 'Training', 'tariq', '2027-04-20')];
    for (const by of ['a', 'b']) {
      const links = [...LINKS.filter((l) => l.successorId !== 'f'), { predecessorId: by, successorId: 'f' }, { predecessorId: 's', successorId: 't' }];
      const today = managerMatters({ ...none, today: TODAY, commitments: dataOf(plan, links).commitments });
      const { waitsFor } = waits('layla', plan, links);
      expect(waitsFor.filter((r) => r.stands === 'late').map((r) => r.id)).toEqual(['b', 'a', 's']);
      expect(today.flatMap((m) => (m.kind === 'chain' ? m.tasks.map((t) => t.taskId) : []))).toEqual(['b', 'a', 's']);
      expect(pastTheirDates(pieces(dataOf(plan, links), plan)).first.map((c) => c.id)).toEqual(['b', 'a', 's']);
    }
  });

  it('name whoever has the late work, and in the reader’s own list whoever waits for it, a party with them', () => {
    const { waitsFor, waitedOn } = waits('layla');
    expect(waitsFor.slice(0, 2).map((r) => [r.piece.name, names(r)])).toEqual([['Prototype', ['Dana']], ['Document', ['Yousef']]]);
    expect(waitedOn.map((r) => [r.piece.name, names(r)])).toEqual([['Design accepted', ['Tariq', 'Qamar Health Cluster']]]);
  });

  it('wait for the party a milestone was delivered to, and not for whoever delivered it', () => {
    const tasks = PLAN.map((t) => (t.id === 'd' ? { ...t, deadline: '2027-03-07', deliveredOn: '2027-03-09', deliveredTo: 'client' as const } : 'abc'.includes(t.id) ? { ...t, status: 'done' as const, progress: 'done' as const, percentComplete: 100 } : t));
    expect(names(waits('tariq', tasks).waitsFor[0]!)).toEqual(['Qamar Health Cluster']);
  });
});

describe('what the client is owed and nobody has', () => {
  const free = (over: Partial<CommitmentTaskInput> = {}) => PLAN.map((t) => (t.id === 'd' ? { ...t, assignees: [], progress: 'late' as const, ...over } : t));

  it('has the client wait for the project manager, as it does where the manager has it', () => {
    const [had] = waits('layla').waitedOn;
    const { waitedOn } = waits('layla', free());
    expect(waitedOn.map((r) => [r.piece.name, r.stands, names(r)])).toEqual([['Design accepted', 'late', ['Tariq', 'Qamar Health Cluster']]]);
    expect([names(waitedOn[0]!), waitedOn[0]!.behind]).toEqual([names(had!), had!.behind]);
    expect(dayOf(waitWords('en', TODAY), waitedOn[0]!)).toEqual(dayOf(waitWords('en', TODAY), had!));
  });

  it('is held up by as many as ever, and holds as many up itself, everywhere the page says so', () => {
    const counted = (tasks: CommitmentTaskInput[]) => {
      const all = pieces(dataOf(tasks, LINKS), tasks);
      return [...all.all, ...all.unowned].map((c): [string, number] => [c.id, c.downstream]).sort();
    };
    expect(counted(PLAN)).toEqual([['a', 4], ['b', 3], ['c', 2], ['d', 1], ['e', 0], ['f', 0]]);
    // The milestone itself is nobody's commitment now: each count is less by that one alone.
    expect(counted(free())).toEqual([['a', 3], ['b', 2], ['c', 1], ['d', 1], ['e', 0], ['f', 0]]);
    expect(waits('layla', free()).waitsFor.map((r) => [r.id, r.behind.map((c) => c.id)])).toEqual([['b', ['c', 'e']], ['a', ['c', 'e', 'f']]]);
  });

  it('is in nobody else’s lists, and in nobody’s once it is done or delivered', () => {
    const named = (who: string, tasks: CommitmentTaskInput[]) => Object.values(waits(who, tasks)).flat().map((r: Wait) => r.id);
    for (const [who] of PEOPLE.slice(1)) expect([who, named(who, free()).includes('d')]).toEqual([who, false]);
    for (const over of [{ status: 'done', progress: 'done' }, { deadline: '2027-03-07', deliveredOn: '2027-03-09', deliveredTo: 'client', delivered: { on: '2027-03-09', daysAfter: 2, to: 'client' } }] as Partial<CommitmentTaskInput>[]) expect(named('layla', free(over))).not.toContain('d');
  });
});

describe('work that nobody has and only our own team waits for', () => {
  /** Dana's prototype, before anybody has it. */
  const free = (over: Partial<CommitmentTaskInput> = {}) => PLAN.map((t) => (t.id === 'b' ? { ...t, assignees: [], ...over } : t));
  const ours = [...LINKS.filter((l) => l.successorId !== 'c'), { predecessorId: 'b', successorId: 'e' }];

  it('stands in the project manager’s list under whoever waits for it, and in nobody else’s', () => {
    expect(waits('layla', free(), ours).waitedOn.map((r) => [r.piece.name, r.stands, names(r)])).toContainEqual(['Prototype', 'late', ['Tariq']]);
    for (const [who] of PEOPLE.slice(1)) expect([who, waits(who, free(), ours).waitedOn.map((r) => r.id).includes('b')]).toEqual([who, false]);
  });

  it('is in the table of all of it too, while somebody waits for it', () => {
    const unowned = (tasks: CommitmentTaskInput[], links = ours) => pieces(dataOf(tasks, links), tasks, links).unowned.map((c) => [c.id, c.owners.length, c.owedToName]);
    expect(unowned(free())).toEqual([['b', 0, null]]);
    expect(unowned(free({ status: 'done', progress: 'done', percentComplete: 100 }))).toEqual([]);
    expect(unowned(free(), ours.filter((l) => l.predecessorId !== 'b'))).toEqual([]);
    // A milestone is no work to take on.
    expect(unowned(free({ milestone: true }))).toEqual([]);
  });

  it('is in neither list where only the manager’s own work comes after it', () => {
    const alone = [{ predecessorId: 'b', successorId: 'd' }];
    expect(waits('layla', free(), alone).waitedOn.map((r) => r.id)).not.toContain('b');
  });
});

describe('a list that names pieces it doesn’t hold', () => {
  const whole = dataOf(PLAN, LINKS);
  /** Every way to leave some of the plan out of the list, while the rest still names them. */
  const partial = Array.from({ length: 2 ** PLAN.length }, (_, left) => {
    const withheld = PLAN.filter((_task, i) => left & (1 << i)).map((t) => t.id);
    return { withheld, data: { ...whole, commitments: whole.commitments.filter((c) => !withheld.includes(c.taskId)) } };
  });

  it('gives everybody their two lists of what it holds, and Run the late work in it', () => {
    for (const { withheld, data } of partial) {
      const all = pieces(data, PLAN);
      const lists = PEOPLE.map(([who]) => waitsOf(data, all, LINKS, who));
      const named = [...lists.flatMap((l) => [...l.waitsFor, ...l.waitedOn]).flatMap((r) => [r.piece, ...r.behind]), ...Object.values(all.holding).flat(), ...pastTheirDates(all).first];
      expect([withheld, named.filter((p) => !p || withheld.includes(p.id))]).toEqual([withheld, []]);
      // How many wait for a piece is how many of them the list can name.
      for (const { piece, behind } of lists.flatMap((l) => l.waitsFor)) expect(piece.downstream).toBe(behind.length);
    }
  });

  it('gives a party’s page both sides of what it holds, and says of none of it that something is left out', () => {
    const [w, cw] = [partyPageWords('en', TODAY), commitmentPageWords('en', TODAY)];
    const page = (data: CommitmentsData, tasks = PLAN) => {
      const all = pieces(data, tasks);
      const between = all.parties.find((p) => p.id === 'qamar') ?? null;
      return { says: partyHeadline({ locale: 'en', today: TODAY }, between).lines.join(' '), sides: between ? sidesOf(between, all.byId, w, cw) : [] };
    };
    for (const { withheld, data } of partial) expect([withheld, page(data).sides.map((s) => s.id).filter((id) => !'cd'.includes(id))]).toEqual([withheld, []]);
    const without = (...ids: string[]) => page({ ...whole, commitments: whole.commitments.filter((c) => !ids.includes(c.taskId)) }, PLAN.filter((t) => !ids.includes(t.id)));
    const review = (of: ReturnType<typeof page>) => of.sides.find((s) => s.id === 'c')?.stands;
    expect(review(page(whole))).toEqual({ words: w.waitsOf(2), tone: 'risk' });
    expect(review(without('a'))).toEqual({ words: w.waitsOf(1), tone: 'risk' });
    expect(review(without('a', 'b'))).toBeNull();
    expect(without('c', 'd')).toEqual({ says: partyHeadline({ locale: 'en', today: TODAY }, null).lines.join(' '), sides: [] });
  });
});

describe('the day a row says', () => {
  const said = (locale: 'en' | 'ar', stands: Wait['stands'], over: Partial<Wait['piece']>) => {
    const piece = { due: '2027-08-31', otherDue: null, owesNoDay: false, delivered: null, lateBy: 0, lands: null, expected: null, ...over } as Wait['piece'];
    return dayOf(waitWords(locale, TODAY), { piece, stands })
      .map((bit) => bit.words)
      .join('')
      .replace(/[\u2060-\u206F]/g, '')
      .replace(/\u00A0/g, ' ');
  };

  it('is the earliest there is where the app worked it out from the plan, and never what is expected', () => {
    for (const stands of ['miss', 'moved'] as const) {
      expect(said('en', stands, { lands: '2027-09-26' })).toBe('Due 31 Aug, earliest 26 Sep');
      expect(said('ar', stands, { lands: '2027-09-26' })).toBe('الاستحقاق 31 أغسطس، أقرب موعد 26 سبتمبر');
    }
    // Late work says how late it is, and no day that nobody gave.
    expect(said('en', 'late', { lateBy: 24, lands: '2027-04-01' })).toBe('24 days late');
  });

  it('is the contract’s own day where that is a day off, with the working day before it, and the working day alone for whoever isn’t told of the clause', () => {
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    expect([said('en', 'later', { due: '2027-05-13', off }), said('en', 'later', { due: '2027-05-13' })]).toEqual(['Due 15 May (a Saturday, so by 13 May)', 'Due 13 May']);
    expect(said('ar', 'later', { due: '2027-05-13', off })).toBe('الاستحقاق 15 مايو (يوم السبت، أي بحلول 13 مايو)');
    // Lateness is counted from the working day, so what lands on the day off itself passes its date.
    expect(said('en', 'miss', { due: '2027-05-13', off, expected: '2027-05-15' })).toBe('Due 15 May (a Saturday, so by 13 May), expected 15 May');
  });

  it('is expected only where its owner gave it, before the day the plan has', () => {
    expect(said('en', 'miss', { lands: '2027-09-26', expected: '2027-10-05' })).toBe('Due 31 Aug, expected 5 Oct');
    expect(said('ar', 'miss', { lands: '2027-09-26', expected: '2027-10-05' })).toBe('الاستحقاق 31 أغسطس، المتوقع 5 أكتوبر');
    expect(said('en', 'late', { lateBy: 24, lands: '2027-04-01', expected: '2027-04-04' })).toBe('24 days late, expected 4 Apr');
  });

  it('says that its owner says it will miss its date, before the earliest there is, and not where they gave a day', () => {
    const word = { confidence: 'will_miss' } as Wait['piece']['word'];
    expect([said('en', 'miss', { word }), said('en', 'miss', { word, lands: '2027-09-26' })]).toEqual(['Due 31 Aug, will miss its date', 'Due 31 Aug, will miss its date, earliest 26 Sep']);
    expect(said('ar', 'miss', { word, lands: '2027-09-26' })).toBe('الاستحقاق 31 أغسطس، لن يُنجز في موعده، أقرب موعد 26 سبتمبر');
    expect(said('en', 'miss', { word, lands: '2027-09-26', expected: '2027-10-05' })).toBe('Due 31 Aug, expected 5 Oct');
  });

  it('says that work is at risk where no day passes its date, and its date alone where nothing is wrong', () => {
    expect(said('en', 'miss', { lands: '2027-08-31' })).toBe('Due 31 Aug, at risk');
    expect(said('en', 'soon', { lands: '2027-08-31' })).toBe('Due 31 Aug');
  });
});

describe('what a list shows', () => {
  const row = (id: string, stands: Wait['stands']) => ({ id, stands }) as Wait;

  it('folds what has time under what needs a look, and leaves no line for one row alone', () => {
    const rows = [row('a', 'late'), row('b', 'miss'), row('c', 'soon'), row('d', 'moved'), row('e', 'later')];
    expect(foldOf(rows)).toMatchObject({ shown: rows.slice(0, 3), rest: rows.slice(3), calm: false });
    expect(foldOf(rows.slice(0, 4))).toMatchObject({ shown: rows.slice(0, 4), rest: [] });
  });

  it('is calm only where all of it keeps its day, and then names what comes next', () => {
    expect(foldOf([row('a', 'later'), row('b', 'later')])).toMatchObject({ shown: [{ id: 'a' }], rest: [{ id: 'b' }], calm: true });
    expect(foldOf([row('a', 'moved'), row('b', 'later'), row('c', 'later')])).toMatchObject({ shown: [{ id: 'a' }], calm: false });
  });

  it('leads with the first late row its reader can do something about, and with the first of all where there is none', () => {
    const lists = { waitsFor: [row('a', 'late'), row('b', 'late')], waitedOn: [row('c', 'late')] };
    expect(leadOf(lists, ['waitsFor', 'waitedOn'], ({ id }) => id !== 'a')).toEqual({ list: 'waitsFor', id: 'b' });
    expect(leadOf(lists, ['waitedOn', 'waitsFor'], () => false)).toEqual({ list: 'waitedOn', id: 'c' });
    expect(leadOf({ waitsFor: [row('a', 'miss')], waitedOn: [] }, ['waitsFor', 'waitedOn'], () => true)).toBeNull();
  });
});
