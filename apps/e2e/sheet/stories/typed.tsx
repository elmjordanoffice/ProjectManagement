/** Fields that somebody types in, leaves and opens again (`apps/app/src/drafts`). */
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { TRPCClientError } from '@trpc/client';
import type { Matter } from '@almodeer/domain';
import { sprintPageWords, tasksWords } from '@almodeer/i18n';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { EventPanel } from '@/contract/EventPanel';
import { KeepInstead } from '@/contract/paper/KeepInstead';
import { Go, useLook, Workbench } from '@/kit';
import { useTRPC } from '@/lib/trpc';
import { useTaskSheet } from '@/plan/TaskSheet';
import { composeScope } from '@/registers/scope/compose';
import type { ScopeActs } from '@/registers/scope/contract';
import { ScopeView } from '@/registers/scope/ScopeView';
import { check, reads } from '@/registers/scope/test/qamar';
import { ScheduleScreen } from '@/schedule/ScheduleScreen';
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
import { bare, form, Pressed } from '../pressed';
import { keeping, onceRead, Refused, served, type Answers } from '../served';
import type { Stories } from '../story';
import { manager as manages, whole } from './frame';
import { BUDGET } from './p1Living';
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
/** A task is added to a phase on the phase's own line. On a phone the page's button does it, and its sheet asks for the phase. */
const ADD = form === 'phone' ? ([bare(en.schedule.add), bare(ar.schedule.add)] as const) : ([bare(en.named(en.list.addTo, 'Design')), bare(ar.named(ar.list.addTo, 'Design'))] as const);
/** A server that takes a new task only with the day that was typed for it. What else is read again once it is taken is refused at once, so the form's button isn't left waiting. */
const takesTheDay: Answers = {
  ...manager,
  ...Object.fromEntries(['plans.list', 'briefs.list', 'drafting.state', 'registerPages.reach', 'reports.reach'].map((name) => [name, new Refused('NOT_FOUND', 404)])),
  'plan.addTask': ({ deadline }: { deadline?: string }) => (deadline === '2027-03-30' ? { id: 'made', version: 1, removedLinks: 0 } : new Refused('INTERNAL_SERVER_ERROR')),
};

type Delivery = Extract<Matter, { kind: 'answer' }>['delivery'];
/** The client's day, on which a delivery waits for them. While they write their answer it is taken back and delivered again. */
function deliveredAgain(): Answers {
  const { salma } = parties as unknown as { salma: Answers & { 'matters.list': Out['matters']['list'] } };
  const waits = (over: Partial<Delivery>): Matter => {
    const delivery = { id: 'd1', taskId: 't-d1', taskName: 'Solution design accepted', round: 1, deliveredOn: '2027-03-18', reviewDue: '2027-04-01', version: 1, things: ['Solution design document'], reviewDays: 10, silenceAccepts: true, ...over };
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

/** What a message says once whoever wrote it has changed it. */
const CHANGED = 'Hana agreed to it for the pilot clinic only.';
/**
 * The channel, in which a message is removed or changed while its card is being recorded: the server says so to the press.
 * Of one that was removed it says so to every question after it, as often as the app asks, until a check puts it back
 * (`restored`) to see what the panel still holds; one that was changed is read with its new words.
 */
function meanwhile(what: 'removed' | 'changed'): Answers {
  const said = talk.layla as unknown as Answers & { 'conversation.page': Out['conversation']['page']; prefill: Record<string, Out['conversationRecords']['prefill']> };
  const page = said['conversation.page'];
  let [removed, changed] = [false, false];
  addEventListener('restored', () => (removed = false));
  return {
    ...(layla as unknown as Answers),
    ...said,
    'conversation.page': { ...page, messages: page.messages.map((m) => ({ ...m, files: [] })) },
    'conversationRecords.prefill': ({ proposalId, kind }: { proposalId: string; kind: string }) => {
      if (removed) return new Refused('messageRemoved', 400);
      const now = said.prefill[`${proposalId} ${kind}`]!;
      return changed ? { ...now, message: { ...now.message, words: CHANGED, records: [], people: [] }, messageMark: 'after' } : { ...now, messageMark: 'before' };
    },
    'conversationRecords.record': () => {
      [removed, changed] = [what === 'removed', what === 'changed'];
      return new Refused(what === 'removed' ? 'messageRemoved' : 'messageChanged', 400);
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
      setNow((was) => ({ ...was, status: 'failed', checkedBy: 'Hana Aziz', checkedOn: '2027-03-09', evidenceNote: 'Two workflows name nobody', version: 2 }));
      throw new TRPCClientError('changedElsewhere');
    }
    setNow((was) => ({ ...was, id, status, checkedBy: 'Layla Haddad', checkedOn: on, evidenceNote: evidence, version: version + 1 }));
  };
  const seen = composeScope(reads({ checks: { canManage: true, checks: [now], drafts: [] } }));
  return <ScopeView seen={seen} acts={{ ...ACTS, record }} views={{ offered: ['deliverables'], view: 'deliverables', onView: () => {} }} tableHref="/plan/scope" opens={{ is: 'one', id: 'design' }} />;
}

const DESIGN = { ...plan['plan.get'].tasks.find((t) => t.name === 'Write the solution design document')!, deadline: '2027-03-20', deadlineSource: 'Clause 4.2' };
/** A task's contract date, whose clause a colleague changes just before the first change of it here arrives. */
function dated(): Answers {
  const { deadline, deadlineSource, version } = DESIGN;
  const kept = keeping({ deadline, deadlineSource, version }, { deadlineSource: 'Clause 4.4 of the annex' });
  return {
    ...manager,
    'plan.busy': (task as unknown as Answers)['plan.busy'],
    'tasks.activity': { items: [], files: [] },
    // A change is done once whatever hangs on the plan has been read again.
    'plans.list': layla['plans.list'],
    'briefs.list': layla['briefs.list'],
    'drafting.state': { visible: false },
    'plan.get': () => ({ ...plan['plan.get'], tasks: plan['plan.get'].tasks.map((t) => (t.id === DESIGN.id ? { ...t, ...kept.now(), deadlines: [{ date: kept.now().deadline, source: kept.now().deadlineSource }] } : t)) }),
    'plan.updateTask': ({ version, taskId: _, ...patch }: { version: number; taskId: string }) => {
      const done = kept.change(version, patch);
      return done instanceof Refused ? done : { version: kept.now().version };
    },
  };
}
function TaskOpen() {
  const sheet = useTaskSheet();
  useEffect(() => sheet.open(DESIGN.id), []);
  return <ScheduleScreen />;
}

/** The panels that take a contract event's day, and what an unreadable paper is kept as, each opened by its button. */
function ContractPanels() {
  const { m } = useLook();
  const [open, setOpen] = useState<'event' | 'paper' | null>(null);
  const close = () => setOpen(null);
  return (
    <Workbench name={m.payment.prepare}>
      <Go onPress={() => setOpen('event')}>{m.payment.prepare}</Go>
      <Go onPress={() => setOpen('paper')}>{m.archive.keep.insteadTitle}</Go>
      {open === 'event' ? <EventPanel factId="share" label="Signature" today={plan['plan.get'].today} onClose={close} /> : null}
      {open === 'paper' ? <KeepInstead id="paper" version={1} onClose={close} /> : null}
    </Workbench>
  );
}

let day = plan['plan.get'].today;
/** Yousef's day, in which a week passes when the page is told so. */
function WeekPasses() {
  const [qc, trpc] = [useQueryClient(), useTRPC()];
  useEffect(() => {
    const passes = (told: Event) => {
      day = '2027-03-17';
      void qc.refetchQueries(trpc.matters.list.pathFilter()).then((told as CustomEvent<() => void>).detail);
    };
    addEventListener('weekpasses', passes);
    return () => removeEventListener('weekpasses', passes);
  }, [qc, trpc]);
  return <Today />;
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
  ownAnswer: served({ at: '/today', answers: { ...(yousef as unknown as Answers), 'matters.list': () => ({ ...(yousef as unknown as { 'matters.list': object })['matters.list'], today: day }), 'commitments.expectLanding': new Refused('INTERNAL_SERVER_ERROR') } }, WeekPasses),
  contractDate: served({ at: '/plan/schedule', answers: dated() }, TaskOpen),
  contractPanels: served({ at: '/plan/contract', answers: { ...manager, 'payments.fromEvent': new Refused('INTERNAL_SERVER_ERROR'), 'archive.keepRefusedSource': new Refused('INTERNAL_SERVER_ERROR') } }, ContractPanels),
  check: whole({ facts: manages(() => ({ here: { space: 'plan', page: 'scope' } })), behind: <CheckAgain /> }),
  meeting: served({ at: '/today', answers: { ...(layla as unknown as Answers), 'budget.forecast': BUDGET, 'briefs.create': new Refused('INTERNAL_SERVER_ERROR') } }, Today),
  meetingReadSlowly: served({ at: '/today', answers: { ...(layla as unknown as Answers), 'budget.forecast': BUDGET, 'briefs.list': onceRead(() => (layla as unknown as Answers)['briefs.list'] ?? []), 'briefs.create': { id: 'made', deputy: true } } }, Today),
  standup: served({ at: '/today', params: {}, answers: lina }, StandupAgain),
  taskName: served({ at: '/run/tasks', params: { view: 'list' }, answers: { ...manager, 'plan.addTask': new Refused('INTERNAL_SERVER_ERROR') } }, () => (
    <Pressed each={[ADD]}>
      <TasksScreen />
    </Pressed>
  )),
  message: served({ at: '/run/conversation', answers: meanwhile('removed') }, Conversation),
  messageChanged: served({ at: '/run/conversation', answers: meanwhile('changed') }, Conversation),
  delivery: served({ at: '/today', answers: deliveredAgain() }, Today),
  taskDay: served({ at: '/run/tasks', params: { view: 'list' }, answers: takesTheDay }, TasksScreen),
  newTask: served({ at: '/run/tasks', params: { view: 'list' }, answers: { ...manager, 'plan.addTask': new Refused('INTERNAL_SERVER_ERROR') } }, TasksScreen),
};

export default stories;
