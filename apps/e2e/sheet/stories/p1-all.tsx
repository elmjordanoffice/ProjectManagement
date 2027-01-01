import type { Matter, NotHeardLine, TodayDigest, TodayLessonOffer } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import AllRoute from '../../../app/app/(app)/today/all';
import Sponsor from '../../../app/app/(app)/sponsor';
import all from '../answers/p1-all.json';
import mine from '../answers/p1-mine.json';
import sponsors from '../answers/p1-sponsor.json';
import today from '../answers/p1-today.json';
import { Pressed, type Name } from '../pressed';
import { Refused, served, type Answers } from '../served';
import { sprintsNear } from '../answers/sprintDays';
import { toCheck } from '../answers/toCheck';
import { afterAsking } from './p1Asks';

type List = AppRouterOutputs['matters']['list'];
type Finishes = AppRouterOutputs['status']['finishes'];
interface Said {
  'projects.list': AppRouterOutputs['projects']['list'];
  'matters.list': Record<string, List>;
  'today.project': Record<string, TodayDigest>;
  'status.finishes': Finishes;
}

/** What the demo organisation's server said on 10 March 2027, project by project, to a manager, someone on the team and a sponsor. */
const { layla, yousef, omar } = all as unknown as Record<'layla' | 'yousef' | 'omar', Said>;
const [QAMAR, WADI] = layla['projects.list'].map((p) => p.id) as [string, string];
const LAB = omar['projects.list'].at(-1)!.id;
const unread = new Refused('INTERNAL_SERVER_ERROR', 500);

/** Each project answers for itself. One with no answer can't be reached. */
const by = <T,>(answers: Record<string, T>) => ({ projectId }: { projectId: string }): T => {
  if (!(projectId in answers)) throw new TypeError('Failed to fetch');
  return answers[projectId]!;
};

/** The manager's own project as its Today has it, with the questions the contract leaves open and the status the design tells. */
const there = today as unknown as Answers & { 'matters.list': List; 'status.finishes': Finishes };
const qamar: List = { ...there['matters.list'], people: 1 };
const lists = { ...layla['matters.list'], [QAMAR]: qamar };

const lesson = (projectId: string, title: string, score: number): TodayLessonOffer => ({ lessonId: `${projectId} ${score}`, projectName: 'Qamar lab results app', projectCode: 'QLR', title, whatHappened: null, nextTime: null, tags: [], recordedOn: '2026-09-20', score, why: [], answer: null, riskId: null, touches: [], saved: title.startsWith('Training') });
const LESSONS = [lesson(QAMAR, 'Training clinic staff in groups of eight worked.', 9), lesson(QAMAR, 'Ask for the anonymised test data before the design is signed: it took the client five weeks.', 7), lesson(QAMAR, 'The hospital’s firewall rules needed their own request and three approvals.', 5)];
const silence = (over: Partial<NotHeardLine>): NotHeardLine => ({ key: 'k', kind: 'commitment', recordId: 'r', taskId: null, name: '', neededOn: '2027-03-21', lastWordOn: null, parentKey: null, party: null, due: null, sentOn: null, clause: null, silenceAccepts: false, documentKind: null, sequence: null, heard: null, asked: null, messageId: null, ask: null, ...over });
const CLIENT = { id: 'p', name: 'Qamar Health Cluster' };
const SILENT = [
  silence({ key: 'party', kind: 'party', name: CLIENT.name, neededOn: '2027-02-28', lastWordOn: '2027-02-17', party: CLIENT }),
  silence({ key: 'review', kind: 'review', name: 'Client review of the design', neededOn: '2027-02-28', lastWordOn: '2027-02-17', parentKey: 'party', party: CLIENT }),
  silence({ key: 'messaging', name: 'Build secure messaging', neededOn: '2027-03-21' }),
];
const digest = (said: Said, projectId: string, over: Partial<TodayDigest> = {}): TodayDigest => ({ ...said['today.project'][projectId]!, ...over });
const own = (over: Partial<TodayDigest['own'][number]>): TodayDigest['own'][number] => ({ taskId: 't', name: '', milestone: false, due: null, otherDue: null, overdue: false, lateBy: 0, reasons: [], heldUp: false, heldUpBy: [], forProjectTeam: false, waiting: 0, teamWaits: false, downstream: 0, row: 0, checkedToday: false, ...over });
const digests: Record<string, TodayDigest> = {
  [QAMAR]: digest(layla, QAMAR, {
    own: [own({ taskId: 'accepted', name: 'Getting the solution design accepted', due: '2027-03-07', overdue: true, lateBy: 3, waiting: 3 })],
    notHeard: { lines: SILENT, more: 0 },
    offers: { lesson: LESSONS[0]!, moreLessons: 2, rehearse: false, moveUnfinished: null },
    reviews: [{ id: 'kickoff', milestone: 'Project kick-off', milestoneOn: '2027-01-17' }],
  }),
  [WADI]: digest(layla, WADI, { since: true }),
};
const NEWS = { overdueOn: null, waits: false };
const news = {
  firstVisit: false,
  lastLookDay: '2027-03-05',
  earlier: 0,
  olderCut: false,
  newest: '2027-03-09T10:00:00.000Z',
  lines: [
    { ...NEWS, id: 's1', kind: 'status', status: 'on_track', since: '2027-03-08', at: '2027-03-08T00:00:00.000Z', day: '2027-03-08', who: null, opens: { status: true } },
    { ...NEWS, id: 's2', kind: 'milestone_done', task: 'Pharmacy list agreed', at: '2027-03-06T00:00:00.000Z', day: '2027-03-06', who: 'Hana Aziz', opens: { task: 't2' } },
  ],
} as unknown as AppRouterOutputs['since']['list'];

/** What the page asks as the day goes: what was asked, answered or put off is gone the next time it is read. */
function living(start: Record<string, List>): Answers {
  const open = new Map(Object.entries(start).map(([id, list]) => [id, list.matters]));
  let asked: readonly string[] = [];
  const keep = (projectId: string, still: (m: Matter) => boolean) => open.set(projectId, open.get(projectId)!.filter(still));
  return {
    'matters.list': ({ projectId }: { projectId: string }) => ({ ...start[projectId]!, matters: open.get(projectId)! }),
    'notHeard.askForDate': ({ projectId, taskIds }: { projectId: string; taskIds: string[] }) => {
      asked = [...asked, ...taskIds];
      open.set(projectId, afterAsking(open.get(projectId)!, asked, start[projectId]!.today));
      return { asked: taskIds, answerIds: taskIds, notReached: [], yours: [] };
    },
    'notHeard.takeBack': ({ projectId, answerIds }: { projectId: string; answerIds: string[] }) => {
      asked = asked.filter((id) => !answerIds.includes(id));
      open.set(projectId, afterAsking(start[projectId]!.matters, asked, start[projectId]!.today));
      return { takenBack: answerIds };
    },
    'matters.putOff': ({ projectId, parts, until }: { projectId: string; parts: string[]; until: string | null }) => {
      if (until) keep(projectId, (m) => !m.parts.every((p) => parts.includes(p)));
      else open.set(projectId, start[projectId]!.matters);
      return { ok: true };
    },
    'decisions.recordOutcome': () => {
      for (const id of open.keys()) keep(id, (m) => m.kind !== 'look_back');
      return { ok: true };
    },
    'sponsor.answer': ({ id }: { id: string }) => {
      for (const projectId of open.keys()) keep(projectId, (m) => !(m.kind === 'decide' && m.ask.id === id));
      return { ok: true };
    },
    'lessons.offers': ({ projectId }: { projectId: string }) => ({ canManage: true, offers: projectId === QAMAR ? LESSONS : [] }),
    'lessons.answer': { ok: true },
    'lessons.takeBack': { ok: true },
    'lessons.makeRisk': { riskId: 'risk' },
  };
}

const manager = (over: Answers = {}, start = lists, Page: () => React.ReactNode = AllRoute) =>
  served({ at: '/today/all', answers: { ...there, ...living(start), 'projects.list': layla['projects.list'], 'status.finishes': there['status.finishes'], 'today.project': by(digests), 'today.archivedDue': [], 'today.prepare': { recorded: [] }, 'since.list': news, ...over } }, Page);
const emptied = (said: Record<string, List>) => Object.fromEntries(Object.entries(said).map(([id, list]) => [id, { ...list, matters: [] }]));
const quiet = { [QAMAR]: digest(layla, QAMAR), [WADI]: digest(layla, WADI) };

const asked: Record<string, List> = { ...lists, [QAMAR]: { ...qamar, matters: qamar.matters.map((m) => (m.kind === 'chain' ? { ...m, tasks: [...m.tasks, { ...m.tasks[0]!, taskId: 'x1', name: 'Agree the wording of the consent form with the client’s legal office', daysLate: 72, owners: [{ name: 'Sami Odeh', side: 'internal' as const }], reached: [] }, { ...m.tasks[0]!, taskId: 'x2', name: 'Name the hospital’s test users', daysLate: 6, owners: [], reached: [] }] } : m)) } };

/** Late work on both projects: the first is in the dark tile and the other has a row. */
const both: Record<string, List> = { ...lists, [WADI]: { ...lists[WADI]!, matters: [...qamar.matters.filter((m) => m.kind === 'chain'), ...lists[WADI]!.matters] } };

const again = (projectId: string, name: string): Said['projects.list'][number] => ({ ...layla['projects.list'][1]!, id: projectId, name });
const MORE = ['Buraydah clinics rollout', 'Pharmacy stock control', 'Patient transport booking', 'Laboratory courier tracking'].map((name, i) => again(`more${i}`, name));

/** The team's and the sponsor's own first pages answer for whatever a row opens. */
const person = (said: Said, base: unknown, Page: () => React.ReactNode, at: string, over: Answers = {}) =>
  served(
    {
      at,
      answers: {
        ...(base as Answers),
        ...living(said['matters.list']),
        'projects.list': said['projects.list'],
        'status.finishes': said['status.finishes'],
        'today.project': by(said['today.project']),
        'today.archivedDue': [],
        'today.prepare': { recorded: [] },
        ...over,
      },
    },
    Page,
  );

/** The refill app was handed over and waits for the pharmacies to accept it. */
const handedOver = there['status.finishes'].map((one) => (one.projectId === WADI ? { ...one, finish: { ...one.finish!, delivered: { on: '2027-03-08', daysAfter: 0 } }, live: { ...one.live!, deliveredOn: '2027-03-08', deliveredTo: 'client' } } : one));

/** The refill app has a plan and no status yet. */
const unsaid = there['status.finishes'].map((one) => (one.projectId === WADI ? { ...one, status: null, since: null } : one));

/** Nothing has been finished yet, so nothing is forecast. */
const tooSoon = there['status.finishes'].map((one) => ({ ...one, status: 'on_track' as const, finish: { ...one.finish!, restToPlan: null, atPace: null } }));

/** She has late work, and the app can't reach her. */
const LETTER: readonly Name[] = [['Write to Dana', 'رسالة إلى Dana']];

/** The first one is something that worked, so what may happen here is asked of one of the others. */
const LESSON_RISK: readonly Name[] = [['3 lessons from earlier projects', '3 دروس من مشاريع سابقة'], ['Make it a risk', 'تحويله إلى خطر']];

export default {
  day: manager(),
  /** The reader's own words for some of it, longer and more of it. */
  longer: manager({}, asked),
  lateOnBoth: manager({}, both),
  /** A lesson of another project, asked what may happen in this one. */
  lessonRisk: manager({}, lists, () => (
    <Pressed each={LESSON_RISK}>
      <AllRoute />
    </Pressed>
  )),
  /** The letter to whoever has late work and can't be reached here, read over the list. */
  letter: manager({}, lists, () => (
    <Pressed each={LETTER}>
      <AllRoute />
    </Pressed>
  )),
  failed: manager({ 'matters.list': by({ [QAMAR]: qamar }), 'today.project': by({ [QAMAR]: digests[QAMAR]! }) }),
  lost: manager({ 'matters.list': unread }),
  clear: manager({ 'today.project': by({ ...digests, [QAMAR]: { ...digests[QAMAR]!, own: [] } }) }, emptied(lists)),
  first: manager({ 'projects.list': layla['projects.list'].map((p) => ({ ...p, startsOn: '2027-03-07' })), 'status.finishes': tooSoon, 'today.project': by(quiet) }, emptied(lists)),
  loading: manager({ 'matters.list': undefined }),
  many: manager(
    { 'projects.list': [...layla['projects.list'], ...MORE], 'today.project': by({ ...digests, ...Object.fromEntries(MORE.map((p) => [p.id, { ...digest(layla, WADI), project: { ...digest(layla, WADI).project, id: p.id, name: p.name } }])) }), 'status.finishes': [...there['status.finishes'], ...MORE.map((p, i) => ({ ...there['status.finishes'][i % 2]!, projectId: p.id }))] },
    { ...lists, ...Object.fromEntries(MORE.map((p) => [p.id, { ...layla['matters.list'][WADI]!, project: { ...layla['matters.list'][WADI]!.project, id: p.id, name: p.name } }])) },
  ),
  delivered: manager({ 'status.finishes': handedOver }),
  unsaid: manager({ 'status.finishes': unsaid }),
  /** Colleagues asked the reader to check what they keep in Knowledge, which is of no project. */
  check: manager(toCheck(2)),
  sprintsNear: manager({}, { ...lists, [WADI]: { ...lists[WADI]!, matters: sprintsNear } }),
  archived: manager({ 'today.archivedDue': [{ project: { ...digest(layla, WADI).project, id: LAB, name: 'Qamar lab results app' }, today: '2027-03-10', archivedOn: '2026-10-14', due: [{ benefitId: 'b1', label: 'B1', title: 'Fewer calls to the results desk', every: 'quarter', period: '2026-10-01', since: '2027-01-01', periods: 1 }] }] }),
  team: person(yousef, mine, AllRoute, '/today/all'),
  sponsor: person(omar, sponsors, Sponsor, '/sponsor'),
};
