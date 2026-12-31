import { createElement } from 'react';
import type { CheckinInput, Confidence } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { CommitmentsPage } from '@/commitments/page/CommitmentsPage';
import type { PlanSnapshot, PlanTask } from '@/plan/data';
import { RunHome } from '@/run/RunHome';
import { listOf } from '../answers/p3Decisions';
import { reads } from '../answers/p3Team';
import { Pressed, type Name } from '../pressed';
import { served, type Answers } from '../served';
import { CHECKINS, commitmentsFrom, LINKS, planOf, TODAY, type PlanAs, type Who } from './p3Records';

export type Reader = 'layla' | 'hana' | 'yousef' | 'omar' | 'salma';

/** Another plan than the demo's. */
export interface Plan {
  tasks: PlanTask[];
  links: typeof LINKS;
}

export interface Of extends Omit<PlanAs, 'reader'> {
  reader?: Reader;
  params?: Record<string, string>;
  press?: readonly Name[];
  plan?: Plan;
  /** The late pieces that were asked about already, today and by the reader. */
  asked?: readonly string[];
  /** The days that owners gave: whose, of which piece, and whether it was given to the reader too. */
  given?: readonly { row: string; by: Who; on: string; told?: boolean }[];
  /** Who has no account of ours besides those of the demo who have none. */
  outside?: readonly Who[];
  /** What the server says in the place of its own answers. */
  over?: Answers;
}

const TO = '2027-03-10T10:00:00Z';
const lands = (taskId: string, personId: string, expectedOn: string, confidence: Confidence = 'will_miss'): CheckinInput => ({ id: `lands-${taskId}`, taskId, personId, confidence, percent: null, note: null, noteSource: null, checkedOn: TODAY, createdAt: TO, recordedBy: null, expectedOn });
/** What no word has come on, for the managers: their page has a view of it. */
const SILENT: AppRouterOutputs['notHeard']['list'] = {
  today: TODAY,
  clientId: 'qamar',
  lines: ['Build secure messaging', 'Build appointment booking'].map((name, i) => ({ key: `commitment:${i}`, kind: 'commitment', recordId: `${i}`, taskId: `${i}`, name, neededOn: '2027-03-21', lastWordOn: null, parentKey: null, party: null, due: '2027-03-21', sentOn: null, clause: null, silenceAccepts: false, documentKind: null, sequence: null, heard: null, asked: null, messageId: null, ask: 'owner' })),
  next: [],
};
type Asked = AppRouterOutputs['notHeard']['askedForDate'];

/** The server as far as the page asks it: what is said or asked on the page is in the next answer. */
function keeps({ reader = 'layla', plan, asked = [], given = [], checkins = CHECKINS, outside = [], over, ...as }: Of): Answers {
  const base = reads(reader);
  const { tasks, links } = plan ?? { tasks: planOf(as), links: LINKS };
  let said: readonly CheckinInput[] = [...checkins, ...given.map((g) => lands(g.row, g.by, g.on))];
  let asks: Asked = asked.map((taskId) => ({ taskId, askedOn: TODAY, answerId: `ask-${taskId}` }));
  return {
    ...base,
    'notHeard.list': SILENT,
    'plan.get': { ...(base['plan.get'] as PlanSnapshot), myPersonId: reader, tasks, links: links.map((l) => ({ id: `${l.from}-${l.to}`, predecessorId: l.from, successorId: l.to, type: l.ends, lag: 0, lagUnit: 'day', version: 1 })) },
    'commitments.list': () => {
      const list = commitmentsFrom(tasks, links, reader, said, given.flatMap((g) => (g.told ? [g.row] : [])));
      return { ...list, people: list.people.map((p) => (outside.some((id) => id === p.id) ? { ...p, hasAccount: false } : p)) };
    },
    'commitments.expectLanding': ({ taskId, personId, expectedOn }: { taskId: string; personId: string; expectedOn: string }) => {
      said = [...said, { ...lands(taskId, personId, expectedOn), id: `said-${said.length}`, createdAt: `2027-03-10T11:00:${String(said.length).padStart(2, '0')}Z` }];
      return { checkinId: `said-${said.length}`, taskVersion: 2 };
    },
    'notHeard.askedForDate': () => asks,
    'notHeard.askForDate': ({ taskIds }: { taskIds: string[] }) => {
      asks = [...asks, ...taskIds.map((taskId) => ({ taskId, askedOn: TODAY, answerId: `ask-${taskId}` }))];
      return { asked: taskIds, unreached: [], answerIds: taskIds.map((id) => `ask-${id}`) };
    },
    'notHeard.takeBack': ({ answerIds }: { answerIds: string[] }) => {
      asks = asks.filter((a) => !answerIds.includes(a.answerId ?? ''));
      return { takenBack: answerIds };
    },
    ...over,
  };
}

const NONE: readonly Name[] = [];

/** Pages of the app, over records that the demo project's rules make. */
export const commitments = ({ params, press = NONE, ...of }: Of = {}) =>
  served({ at: '/run/commitments', params, answers: keeps(of) }, function Page() {
    return createElement(Pressed, { each: press, children: createElement(CommitmentsPage) });
  });

const HEARD: AppRouterOutputs['notHeard']['list'] = { today: TODAY, clientId: null, lines: [], next: [] };
const QUIET: AppRouterOutputs['conversation']['marks'] = { channelId: 'team', mentions: { count: 0, first: null }, announcements: [], fresh: false, waiting: 0 };

export const runHome = ({ press = NONE, over, ...of }: Omit<Of, 'params'> = {}) =>
  served({ at: '/run', answers: keeps({ ...of, over: { 'notHeard.list': HEARD, 'decisions.list': listOf('demo'), 'conversation.marks': QUIET, ...over } }) }, function Page() {
    return createElement(Pressed, { each: press, children: createElement(RunHome) });
  });
