/** Work that is to be done by now and that nobody has (docs/commitments.md section 6.1): on the project's Today, where its button leads, and among several projects. */
import { withNobody, type Matter } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import AllRoute from '../../../app/app/(app)/today/all';
import Today from '../../../app/app/(app)/today/index';
import all from '../answers/p1-all.json';
import manager from '../answers/p1-today.json';
import { Pressed, type Name } from '../pressed';
import { served, type Answers } from '../served';
import type { Stories } from '../story';

type Out = AppRouterOutputs;

const day = manager as unknown as Answers & { 'plan.get': Out['plan']['get']; 'matters.list': Out['matters']['list'] };
const layla = all.layla as unknown as { 'projects.list': Out['projects']['list']; 'matters.list': Record<string, Out['matters']['list']>; 'today.project': Record<string, unknown> };
const { today } = day['plan.get'];

const BUILDS = ['Build appointment booking', 'Build secure messaging', 'Integrate with the hospital information system'];
/** One that is late, one under way, one that waits, and one that starts today. */
const FOUR = ['Set up development and test environments', ...BUILDS];

/** The same day where nobody has these, each free to begin but the last, and the first of them begun. */
function withNone(names: readonly string[]) {
  const plan = day['plan.get'];
  const how = [{ waiting: false }, { waiting: false, status: 'in_progress' as const, percentComplete: 20 }, { waiting: true }, { waiting: false, start: today }];
  const tasks = plan.tasks.map((task) => (names.includes(task.name) ? { ...task, assignees: [], ...how[names.indexOf(task.name)] } : task));
  const work = withNobody(tasks.filter((task) => names.includes(task.name)), plan.people, today);
  const late = work[0]!.daysLate > 0;
  const matter: Matter = { kind: 'unassigned', key: 'unassigned', state: late ? 'late' : 'open', on: late ? '2027-02-18' : today, parts: work.map(({ taskId }) => `unassigned:${taskId}`), work };
  return { plan: { ...plan, tasks }, matter };
}

function page(names: readonly string[], kinds: readonly Matter['kind'][] = [], press: readonly Name[] = []) {
  const { plan, matter } = withNone(names);
  const list = day['matters.list'];
  const had = (first: boolean) => list.matters.filter(({ kind }) => kinds.includes(kind) && (kind === 'chain') === first);
  return served(
    {
      at: '/today',
      answers: {
        ...day,
        'plan.get': plan,
        'matters.list': { ...list, matters: [...had(true), matter, ...had(false)], comingUp: list.comingUp.filter((row) => !('name' in row && names.includes(row.name))) },
        'ask.offered': { offered: false },
        'budget.forecast': { money: { currency: 'SAR', digits: 2 }, forecast: { case: 'no_lines' } },
      },
    },
    () => (
      <Pressed each={press}>
        <Today />
      </Pressed>
    ),
  );
}

const [qamar, wadi] = layla['projects.list'].map(({ id }) => id) as [string, string];
const of = (answers: Record<string, unknown>) => ({ projectId }: { projectId: string }) => answers[projectId];
/** One on each project, one that is late and one that begins today. */
const both = served(
  {
    at: '/today/all',
    answers: {
      ...day,
      'projects.list': layla['projects.list'],
      'matters.list': of({ [qamar]: { ...day['matters.list'], matters: [withNone(FOUR).matter] }, [wadi]: { ...layla['matters.list'][wadi]!, matters: [{ ...withNone([BUILDS[0]!]).matter, work: [{ taskId: 'w', name: 'Agree the pharmacy list', start: today, begun: false, waits: false, daysLate: 0 }] }] } }),
      'today.project': of(layla['today.project']),
      'today.archivedDue': [],
      'today.prepare': { recorded: [] },
      'lessons.offers': { canManage: true, offers: [] },
    },
  },
  AllRoute,
);

const stories: Stories = {
  today: page(FOUR),
  one: page([BUILDS[0]!], ['replan']),
  /** Behind what is in hand. */
  behind: page(BUILDS, ['chain', 'questions']),
  /** Where the button leads. */
  who: page(FOUR, [], [['Give the first one to someone', 'إسناد الأولى إلى شخص']]),
  all: both,
};

export default stories;
