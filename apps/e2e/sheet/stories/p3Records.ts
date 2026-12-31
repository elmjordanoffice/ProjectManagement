/** The demo project's plan on its pinned day, from which the app's own rule makes the commitments, as the server does. */
import { blockedChains, buildCommitments, deliveredOf, waitingOnOf, whatMattersNow, type CheckinInput, type PartyKind } from '@almodeer/domain';
import type { CommitmentsData } from '@/commitments/data';
import type { PlanTask } from '@/plan/data';

export const TODAY = '2027-03-10';
export const CONTRACT = '2027-08-31';

type Row = readonly [row: number, under: number, name: string, start: string, finish: string, expected: string | null, due: string | null, deadline: string | null, done: number, doneOn: string | null, who: readonly string[], owedTo: PartyKind | null, marks: string, slack: number];

/** M a milestone, C on the critical path, L late, W waits, B less done than planned, S a phase. */
const PLAN: readonly Row[] = [
  [1, 0, 'Start-up', '2027-01-10', '2027-01-17', null, null, null, 100, '2027-01-21', [], null, 'CS', 0],
  [2, 1, 'Confirm the sponsor and single point of contact', '2027-01-10', '2027-01-14', null, '2027-01-14', null, 100, '2027-01-14', ['layla'], null, '', 1],
  [3, 1, 'Mobilise the team and tools', '2027-01-10', '2027-01-14', null, '2027-01-14', null, 100, '2027-01-17', ['hana'], null, '', 1],
  [4, 1, 'Project kick-off', '2027-01-17', '2027-01-17', null, '2027-01-17', null, 100, '2027-01-21', ['layla'], 'client', 'MC', 0],
  [5, 0, 'Design', '2027-01-18', '2027-02-28', '2027-04-04', null, null, 53, null, [], null, 'CLS', 0],
  [6, 5, 'Requirements workshops', '2027-01-18', '2027-01-31', null, '2027-01-31', null, 100, '2027-02-04', ['dana', 'yousef'], null, 'C', 0],
  [7, 5, 'Write the solution design document', '2027-01-25', '2027-02-14', '2027-03-17', '2027-02-14', null, 60, null, ['yousef'], null, 'CL', 0],
  [8, 5, 'UX design and clickable prototype', '2027-01-21', '2027-02-10', '2027-03-21', '2027-02-10', null, 50, null, ['dana'], null, 'L', 2],
  [9, 5, 'Client review of the design', '2027-02-15', '2027-02-28', '2027-04-04', '2027-02-28', null, 0, null, ['salma'], null, 'CLW', 0],
  [10, 5, 'Solution design accepted', '2027-02-28', '2027-02-28', '2027-04-04', '2027-03-07', '2027-03-07', 0, null, ['layla'], 'client', 'MCLW', 0],
  [11, 0, 'Build and integrate', '2027-02-08', '2027-04-25', '2027-05-30', null, null, 0, null, [], null, 'CLS', 0],
  [12, 11, 'Set up development and test environments', '2027-02-08', '2027-02-21', '2027-03-24', '2027-02-21', null, 0, null, ['tariq'], null, 'LW', 25],
  [13, 11, 'Build appointment booking', '2027-03-01', '2027-04-11', '2027-05-16', '2027-04-11', null, 0, null, ['tariq'], null, 'CW', 0],
  [14, 11, 'Build test results and prescription renewals', '2027-03-15', '2027-04-25', '2027-05-30', '2027-04-25', null, 0, null, ['tariq'], null, 'CW', 0],
  [15, 11, 'Build secure messaging', '2027-02-22', '2027-03-21', '2027-04-21', '2027-03-21', null, 0, null, ['sami'], null, 'W', 25],
  [16, 11, 'Integrate with the hospital information system', '2027-03-01', '2027-04-25', '2027-05-30', '2027-04-18', null, 0, null, ['sami', 'yousef'], null, 'W', 4],
  [17, 11, 'Integration complete', '2027-04-25', '2027-04-25', '2027-05-30', '2027-04-30', '2027-04-30', 0, null, ['yousef'], 'client', 'MW', 4],
  [18, 11, 'Production environment ready', '2027-03-15', '2027-04-25', '2027-05-30', '2027-05-13', '2027-05-13', 0, null, ['rami'], null, 'W', 14],
  [19, 0, 'Testing', '2027-04-26', '2027-07-25', '2027-08-29', null, null, 0, null, [], null, 'CS', 0],
  [20, 19, 'System testing', '2027-04-26', '2027-06-06', '2027-07-11', '2027-06-06', null, 0, null, ['lina'], null, 'CW', 0],
  [21, 19, 'Anonymised test data from the client', '2027-05-17', '2027-05-23', '2027-06-01', '2027-05-23', null, 0, null, ['salma'], null, 'C', 0],
  [22, 19, 'Release for user acceptance testing', '2027-06-06', '2027-06-06', '2027-07-11', '2027-06-15', '2027-06-15', 0, null, ['yousef'], 'client', 'MCW', 0],
  [23, 19, 'User acceptance testing', '2027-06-07', '2027-07-25', '2027-08-29', '2027-07-25', null, 0, null, ['lina'], null, 'CW', 0],
  [24, 19, 'User acceptance testing complete', '2027-07-25', '2027-07-25', '2027-08-29', '2027-08-03', '2027-08-03', 0, null, ['lina'], 'client', 'MCW', 0],
  [25, 0, 'Training and go-live', '2027-06-07', '2027-08-22', '2027-09-26', null, null, 0, null, [], null, 'CS', 0],
  [26, 25, 'Prepare the training materials', '2027-06-07', '2027-07-04', '2027-08-08', '2027-07-04', null, 0, null, ['dana'], null, 'W', 25],
  [27, 25, 'Train forty client staff as trainers', '2027-07-05', '2027-07-18', '2027-08-22', '2027-07-18', null, 0, null, ['hana'], 'client', 'W', 25],
  [28, 25, 'Write the operations handbook', '2027-07-12', '2027-07-25', '2027-08-29', '2027-07-25', null, 0, null, ['yousef'], null, '', 45],
  [29, 25, 'Migrate data and rehearse go-live', '2027-07-26', '2027-08-22', '2027-09-26', '2027-08-22', null, 0, null, ['tariq', 'yousef'], null, 'CW', 0],
  [30, 25, 'Keep the phone booking line running', '2027-08-09', '2027-08-22', '2027-09-26', '2027-08-22', null, 0, null, ['hana'], null, '', 25],
  [31, 25, 'Go-live', '2027-08-22', '2027-08-22', '2027-09-26', '2027-08-31', '2027-08-31', 0, null, ['layla'], 'client', 'MCW', 0],
  [32, 0, 'Warranty and handover', '2027-08-23', '2027-09-26', '2027-10-31', null, null, 0, null, [], null, 'CS', 0],
  [33, 32, 'Hypercare support', '2027-08-23', '2027-09-19', '2027-10-24', '2027-09-19', null, 0, null, ['yousef', 'sami'], null, 'CW', 0],
  [34, 32, 'Hand over and close the project', '2027-09-20', '2027-09-26', '2027-10-31', '2027-09-26', null, 0, null, ['layla'], 'client', 'CW', 0],
];

export const LINKS = [
  '2 FS 4', '3 FS 4', '4 FS 6', '6 SS 7', '6 SS 8', '7 FS 9', '8 FS 9', '9 FS 10', '7 FS 12', '10 FS 13', '13 SS 14', '12 FS 15', '10 FS 16', '16 FS 17', '16 SS 18', '14 FS 20', '15 FS 20', '16 FF 20', '22 FS 23', '20 FS 22', '21 FS 23', '23 FS 24', '23 SS 26', '23 FF 28', '26 FS 27', '24 FS 29', '31 SF 30', '29 FS 31', '27 FS 31', '18 FS 31', '31 FS 33', '33 FS 34',
].map((l) => {
  const [from, type, to] = l.split(' ') as [string, 'FS' | 'SS' | 'FF' | 'SF', string];
  return { from, to, ends: type };
});

/** The day the design's milestone was delivered, in the plan where it was. */
const DELIVERED = '2027-03-09';

const PEOPLE = [
  ['dana', 'Dana Yassin', 'UX designer', 'internal', false],
  ['hana', 'Hana Aziz', 'PMO analyst', 'internal', true],
  ['layla', 'Layla Haddad', 'Project manager', 'internal', true],
  ['lina', 'Lina Farouk', 'Test lead', 'internal', false],
  ['omar', 'Omar Saleh', 'Delivery director', 'internal', true],
  ['sami', 'Sami Odeh', 'Integration engineer', 'internal', false],
  ['tariq', 'Tariq Habib', 'Software engineer', 'internal', false],
  ['yousef', 'Yousef Karim', 'Technical lead', 'internal', true],
  ['khalid', 'Khalid Mansour', 'Procurement manager', 'client', false],
  ['salma', 'Salma Rahman', 'Director of digital health', 'client', true],
  ['rami', 'Rami Aoun', 'Account manager', 'vendor', true],
] as const;
const PARTIES = { internal: 'Sarab Systems', client: 'Qamar Health Cluster', vendor: 'Bayan Hosting' } as const;

export type Who = (typeof PEOPLE)[number][0];

export const CHECKINS: readonly CheckinInput[] = (
  [
    [7, 'yousef', 'likely', '2027-03-02', null, null],
    [8, 'dana', 'at_risk', '2027-03-04', 'The booking flow needs another round with the clinicians.', 'Layla Haddad'],
    [9, 'salma', 'sure', '2027-02-17', null, null],
    [12, 'tariq', 'likely', '2027-03-01', null, 'Hana Aziz'],
    [18, 'rami', 'sure', '2027-03-03', null, null],
  ] as const
).map(([row, personId, confidence, checkedOn, note, recordedBy]) => ({ id: `check-${row}`, taskId: String(row), personId, confidence, percent: null, note, noteSource: note ? 'owner' : null, checkedOn, createdAt: `${checkedOn}T09:00:00Z`, recordedBy }));

export interface PlanAs {
  reader?: Who;
  /** Every row that is late or open is done: what a finished project shows. */
  finished?: boolean;
  /** Nothing is past its date and nothing holds anything up. */
  calm?: boolean;
  /** The design is done, and its milestone was delivered two days after its date and waits for the client. */
  delivered?: boolean;
  /** One piece's name, so long that it has to fold. */
  long?: string;
  checkins?: readonly CheckinInput[];
}

export function planOf({ finished = false, calm = false, delivered = false, long }: PlanAs = {}): PlanTask[] {
  const read = PLAN.map(([row, under, name, start, finish, expected, due, deadline, done, doneOn, who, owedTo, marks, slack]) => {
    const past = finished || (calm && row <= 12) || (delivered && row >= 7 && row <= 9);
    const deliveredOn = delivered && row === 10 ? DELIVERED : null;
    const status = past || done === 100 ? 'done' : done > 0 ? 'in_progress' : 'not_started';
    const late = !past && !deliveredOn && marks.includes('L');
    return {
      id: String(row),
      parentId: under ? String(under) : null,
      row,
      name: long && row === 7 ? long : name,
      summary: marks.includes('S'),
      milestone: marks.includes('M'),
      start,
      finish,
      expected: past || deliveredOn ? null : calm ? finish : expected,
      due,
      // Annex B, B.5 gives the production environment Saturday 15 May.
      off: row === 18 ? { on: '2027-05-15', by: '2027-05-13', holiday: false } : null,
      deadline,
      altDeadline: row === 22 ? { date: '2027-06-22', source: 'Annex B, M4' } : null,
      deadlines: deadline ? [{ date: deadline, source: null }, ...(row === 22 ? [{ date: '2027-06-22', source: null }] : [])] : [],
      percentComplete: past ? 100 : done,
      status,
      doneOn: doneOn ?? (past ? finish : null),
      assignees: who.map((personId) => ({ personId, allocation: 100 })),
      baseline: { start, finish: due ?? finish, duration: 1 },
      owedToPartyId: owedTo,
      critical: marks.includes('C'),
      totalSlack: slack,
      late,
      waiting: !past && !deliveredOn && marks.includes('W'),
      delivered: deliveredOf({ status, deliveredOn, deliveredTo: 'client', dates: due ? [due] : [] }),
      behind: !past && marks.includes('B'),
      progress: status === 'done' ? 'done' : late ? 'late' : marks.includes('B') ? 'behind' : 'not_started',
      notes: null,
    };
  });
  const status = new Map(read.map((t) => [t.id, t.status]));
  return read.map((t) => ({ ...t, waitingOn: waitingOnOf(LINKS.filter((l) => l.to === t.id).map((l) => ({ predecessorId: l.from, type: l.ends })), (id) => status.get(id) as PlanTask['status'] | undefined) })) as unknown as PlanTask[];
}

export const commitmentsOf = ({ reader = 'layla', checkins = CHECKINS, ...as }: PlanAs = {}): CommitmentsData => commitmentsFrom(planOf(as), LINKS, reader, checkins);

const runs = (who: Who) => who === 'layla' || who === 'hana';

/** The commitments of any plan of these people. `toldTo`: the pieces whose day was given to the reader. */
export function commitmentsFrom(plan: readonly PlanTask[], links: readonly (typeof LINKS)[number][], reader: Who, checkins: readonly CheckinInput[], toldTo: readonly string[] = []): CommitmentsData {
  const commitments = buildCommitments({
    today: TODAY,
    tasks: plan.map((t) => ({ ...t, altDeadline: t.altDeadline?.date ?? null, baselineFinish: t.baseline?.finish ?? null, deliveredOn: t.delivered?.on ?? null, deliveredTo: t.delivered?.to, assignees: t.assignees.map((a) => a.personId) })),
    links: links.map((l) => ({ predecessorId: l.from, successorId: l.to, type: l.ends })),
    checkins: [...checkins],
    managerPersonId: 'layla',
    keyTaskId: '31',
  });
  const offs = new Map(plan.map((t) => [t.id, t.off]));
  return {
    today: TODAY,
    myPersonId: reader,
    managerPersonId: 'layla',
    canRecordFor: runs(reader),
    people: PEOPLE.map(([id, name, roleTitle, kind, hasAccount]) => ({ id, name, roleTitle, partyId: kind, partyName: PARTIES[kind], partyKind: kind, hasAccount, onProject: true, told: kind === 'internal' && hasAccount && id !== 'omar' })),
    managers: ['layla', 'hana'],
    parties: (['internal', 'client', 'vendor'] as const).map((kind) => ({ id: kind, name: PARTIES[kind], kind })),
    // The contract's own day beside the working day before it, as the server puts it there for whoever can read the clause.
    commitments: commitments.map((c) => ({ ...c, ...(c.dueSource === 'deadline' && offs.get(c.taskId) ? { off: offs.get(c.taskId)! } : null) })),
    told: [...checkins].flatMap((c) => (c.expectedOn && toldTo.includes(c.taskId) ? [{ taskId: c.taskId, expectedOn: c.expectedOn }] : [])),
    letterLanguage: runs(reader) ? 'en' : null,
    chains: blockedChains(commitments),
    mine: whatMattersNow(commitments, reader),
  };
}
