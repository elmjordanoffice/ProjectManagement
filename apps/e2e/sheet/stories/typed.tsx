/** Fields that somebody types in, leaves and opens again (`apps/app/src/drafts`). */
import { useState } from 'react';
import { sprintPageWords, tasksWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { Go, useLook, Workbench } from '@/kit';
import { StandupPanel } from '@/sprints/StandupView';
import TasksScreen from '@/tasks/TasksScreen';
import project from '../answers/schedule.json';
import captured from '../answers/sprint.json';
import task from '../answers/task.json';
import { bare, Pressed } from '../pressed';
import { Refused, served, type Answers } from '../served';
import type { Stories } from '../story';

type Out = AppRouterOutputs;
type Mine = NonNullable<Out['standup']['mine']>;

const sprint = captured as unknown as { 'projects.list': Out['projects']['list']; asLina: { 'me.get': Out['me']['get']; 'standup.mine': Mine }; 'sprints.board': Out['sprints']['board'] } & Answers;
const [held] = sprint['sprints.board'].columns.flatMap((c) => c.items);
const lina: Answers = {
  ...sprint,
  'me.get': sprint.asLina['me.get'],
  'projects.list': sprint['projects.list'].filter((p) => p.code === 'WGR').map((p) => ({ ...p, myRole: 'team' })),
  'standup.mine': { ...sprint.asLina['standup.mine'], items: [{ id: held!.id, name: held!.name, done: false, confidence: 'likely' }] },
};

const plan = project as unknown as { 'plan.get': Out['plan']['get'] } & Answers;
const manager: Answers = { ...plan, 'commitments.list': (task as unknown as Answers)['commitments.list'], 'commitments.drafts': [], 'notHeard.askedForDate': [] };
const [en, ar] = [tasksWords('en', plan['plan.get'].today), tasksWords('ar', plan['plan.get'].today)];
const ADD = [bare(en.named(en.list.addTo, 'Design')), bare(ar.named(ar.list.addTo, 'Design'))] as const;

/** The panel over Today, closed and opened by one button. */
function StandupAgain() {
  const { locale } = useLook();
  const w = sprintPageWords(locale, plan['plan.get'].today).standup;
  const [open, setOpen] = useState(false);
  return (
    <Workbench name={w.yours}>
      <Go onPress={() => setOpen(true)}>{w.today}</Go>
      {open ? <StandupPanel onClose={() => setOpen(false)} /> : null}
    </Workbench>
  );
}

const stories: Stories = {
  standup: served({ at: '/today', params: {}, answers: lina }, StandupAgain),
  taskName: served({ at: '/run/tasks', params: { view: 'list' }, answers: { ...manager, 'plan.addTask': new Refused('INTERNAL_SERVER_ERROR') } }, () => (
    <Pressed each={[ADD]}>
      <TasksScreen />
    </Pressed>
  )),
  newTask: served({ at: '/run/tasks', params: { view: 'list' }, answers: { ...manager, 'plan.addTask': new Refused('INTERNAL_SERVER_ERROR') } }, TasksScreen),
};

export default stories;
