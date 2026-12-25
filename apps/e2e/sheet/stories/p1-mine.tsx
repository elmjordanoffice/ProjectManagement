import { useEffect } from 'react';
import type { Matter } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { queryClient } from '@/lib/query';
import Today from '../../../app/app/(app)/today/index';
import conversation from '../answers/p1-conversation.json';
import captured from '../answers/p1-mine.json';
import { Refused, served, type Answers } from '../served';
import { sprintDays } from '../answers/sprintDays';
import { toCheck } from '../answers/toCheck';

type Matters = AppRouterOutputs['matters']['list'];
type Commitments = AppRouterOutputs['commitments']['list'];
type Commitment = Commitments['commitments'][number];

/** What the demo project's server said to a developer on its team on 10 March 2027. */
const said = captured as unknown as Answers & { 'matters.list': Matters; 'commitments.list': Commitments; 'projects.get': object };
const { 'matters.list': matters, 'commitments.list': work } = said;
const page = (over: Answers = {}) => served({ at: '/today', answers: { ...said, ...over } }, Today);

const DOC = 'Write the solution design document';
const mine = (c: Commitment) => c.owners.some((o) => o.personId === work.myPersonId);
const named = (name: string) => work.commitments.find((c) => c.name === name)!;

/** The project as it is read again after each answer. */
function living(list = matters, start = work): Answers {
  let open = list.matters;
  let commitments = start.commitments;
  const say = ({ taskId, ...word }: { taskId: string; confidence?: Commitment['confidence']; expectedOn?: string; percent?: number | null; note?: string | null }) => {
    open = open.filter((m) => m.key !== `own:${taskId}`);
    commitments = commitments.map((c): Commitment => {
      if (c.taskId !== taskId) return c;
      const percentComplete = word.percent ?? c.percentComplete;
      const done = percentComplete === 100;
      return { ...c, percentComplete, ...(done ? { kept: true, overdue: false, doneOn: start.today } : {}), owners: c.owners.map((o) => (o.personId === start.myPersonId ? { ...o, confidence: word.confidence ?? 'will_miss', checkedOn: start.today, expectedOn: word.expectedOn ?? null, note: word.note ?? null } : o)) };
    });
    return { checkinId: 'c', taskVersion: 2 };
  };
  return {
    'matters.list': () => ({ ...list, matters: open }),
    'commitments.list': () => ({ ...start, commitments }),
    'commitments.checkIn': say,
    'commitments.expectLanding': say,
    'matters.putOff': ({ parts, until }: { parts: string[]; until: string | null }) => {
      open = until ? open.filter((m) => !m.parts.every((p) => parts.includes(p))) : list.matters;
      return { ok: true };
    },
  };
}

/** The same work on another day, or with other things true of it. */
const as = (change: (c: Commitment) => Partial<Commitment>, today = work.today): Commitments => ({ ...work, today, commitments: work.commitments.map((c) => ({ ...c, ...change(c) })) });
const listed = (open: Matter[], today = matters.today): Matters => ({ ...matters, today, matters: open });
const day = (open: Matter[], commitments: Commitments) => page(living(listed(open, commitments.today), commitments));

const asked = (name: string, on = matters.today): Matter => ({ kind: 'asked', key: `own:${named(name).taskId}`, state: 'open', on, parts: [`asked:${name}`], taskId: named(name).taskId, taskName: name, askedBy: 'Layla Haddad', askedOn: on });
const [own] = matters.matters as [Extract<Matter, { kind: 'own' }>];
const lateToo = (name: string, due: string, percentComplete: number) => (c: Commitment) => (c.name === name ? { due, percentComplete, overdue: true, heldUp: false, waitsToStart: false } : {});
const ownOf = (name: string, due: string): Matter => ({ ...own, key: `own:${named(name).taskId}`, parts: [`own:${named(name).taskId}:late`], on: due, commitment: { ...own.commitment, taskId: named(name).taskId, name, due, lateBy: 5 } });
const HANDBOOK = 'Write the operations handbook';
const unstarted = as(() => ({ kept: false, overdue: false, heldUp: false, doneOn: null }), '2027-01-20');
const cleared = as((c) => (c.due < '2027-04-18' ? { kept: true, overdue: false, heldUp: false, doneOn: c.due } : { overdue: false, heldUp: false, waitsToStart: c.name !== 'Integrate with the hospital information system', lateBy: 0 }), '2027-04-01');
const LONG = 'Write the solution design document for the portal, its messaging, its bookings and its link to the hospital information system, with both annexes';

/** A milestone delivered and waiting to be accepted: the one their work waits for, and one of their own beside it. */
const handed = (names: readonly string[]) => as((c) => (names.includes(c.name) ? { delivered: { on: '2027-03-10', daysAfter: c.due < '2027-03-10' ? 3 : 0, to: 'client' as const }, overdue: false, heldUp: false, waitsToStart: false, lateBy: 0 } : {}));

/** Work that runs with no sprints, four weeks after the last time the team looked back on it. */
const flowing: Answers = {
  'projects.get': { ...said['projects.get'], approachChoice: { choice: 'flow', chosen: true }, agile: { phaseInSprints: false, teamLead: true, productOwner: false, sharedWithParty: false } },
  'flow.retrospectives': { today: '2027-03-10', retrospectives: [{ id: 'r1', number: 1, heldOn: '2027-02-10' }], due: true, since: '2027-02-10', canStart: true },
  'flow.startRetrospective': { number: 2 },
};

const channel = conversation.yousef['conversation.page'];
/** The announcement stands until the reader has it. */
const talk: Answers = (() => {
  let announcements = channel.onTop;
  return {
    'conversation.marks': () => ({ channelId: channel.channel.id, mentions: { count: 1, first: channel.messages[2]!.id }, announcements, fresh: true, waiting: 1 }),
    'conversation.gotIt': () => {
      announcements = [];
      return {};
    },
  };
})();

/** Two pieces of theirs are late. When there is news (`news` on the window), more has come to wait for the second, and it goes first. */
function turning() {
  const list = as(lateToo(HANDBOOK, '2027-03-05', 30));
  const { taskId } = named(HANDBOOK);
  let waiting = 0;
  const answers = { ...said, 'matters.list': listed([own, ownOf(HANDBOOK, '2027-03-05')]), 'commitments.list': () => ({ ...list, commitments: list.commitments.map((c) => (c.taskId === taskId ? { ...c, downstream: waiting } : c)) }) };
  return served({ at: '/today', answers }, () => {
    useEffect(() => {
      const turn = () => {
        waiting = 99;
        void queryClient.invalidateQueries();
      };
      window.addEventListener('news', turn);
      return () => window.removeEventListener('news', turn);
    }, []);
    return <Today />;
  });
}

export default {
  late: page(living()),
  /** Something was announced to the team, a message names them, and one of their own may be a commitment. */
  said: page({ ...living(), ...talk }),
  /** A colleague asked them to check what they keep in Knowledge, with the conversation's own and alone. */
  check: page({ ...living(), ...talk, ...toCheck(1) }),
  checkAlone: page({ ...living(), ...toCheck(2) }),
  delivered: day([own], handed(['Solution design accepted'])),
  own: day([], as((c) => (c.name === DOC || c.due < '2027-03-01' || (mine(c) && !c.milestone && c.name !== HANDBOOK) ? { kept: true, overdue: false, doneOn: '2027-02-14' } : mine(c) && c.milestone ? { delivered: { on: '2027-03-10', daysAfter: 0, to: 'client' as const }, overdue: false, heldUp: false, waitsToStart: false, lateBy: 0 } : { overdue: false, heldUp: false }))),
  asked: page(living({ ...matters, matters: [{ ...own, askedBy: 'Layla Haddad', askedOn: matters.today }] })),
  /** Late, and asked about something else that isn't. */
  two: day([own, ownOf(HANDBOOK, '2027-03-05'), asked('Integration complete', '2027-03-08')], as(lateToo(HANDBOOK, '2027-03-05', 30))),
  turning: turning(),
  /** Nothing late, and asked about a piece whose day is near. */
  word: day([asked(HANDBOOK)], as((c) => (c.name === HANDBOOK ? { due: '2027-03-18', percentComplete: 40, start: '2027-03-01' } : c.name === DOC ? { kept: true, overdue: false, doneOn: '2027-02-14' } : {}))),
  standup: day([{ kind: 'sprint', key: 'standup', state: 'open', on: '2027-04-01', parts: ['standup'], card: { kind: 'standup' }, sprint: 3 } as Matter], cleared),
  /** The team's days stand under their own, and by themselves where nothing is theirs. */
  sprints: page(living({ ...matters, comingUp: sprintDays })),
  sprintsAlone: page(living({ ...listed([]), comingUp: sprintDays.slice(0, 2) }, as((c) => ({ owners: c.owners.filter((o) => o.personId !== work.myPersonId) })))),
  next: day([], as((c) => (c.name === HANDBOOK ? { due: '2027-03-14', percentComplete: 70 } : c.due < work.today ? { kept: true, overdue: false, doneOn: c.due } : { heldUp: false }))),
  first: day([], unstarted),
  clear: day([], cleared),
  done: day([], as(() => ({ kept: true, overdue: false, heldUp: false, doneOn: '2027-09-19' }), '2027-10-01')),
  none: day([], as((c) => ({ owners: c.owners.filter((o) => o.personId !== work.myPersonId) }))),
  long: day([{ ...own, askedBy: 'Abdulrahman bin Abdulaziz Al-Muhammadi', askedOn: '2027-03-04' }], as((c) => (c.name === DOC ? { name: LONG } : mine(c) ? { name: `${c.name} and everything that has to be ready before anybody can begin it` } : {}))),
  retrospective: page({ ...living(), ...flowing }),
  loading: page({ 'matters.list': undefined }),
  failed: page({ 'commitments.list': new Refused('offline', 503) }),
  /** The answer isn't kept. */
  refused: page({ ...living(), 'commitments.expectLanding': new Refused('INTERNAL_SERVER_ERROR') }),
};
