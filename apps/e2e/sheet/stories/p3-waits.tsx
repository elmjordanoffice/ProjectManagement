import { useState } from 'react';
import { calendarDaysBetween } from '@almodeer/domain';
import { commitmentPageWords, waitWords } from '@almodeer/i18n';
import { PartyLists } from '@/commitments/page/PartyLists';
import { TwoLists, TwoListsComing, type Move } from '@/commitments/page/TwoLists';
import { piecesOf } from '@/commitments/page/view';
import { waitsOf, type ListName, type Wait } from '@/commitments/page/lists';
import type { CommitmentsData } from '@/commitments/data';
import { useLook } from '@/kit';
import type { PlanTask } from '@/plan/data';
import { usePressed } from '../pressed';
import { useSay, type Stories } from '../story';
import { PARTY, SALMA } from './p3-commitments';
import { useAsksOf } from './p3Asks';
import { inFrame } from './p3Frame';
import { commitmentsFrom, commitmentsOf, LINKS, planOf, TODAY, type PlanAs, type Who } from './p3Records';

/** The two lists of Commitments: whom do I wait for, and who waits for me. The records are the demo project's. */

const LONG = 'Write the solution design document with the interface specification of the national appointments exchange and the data dictionary of the hospital information system';

interface At extends PlanAs {
  who?: Who;
  manages?: boolean;
  dated?: boolean;
  asked?: readonly string[];
  /** Another plan than the demo's. */
  plan?: Plan;
}
interface Plan {
  tasks: PlanTask[];
  data: CommitmentsData;
  links: typeof LINKS;
}

function Lists({ who: whom, manages = true, dated = false, asked = [], plan: other, ...as }: At) {
  const { locale } = useLook();
  const w = waitWords(locale, TODAY);
  const { data, tasks, links } = other ?? { data: commitmentsOf(as), tasks: planOf(as), links: LINKS };
  const pieces = piecesOf(data, tasks, { manages, dated });
  const [who, setWho] = useState<string>(whom ?? as.reader ?? 'layla');
  const asks = useAsksOf(manages, asked);
  const waits = waitsOf(data, pieces, links.map((l) => ({ predecessorId: l.from, successorId: l.to })), who);
  const me = data.myPersonId;
  const move = ({ piece, stands, people, parties }: Wait, list: ListName): Move | null => {
    if (piece.delivered) return null;
    if (piece.owners.length === 0) return manages ? { words: w.giveOwner, onPress: () => undefined } : null;
    if (stands !== 'late' && stands !== 'miss') return null;
    if (piece.owners.some((p) => p.id === me)) return piece.word?.expected ? { words: w.change, onPress: () => undefined } : { words: list === 'waitedOn' ? w.give(people, parties) : w.change, onPress: () => undefined };
    if (!asks) return null;
    const on = asks.asked.get(piece.id);
    if (on) return { did: { words: w.askedOn(on.on), undo: () => asks.takeBack([piece.id]) } };
    return piece.word?.expected ? null : { words: w.askFor(piece.owners.map((p) => p.name), true), onPress: () => asks.ask([piece.id], false) };
  };
  return <TwoLists w={w} waits={waits} reads={manages || data.myRole === 'sponsor' ? 'asks' : 'answers'} whose={who === me ? null : (pieces.people.get(who) ?? null)} cast={pieces.cast.flatMap((id) => pieces.people.get(id) ?? [])} me={me} onWhose={setWho} move={move} onOpen={() => undefined} all={{ href: '/run/commitments?view=list' }} />;
}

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
  return { tasks: plan, links, data: commitmentsFrom(plan, links, 'layla', []) };
}

const here = { space: 'run', page: 'commitments' } as const;
function Opened({ names }: { names: readonly RegExp[] }) {
  usePressed(names);
  return <Lists />;
}
const pressed = (...names: RegExp[]) => inFrame({ here, reader: 'manager' }, <Opened names={names} />);
const at = (as: At = {}, reader: 'manager' | 'team' | 'sponsor' = 'manager') => inFrame({ here, reader }, <Lists {...as} />);

/** A team member with one thing to do, and one to wait for. */
const single = (): Plan => {
  const tasks = planOf().filter((t) => ['8', '16'].includes(t.id)).map((t) => ({ ...t, name: t.name, assignees: t.assignees.slice(-1), waitingOn: t.id === '16' ? ['8'] : [] }));
  const links = [{ from: '8', to: '16', ends: 'FS' as const }];
  return { tasks, links, data: commitmentsFrom(tasks, links, 'yousef', []) };
};

/** Nobody waits for the reader: the pieces of theirs that others wait for are done. */
const without = (own: readonly string[], plan = planOf()): Plan => {
  const tasks = plan.filter((t) => !own.includes(t.id));
  const links = LINKS.filter((l) => !own.includes(l.from) && !own.includes(l.to));
  return { tasks, links, data: commitmentsFrom(tasks, links, 'layla', []) };
};

function Before({ failed }: { failed: boolean }) {
  const { locale } = useLook();
  const say = useSay();
  return <TwoListsComing reads="asks" w={waitWords(locale, TODAY)} failed={failed ? new Error(say('no answer', 'لا رد')) : null} onRetry={() => undefined} />;
}

function Party({ rows = SALMA }: { rows?: typeof SALMA }) {
  const { locale } = useLook();
  return <PartyLists w={commitmentPageWords(locale, TODAY)} t={waitWords(locale, TODAY)} data={{ ...PARTY, commitments: rows }} said={new Map()} onSay={() => undefined} onExport={() => undefined} exportFailed={null} />;
}
const party = (rows?: typeof SALMA) => inFrame({ here, reader: 'client' }, <Party rows={rows} />);

const stories: Stories = {
  mine: at(),
  /** What waits for the first of them, by a press. */
  held: pressed(/^19 (tasks wait for this|مهمة بانتظار هذا)$/),
  whose: pressed(/^(Whose lists|قائمتا مَن): Layla$/),
  asked: at({ asked: ['7'] }),
  askedAll: at({ asked: ['7', '8', '21'] }),
  delivered: at({ delivered: true }),
  tariq: at({ who: 'tariq' }),
  member: at({ reader: 'yousef', manages: false }, 'team'),
  one: at({ reader: 'yousef', manages: false, plan: single() }, 'team'),
  sponsor: at({ reader: 'omar', who: 'layla', manages: false, dated: true }, 'sponsor'),
  noneForMe: at({ plan: without(['10', '31', '34']) }),
  /** All of it on time: what comes next, and for whom. */
  nobody: at({ calm: true }),
  finished: at({ finished: true }),
  many: at({ plan: largePlan() }),
  long: at({ long: LONG }),
  client: party(),
  clientNone: party([]),
  loading: inFrame({ here }, <Before failed={false} />),
  failed: inFrame({ here }, <Before failed />),
};

export default stories;
