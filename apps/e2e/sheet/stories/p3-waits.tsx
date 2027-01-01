import { calendarDaysBetween } from '@almodeer/domain';
import type { PlanTask } from '@/plan/data';
import { Refused } from '../served';
import type { Stories } from '../story';
import { SALMA, PARTY } from './p3Party';
import { commitments, type Of, type Plan } from './p3CommitmentsPage';
import { LINKS, planOf, TODAY, type Who } from './p3Records';

/** The two lists of Commitments: whom do I wait for, and who waits for me. The records are the demo project's. */

const LONG = 'Write the solution design document with the interface specification of the national appointments exchange and the data dictionary of the hospital information system';
const later = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Eight streams of 25: five of them wait behind something late, each somebody else's. */
const STREAMS = ['appointments', 'patient records', 'billing', 'pharmacy', 'laboratory results', 'imaging', 'secure messaging', 'reporting'];
const STEPS = ['Map the process for', 'Agree the rules for', 'Design the screens for', 'Review the design of', 'Set up the data for', 'Build the first part of', 'Build the second part of', 'Connect the hospital system to', 'Write the messages for', 'Check the Arabic of', 'Test the first part of', 'Test the second part of', 'Fix what the tests found in', 'Load the test records for', 'Measure the speed of', 'Review the security of', 'Write the help pages for', 'Train the first clinic on', 'Pilot', 'Fix what the pilot found in', 'Prepare the release of', 'Rehearse the release of', 'Release', 'Watch the first week of', 'Hand over'];
const DOES: readonly Who[] = ['yousef', 'dana', 'tariq', 'sami', 'lina', 'hana', 'rami', 'salma'];
function largePlan(): Plan {
  const [model] = planOf();
  const links: typeof LINKS = [];
  const tasks = STREAMS.flatMap((stream, s) =>
    STEPS.map((step, i): PlanTask => {
      const row = s * STEPS.length + i + 1;
      const [start, finish] = [later('2027-02-15', s * 4 + i * 9), later('2027-02-21', s * 4 + i * 9)];
      const done = finish < TODAY && !(s < 5 && i > 0 && finish >= later(TODAY, -18 + s));
      const slip = s < 5 ? 14 + s * 3 : 0;
      const late = !done && finish < TODAY;
      if (i) links.push({ from: String(row - 1), to: String(row), ends: 'FS' });
      return { ...model!, id: String(row), parentId: null, row, name: `${step} ${stream}`, summary: false, milestone: false, start, finish, expected: done ? null : later(finish, slip), due: finish, deadline: null, deadlines: [], percentComplete: done ? 100 : 0, status: done ? 'done' : 'not_started', doneOn: done ? finish : null, baseline: { start, finish, duration: 5 }, assignees: [{ personId: i === STEPS.length - 1 || i === 14 ? 'layla' : DOES[(s + i) % DOES.length]!, allocation: 100 }], owedToPartyId: i === STEPS.length - 1 ? 'client' : null, late, progress: done ? 'done' : late ? 'late' : 'not_started', totalSlack: calendarDaysBetween(finish, '2027-12-31') } as unknown as PlanTask;
    }),
  );
  const undone = new Set(tasks.filter((t) => t.status !== 'done').map((t) => t.id));
  const plan = tasks.map((t) => ({ ...t, waitingOn: links.filter((l) => l.to === t.id && undone.has(l.from)).map((l) => l.from) }));
  return { tasks: plan, links };
}

/** A team member with one thing to do, and one to wait for. */
const single = (): Plan => ({
  tasks: planOf().filter((t) => ['8', '16'].includes(t.id)).map((t) => ({ ...t, assignees: t.assignees.slice(-1), waitingOn: t.id === '16' ? ['8'] : [] })),
  links: [{ from: '8', to: '16', ends: 'FS' }],
});

/** Nobody waits for the reader: the pieces of theirs that others wait for are done. */
const without = (own: readonly string[]): Plan => ({ tasks: planOf().filter((t) => !own.includes(t.id)), links: LINKS.filter((l) => !own.includes(l.from) && !own.includes(l.to)) });

/** Two of what the client is owed, the design that is late and the integration to come, with nobody on them. */
const unowned = (): Plan => ({ tasks: planOf().map((t) => (['10', '17'].includes(t.id) ? { ...t, assignees: [] } : t)), links: LINKS });

const at = (of: Of = {}) => commitments(of);
const party = (rows: typeof SALMA = SALMA) => commitments({ reader: 'salma', over: { 'commitments.party': { ...PARTY, commitments: rows } } });

const DANA = /^(Ask Dana for a date|سؤال Dana عن موعد الإنجاز): /;
const GIVE = /^(Give them a date|إبلاغهم بموعد الإنجاز): /;

const stories: Stories = {
  mine: at(),
  /** What waits for the first of them, by a press. */
  held: at({ press: [/^19 (commitments wait for this|التزامًا بانتظار هذا)$/] }),
  whose: at({ press: [/^(Whose lists|قائمتا مَن): Layla$/] }),
  asked: at({ asked: ['7'] }),
  askedAll: at({ asked: ['7', '8', '21'] }),
  /** Dana has no account, so the panel says it and has a message ready. */
  ask: at({ press: [DANA] }),
  askLetter: at({ press: [DANA, /^(Message to Dana Yassin|رسالة إلى Dana Yassin)$/] }),
  /** The day Layla gives for the piece that three of ours and the client wait for: who reads it is said before it is saved. */
  give: at({ press: [GIVE] }),
  /** Given already: whoever gave it can change it, and tell the client. */
  given: at({ given: [{ row: '10', by: 'layla', on: '2027-04-04' }, { row: '7', by: 'yousef', on: '2027-03-17' }] }),
  tell: at({ given: [{ row: '10', by: 'layla', on: '2027-04-04' }], press: [/^(Change the date|تغيير الموعد): /] }),
  delivered: at({ delivered: true }),
  tariq: at({ params: { who: 'tariq' } }),
  member: at({ reader: 'yousef' }),
  /** Yousef reads the day that Layla gave to whoever waits, and not how sure anybody is. */
  memberTold: at({ reader: 'yousef', given: [{ row: '10', by: 'layla', on: '2027-04-04', told: true }] }),
  memberGive: at({ reader: 'yousef', press: [GIVE] }),
  one: at({ reader: 'yousef', plan: single() }),
  sponsor: at({ reader: 'omar' }),
  noneForMe: at({ plan: without(['10', '31', '34']) }),
  /** The client waits for the project manager where nobody has what it is owed. */
  unowned: at({ plan: unowned() }),
  /** All of it on time: what comes next, and for whom. */
  nobody: at({ calm: true }),
  finished: at({ finished: true }),
  many: at({ plan: largePlan() }),
  long: at({ long: LONG }),
  client: party(),
  clientNone: party([]),
  loading: at({ over: { 'commitments.list': undefined } }),
  failed: at({ over: { 'commitments.list': new Refused('INTERNAL_SERVER_ERROR') } }),
};

export default stories;
