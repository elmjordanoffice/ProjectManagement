/** Fields that somebody types in, leaves and opens again (`apps/app/src/drafts`). */
import { useState } from 'react';
import { TRPCClientError } from '@trpc/client';
import type { Matter } from '@almodeer/domain';
import { sprintPageWords, tasksWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { Go, useLook, Workbench } from '@/kit';
import { composeScope } from '@/registers/scope/compose';
import type { ScopeActs } from '@/registers/scope/contract';
import { ScopeView } from '@/registers/scope/ScopeView';
import { check, reads } from '@/registers/scope/test/qamar';
import BacklogScreen from '@/sprints/BacklogScreen';
import { StandupPanel } from '@/sprints/StandupView';
import TasksScreen from '@/tasks/TasksScreen';
import Conversation from '../../../app/app/(app)/run/conversation';
import ProjectRoute from '../../../app/app/(app)/settings/project';
import Today from '../../../app/app/(app)/today/index';
import talk from '../answers/p1-conversation.json';
import yousef from '../answers/p1-mine.json';
import parties from '../answers/p1-party.json';
import layla from '../answers/p1-today.json';
import settings from '../answers/p5-settings.json';
import project from '../answers/schedule.json';
import captured from '../answers/sprint.json';
import task from '../answers/task.json';
import { bare, Pressed } from '../pressed';
import { Refused, served, type Answers } from '../served';
import type { Stories } from '../story';
import { manager as manages, whole } from './frame';
import { ACTS } from './p5-scope';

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

type Delivery = Extract<Matter, { kind: 'answer' }>['delivery'];
/** The client's day, on which a delivery waits for them. While they write their answer it is taken back and delivered again. */
function deliveredAgain(): Answers {
  const { salma } = parties as unknown as { salma: Answers & { 'matters.list': Out['matters']['list'] } };
  const waits = (over: Partial<Delivery>): Matter => {
    const delivery = { id: 'd1', taskId: 't-d1', taskName: 'Solution design document', round: 1, deliveredOn: '2027-03-18', reviewDue: '2027-04-01', version: 1, ...over };
    return { kind: 'answer', key: 'answer:d1', parts: [`answer:d1:${delivery.round}`], state: 'open', on: delivery.reviewDue, delivery };
  };
  let now = waits({});
  return {
    ...salma,
    'matters.list': () => ({ ...salma['matters.list'], today: '2027-03-21', matters: [now] }),
    'acceptance.answer': () => {
      now = waits({ round: 2, deliveredOn: '2027-03-21', version: 3 });
      return new Refused('changedElsewhere', 409);
    },
  };
}

/** The channel, in which a message is removed while its card is being recorded: the server says so to the press and to the next question about it, and no more after that, so that what the panel still holds can be seen. */
function removedMeanwhile(): Answers {
  const said = talk.layla as unknown as Answers & { 'conversation.page': Out['conversation']['page']; prefill: Record<string, Out['conversationRecords']['prefill']> };
  const page = said['conversation.page'];
  const gone = new Refused('messageRemoved', 400);
  let removed = false;
  return {
    ...(layla as unknown as Answers),
    ...said,
    'conversation.page': { ...page, messages: page.messages.map((m) => ({ ...m, files: [] })) },
    'conversationRecords.prefill': ({ proposalId, kind }: { proposalId: string; kind: string }) => {
      if (!removed) return said.prefill[`${proposalId} ${kind}`];
      removed = false;
      return gone;
    },
    'conversationRecords.record': () => {
      removed = true;
      return gone;
    },
  };
}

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

/** A deliverable with one check, which a colleague records first: the press on what was found here is refused once, and the check is read again. */
function CheckAgain() {
  const [now, setNow] = useState(check('c-1', 'design', 'Every clinical workflow has a named owner'));
  const record: ScopeActs['record'] = async ({ id, version }, { status, on, evidence }) => {
    if (version === 1) {
      setNow((was) => ({ ...was, status: 'failed', checkedOn: '2027-03-09', evidenceNote: 'Two workflows name nobody', version: 2 }));
      throw new TRPCClientError('changedElsewhere');
    }
    setNow((was) => ({ ...was, id, status, checkedOn: on, evidenceNote: evidence, version: version + 1 }));
  };
  const seen = composeScope(reads({ checks: { canManage: true, checks: [now], drafts: [] } }));
  return <ScopeView seen={seen} acts={{ ...ACTS, record }} views={{ offered: ['deliverables'], view: 'deliverables', onView: () => {} }} tableHref="/plan/scope" opens={{ is: 'one', id: 'design' }} />;
}

const agile = captured as unknown as Answers & { 'projects.list': Out['projects']['list']; 'backlog.page': object };
const backlog: Answers = {
  ...agile,
  'projects.list': agile['projects.list'].filter((p) => p.code === 'WGR'),
  'backlog.page': { ...agile['backlog.page'], readAt: 0 },
  'jira.latest': null,
};

/** The backlog, whose first item is refused and whose second isn't. */
function refusedOnce(): Answers {
  let refused = false;
  return { ...backlog, 'backlog.add': () => (refused ? { id: 'made' } : ((refused = true), new Refused('INTERNAL_SERVER_ERROR'))) };
}

const stories: Stories = {
  newItem: served({ at: '/plan/backlog', answers: refusedOnce() }, BacklogScreen),
  template: served({ at: '/settings/project', answers: { ...(settings.qamar as unknown as Answers), 'projects.saveAsTemplate': new Refused('INTERNAL_SERVER_ERROR') } }, ProjectRoute),
  ownAnswer: served({ at: '/today', answers: { ...(yousef as unknown as Answers), 'commitments.expectLanding': new Refused('INTERNAL_SERVER_ERROR') } }, Today),
  check: whole({ facts: manages(() => ({ here: { space: 'plan', page: 'scope' } })), behind: <CheckAgain /> }),
  meeting: served({ at: '/today', answers: { ...(layla as unknown as Answers), 'briefs.create': new Refused('INTERNAL_SERVER_ERROR') } }, Today),
  standup: served({ at: '/today', params: {}, answers: lina }, StandupAgain),
  taskName: served({ at: '/run/tasks', params: { view: 'list' }, answers: { ...manager, 'plan.addTask': new Refused('INTERNAL_SERVER_ERROR') } }, () => (
    <Pressed each={[ADD]}>
      <TasksScreen />
    </Pressed>
  )),
  message: served({ at: '/run/conversation', answers: removedMeanwhile() }, Conversation),
  delivery: served({ at: '/today', answers: deliveredAgain() }, Today),
  newTask: served({ at: '/run/tasks', params: { view: 'list' }, answers: { ...manager, 'plan.addTask': new Refused('INTERNAL_SERVER_ERROR') } }, TasksScreen),
};

export default stories;
