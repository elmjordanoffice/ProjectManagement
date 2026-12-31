import { describe, expect, it } from 'vitest';
import { buildCommitments, managerMatters, waitingOnOf, type CommitmentTaskInput } from '@almodeer/domain';
import { waitWords } from '@almodeer/i18n';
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
    commitments: buildCommitments({ today: TODAY, links: all, checkins: [], managerPersonId: 'layla', tasks: tasks.map((t) => ({ ...t, waitingOn: waitingOnOf(all.filter((l) => l.successorId === t.id), (id) => status.get(id)) })) }),
    people: PEOPLE.map(([id, name, partyKind]) => ({ id, name, partyKind, partyId: partyKind === 'internal' ? 'us' : 'qamar', partyName: '', roleTitle: null, hasAccount: true, onProject: true, told: false })),
    parties: [{ id: 'us', name: 'Sarab Systems', kind: 'internal' }, { id: 'qamar', name: 'Qamar Health Cluster', kind: 'client' }],
    told: [],
  } as unknown as CommitmentsData;
}
const pieces = (data: CommitmentsData, tasks: CommitmentTaskInput[]) => piecesOf(data, tasks.map((t) => ({ ...t, expected: null, due: t.finish, deadlines: [] })) as unknown as PlanTask[], { manages: true, dated: false });
function waits(who: string, tasks = PLAN, links = LINKS) {
  const data = dataOf(tasks, links);
  return waitsOf(data, pieces(data, tasks), links, who);
}
const names = (row: Wait) => [...row.people.map((p) => p.name.split(' ')[0]), ...row.parties.map((p) => p.name)];

describe('the two lists', () => {
  it('lead with the same person as Today, whichever late piece holds the most, and so does Run', () => {
    const none = { pm: true, factsToCheck: 0, reading: null, people: new Map(), asked: new Map(), slips: [], questions: [], questionsFor: null, deliveries: [], sponsorAsks: [], requests: [], decisions: [], entries: [], replan: null, sprint: null, due: [], accepted: [], lookBacks: [] };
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

  it('is expected only where its owner gave it, before the day the plan has', () => {
    expect(said('en', 'miss', { lands: '2027-09-26', expected: '2027-10-05' })).toBe('Due 31 Aug, expected 5 Oct');
    expect(said('ar', 'miss', { lands: '2027-09-26', expected: '2027-10-05' })).toBe('الاستحقاق 31 أغسطس، المتوقع 5 أكتوبر');
    expect(said('en', 'late', { lateBy: 24, lands: '2027-04-01', expected: '2027-04-04' })).toBe('24 days late, expected 4 Apr');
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
