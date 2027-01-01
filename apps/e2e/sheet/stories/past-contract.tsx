/** Milestones that the plan itself puts after the contract's date for them (docs/commitments.md section 6.1), in hand and behind it. */
import { pastTheContract, type Matter } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import Today from '../../../app/app/(app)/today/index';
import manager from '../answers/p1-today.json';
import { served, type Answers } from '../served';
import type { Stories } from '../story';

type Out = AppRouterOutputs;

const day = manager as unknown as Answers & { 'plan.get': Out['plan']['get']; 'matters.list': Out['matters']['list'] };
const plan = day['plan.get'];

/** The same day where the plan reaches the first of its dated milestones so many days after the contract's date. */
function page(later: readonly string[], kinds: readonly Matter['kind'][] = []) {
  const dated = plan.tasks.filter((task) => task.milestone && task.status !== 'done' && task.deadlines[0] && task.deadlines[0].date >= plan.today);
  const moved = new Map(later.map((finish, i) => [dated[i]!.id, { start: finish, finish, unlinked: false }]));
  const tasks = plan.tasks.map((task) => ({ ...task, ...moved.get(task.id) }));
  const milestones = pastTheContract(tasks.filter(({ id }) => moved.has(id)), plan.today);
  const matter: Matter = { kind: 'past_contract', key: 'past_contract', state: 'open', on: null, parts: milestones.map(({ taskId }) => `past_contract:${taskId}`), milestones };
  const list = day['matters.list'];
  return served(
    {
      at: '/today',
      answers: {
        ...day,
        'plan.get': { ...plan, tasks },
        'matters.list': { ...list, matters: [...list.matters.filter(({ kind }) => kinds.includes(kind)), matter] },
        'ask.offered': { offered: false },
        'budget.forecast': { money: { currency: 'SAR', digits: 2 }, forecast: { case: 'no_lines' } },
      },
    },
    Today,
  );
}

const stories: Stories = {
  one: page(['2027-08-03']),
  three: page(['2027-08-03', '2027-09-14', '2027-12-08']),
  /** Behind what is in hand. */
  behind: page(['2027-08-03'], ['chain', 'questions']),
};

export default stories;
