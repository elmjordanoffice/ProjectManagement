/**
 * A task, opened from anywhere (docs/ui/pages/sheets-states.md sections 1 and 2): how it stands, who has it, the one
 * thing to do about it, and the rest folded under it. What is filled in, a day or an answer, takes the panel's place
 * for as long as it is filled in, with a way back.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { Brought } from '../drafts/Brought';
import { Stone } from '../drawings/marks';
import { usePrivateReviews } from '../foresight/data';
import { land } from '../kit/parts/landing';
import { useLook } from '../kit/look';
import { AwaitedPanel, Field, Go, Panel } from '../kit/parts';
import { Target } from '../kit/Target';
import { Words } from '../kit/Words';
import { usePlanActions } from '../plan/actions';
import { useStands } from '../registers/Stands';
import { useCorrection } from '../registers/useCorrection';
import { ItemPanel } from '../shell/parts';
import { recordedProgress } from '../plan/data';
import { pastDates } from '../schedule/work';
import { Icon } from '../ui/Icon';
import { CalendarBlankIcon, CaretRightIcon, LockSimpleIcon, PackageIcon, TrashIcon, UserPlusIcon } from '../ui/icons';
import { AskLetters } from './Ask';
import { Clauses } from './clause';
import { CommentFoot } from './Comment';
import { ConversationFold } from './Conversation';
import { DatesFold, MovesTo } from './Dates';
import { GonePanel } from './Deleted';
import { DonePart } from './DonePart';
import { Fills, Follows } from './Fills';
import { useGiveDate } from './GiveDate';
import { useInBacklog } from './inBacklog';
import { useKnownAs } from './known';
import { LeadPart, PersonRow, Stands, Time } from './Lead';
import { Invited, NewPerson } from './NewPerson';
import { NotesFold } from './Notes';
import { AddLink, OrderFold, useLinkForm } from './Order';
import { Block, Said } from './parts';
import { Path } from './Path';
import { usePathForm } from './PathForms';
import { Question, useAskingHelp } from './Question';
import { UnsentAnswers } from './Unsent';
import { Share } from './Share';
import { useSpots } from './spots';
import { SprintsFold } from './Sprints';
import { TaskPageProvider, useTask, useTaskPage, type OnAnswered, type TaskPage, type TaskPart } from './useTask';
import { canUpdateProgress, troubled } from './view';
import { Voices } from './Voices';
import { WaitsFold, WaitsList, WaitsOn } from './Waits';
import { Who } from './Who';

/** The head's stone stands beside a name at the title's size. */
const STONE = 1.25;
const FORMS = ['deliver', 'again', 'record', 'count', 'undeliver'] as const;

export function TaskPanel({ taskId, part, onAnswered, onSee, onClose }: { taskId: string; /** Where it opens; by itself, at its top. */ part?: TaskPart; /** Told what the party answered to its delivery, and the panel closes on it. */ onAnswered?: OnAnswered; onSee: (taskId: string) => void; onClose: () => void }) {
  const { plan, w, page, looked: inPlan, said, change } = useTask(taskId, { see: onSee, close: onClose, part, onAnswered });
  const known = useKnownAs(taskId);
  const { isItem, asTask, looked, reading } = useInBacklog(taskId, inPlan, plan, !page && !!plan.data?.agile);
  if (isItem) return <ItemPanel itemId={taskId} onClose={onClose} onTask={asTask} />;
  // In neither of the two: it may have been deleted.
  if (!page && looked === 'gone' && plan.data) return <GonePanel taskId={taskId} snapshot={plan.data} w={w} said={said} change={change} onClose={onClose} />;
  if (!page)
    return (
      <AwaitedPanel
        looked={looked}
        reading={reading}
        title={looked === 'unread' ? w.failed : (known ?? w.loading)}
        named={looked !== 'unread' && known !== null ? true : undefined}
        gone={w.gone}
        blocks={[{ kind: 'title' }, { kind: 'drawing', height: 72 }, { kind: 'button' }, { kind: 'rows', count: 3 }]}
        onClose={onClose}
      />
    );
  return (
    <TaskPageProvider value={page}>
      <Clauses>
        {page.step.at === 'letter' ? null : <Opened page={page} />}
        <AskLetters />
      </Clauses>
    </TaskPageProvider>
  );
}

function Opened({ page }: { page: TaskPage }) {
  const { w, task, step, go, close, owners, canEdit, readOnly } = page;
  const more = useMore();
  const owner = step.at === 'give' || step.at === 'answer' ? (owners.find((o) => o.id === step.owner) ?? null) : null;
  const give = useGiveDate(step.at === 'give' ? owner : null);
  const form = usePathForm(FORMS.find((f) => f === step.at) ?? null);
  const link = useLinkForm(step.at === 'link' ? step.id : null);
  const name = useNameForm(step.at === 'name');
  const helping = useAskingHelp();
  const back = { words: w.back, onPress: () => go({ at: 'task' }) };
  const panel = { open: true, onClose: close, step: `${task.id} ${step.at}` };
  const inside = { ...panel, back, sub: w.record(task.name), about: task.name, fills: true };

  // What a step was about may have gone meanwhile: an owner taken off, a link removed.
  if (step.at === 'give' && owner) return <Panel {...inside} title={w.give.title} foot={give.foot}>{give.body}</Panel>;
  if (step.at === 'answer' && owner)
    return (
      <Panel {...inside} title={w.person(w.ask.recordOf, owner.name)}>
        <Question owner={owner} />
      </Panel>
    );
  if (form) return <Panel {...inside} title={form.title} foot={form.foot}>{form.body}</Panel>;
  if (link) return <Panel {...inside} title={link.title} foot={link.foot}>{link.body}</Panel>;
  if (step.at === 'name') return <Panel {...inside} title={w.name.title} foot={name.foot}>{name.body}</Panel>;
  if (step.at === 'addLink' && canEdit)
    return (
      <Panel {...inside} title={w.order.add}>
        <AddLink />
      </Panel>
    );
  // Work in a sprint has its sprint's days, and a phase its tasks': what the Schedule says of them is read below.
  if (step.at === 'day' && canEdit && !task.summary && !task.sprintDated && !task.inSprints)
    return (
      <Panel {...inside} title={task.milestone ? w.dates.on : w.dates.finish}>
        <MovesTo on={step.on} />
      </Panel>
    );
  if (step.at === 'who')
    return (
      <Panel {...inside} title={w.who.title}>
        <Who />
      </Panel>
    );
  const toWho = { words: w.who.title, onPress: () => go({ at: 'who' }) };
  if (step.at === 'newPerson') return <NewPerson named={step.named} within={{ back: toWho, sub: inside.sub }} />;
  if (step.at === 'invited') return <Invited id={step.id} back={toWho} />;
  if (step.at === 'list')
    return (
      <Panel {...inside} title={w.waits.fold}>
        <WaitsList />
      </Panel>
    );
  return (
    <Panel
      {...panel}
      title={task.name}
      named
      onTitle={canEdit ? { words: w.named(w.name.press, task.name), onPress: () => go({ at: 'name' }) } : undefined}
      sub={
        <Words as="note" tone="mute">
          <Sub />
        </Words>
      }
      mark={page.reaching === 'marked' ? <Fills size={STONE} /> : page.reaching ? <Follows size={STONE} /> : <Stone state={page.stone} size={STONE} />}
      more={more}
      foot={readOnly || helping ? undefined : <CommentFoot key={task.id} />}
    >
      <Parts key={task.id} />
    </Panel>
  );
}

/** Where it belongs and what rests on it; on one's own, how it stands and who shares it. */
function Sub() {
  const { w, task, row, byId, data, snapshot, owners, mine, lead, c, today } = useTaskPage();
  const s = w.sub;
  if (row.phase) {
    const { done, all } = row.phase;
    return `${w.count(s.phase, all)}${all ? `${w.comma}${w.fill(s.phaseDone, { done: w.number(done) })}` : ''}`;
  }
  if (mine && lead !== 'path') {
    const others = owners.filter((o) => !o.me).map((o) => o.name);
    const late = task.late && c ? pastDates(today, c.otherDue ? [c.due, c.otherDue] : [c.due], w.schedule, task.milestone) : null;
    const trouble = task.delivered ? null : troubled(owners);
    const names = { names: w.names(others) };
    if (!late && !trouble) return others.length ? w.fill(s.yoursWith, names) : s.yours;
    return (
      <>
        <Words weight="600" tone={late ? 'lateInk' : 'ink'}>
          {late ?? w.question.levels[trouble!].words}
        </Words>
        {others.length ? w.fill(s.andYoursWith, names) : s.andYours}
      </>
    );
  }
  const phase = task.parentId ? (byId.get(task.parentId)?.name ?? null) : null;
  const party = data?.parties.find((p) => p.id === task.owedToPartyId)?.name ?? null;
  return w.belongs({ milestone: task.milestone, phase, party, holds: task.critical && task.status !== 'done' && !snapshot.keyDate?.unlinked });
}

/** What the panel shows of a task: how it stands and what to do about it, then the rest, folded. */
function Parts() {
  const page = useTaskPage();
  const { task, lead, mine, snapshot, readOnly } = page;
  const path = lead === 'path';
  // A milestone's way to its acceptance says how it stands. Once it is accepted, marking it met is what is left, so that stands over the way, and what was just marked too.
  const done = lead === 'done' || task.recorded !== null || (path && page.notDone !== null);
  const marks = done ? (
    <Block gap={18}>
      <DonePart />
    </Block>
  ) : null;
  // One's own name isn't said to oneself, unless the client's milestone has a way of its own to show.
  const person = !task.summary && (path || !mine);
  return (
    <>
      {person ? <PersonRow /> : null}
      {path ? (
        <Stands />
      ) : (
        <View style={{ marginTop: person ? 14 : 0 }}>
          <Time />
          <Stands />
        </View>
      )}
      {path ? marks : null}
      <Path />
      {lead === 'question' && !done ? null : <UnsentAnswers />}
      {done ? (path ? null : marks) : <LeadPart />}
      {task.milestone ? null : (
        <Block gap={26}>
          <Share can={canUpdateProgress(snapshot, task) && !readOnly} />
        </Block>
      )}
      <Said at="task" />
      {task.late && !path && !mine ? <WaitsOn /> : null}
      <Folds />
    </>
  );
}

function Folds() {
  const { task, lead, mine } = useTaskPage();
  // What a client's milestone, and one's own work, hold up is folded with the rest; for late work of someone else's it stands open.
  const waits = !task.late || lead === 'path' || !!mine;
  const talk = (
    <>
      <Voices />
      <ConversationFold key={task.id} />
    </>
  );
  return (
    <View style={{ marginTop: 26 }}>
      {waits ? <WaitsFold /> : null}
      <ReviewRow />
      {lead === 'path' ? null : talk}
      <SprintsFold />
      <DatesFold />
      <OrderFold />
      {lead === 'path' ? talk : null}
      <NotesFold />
    </View>
  );
}

/** The milestone's private review, for the one person who holds one of it: nobody else is told that there is one. */
function ReviewRow() {
  const { c } = useLook();
  const { w, task, close } = useTaskPage();
  const router = useRouter();
  const review = usePrivateReviews().data?.find((r) => r.milestoneTaskId === task.id);
  if (!task.milestone || !review) return null;
  return (
    <View style={{ borderTopWidth: 1, borderColor: c.hair }}>
      <Target
        to={{
          onPress: () => {
            close();
            router.push(`/today/review/${review.id}` as Href);
          },
        }}
        ring="inside"
        role="link"
        style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}
      >
        {({ hovered }) => (
          <>
            <Icon icon={LockSimpleIcon} size={18} color={c.ink} />
            <Words weight="500" style={[{ flexGrow: 1, flexShrink: 1 }, hovered ? { textDecorationLine: 'underline' } : null]}>
              {w.review.title}
            </Words>
            <Words as="note" tone="mute" align="end" style={{ flexShrink: 1 }}>
              {w.review.note}
            </Words>
            <Icon icon={CaretRightIcon} weight="bold" size={14} color={c.mute} directional />
          </>
        )}
      </Target>
    </View>
  );
}

/** What is done with the whole of it. */
function useMore() {
  const { w, m, task, snapshot, canEdit, readOnly, owners, acceptance, go, close, progress } = useTaskPage();
  const actions = usePlanActions();
  const can = canUpdateProgress(snapshot, task) && !readOnly;
  const now = recordedProgress(task).status;
  const inside = snapshot.tasks.filter((t) => t.wbs.startsWith(`${task.wbs}.`)).length;
  const { delivery = null } = acceptance?.data ?? {};
  const q = w.more;
  return [
    can
      ? (['not_started', 'in_progress', 'done'] as const).map((status) => ({
          words: w.states[status],
          on: now === status,
          onPress: () => {
            if (now !== status) progress('task', task, { status });
          },
        }))
      : [],
    [
      ...(task.summary ? [] : [{ words: canEdit ? (owners.length ? q.assign : q.who) : w.who.title, icon: UserPlusIcon, onPress: () => go({ at: 'who' as const }) }]),
      ...(acceptance?.data && !delivery && !readOnly ? [{ words: q.deliver, icon: PackageIcon, onPress: () => go({ at: 'deliver' as const }) }] : []),
      ...(delivery?.actions.remove || delivery?.actions.takeBack ? [{ words: w.path.back[delivery.actions.takeBack ?? 'remove'].words, icon: PackageIcon, onPress: () => go({ at: 'undeliver' as const }) }] : []),
      { words: q.show, icon: CalendarBlankIcon, href: `/plan/schedule?row=${task.id}`, before: close },
    ],
    canEdit
      ? [
          {
            words: task.summary ? q.removePhase : task.milestone ? q.removeMilestone : q.remove,
            ...(inside ? { note: w.count(m.plan.deleteBodyChildren, inside) } : null),
            icon: TrashIcon,
            onPress: () => {
              close();
              // The row it was opened from goes with it.
              void actions.deleteTasks([task]).then(() => land('deleted'));
            },
          },
        ]
      : [],
  ].filter((group) => group.length);
}

/** Its name, being changed. */
function useNameForm(on: boolean) {
  const { w, task, go, change } = useTaskPage();
  const actions = usePlanActions();
  // Its draft is looked for each time the form opens.
  const own = useCorrection('taskName', on ? task.id : null, task.version, { name: task.name });
  const stands = useStands<{ name: string }>(own, { name: { label: w.name.label, said: task.name } });
  const [busy, setBusy] = useState(false);
  const { spot, goTo } = useSpots();
  const shown = own.draft.name;
  const save = async () => {
    const name = shown.trim();
    if (!name) return;
    if (name !== task.name) {
      setBusy(true);
      // On top of the task as it is now, unless someone gave it another name that hasn't been seen.
      const kept = await change('name', () => actions.updateTask({ ...task, version: own.version }, { name }));
      setBusy(false);
      if (!kept) return own.refused();
    }
    own.done();
    go({ at: 'task' });
  };
  return {
    foot: (
      <View style={{ gap: 8 }}>
        <Said at="name" />
        <Go wide onPress={() => void save()} waiting={busy} notYet={shown.trim() ? null : w.name.needed} missing={() => goTo('name')}>
          {w.name.save}
        </Go>
      </View>
    ),
    body: (
      <View ref={spot('name')} style={{ gap: 10 }}>
        <Brought of={own} changed={own.clashes.length > 0} />
        <View>
          <Field label={w.name.label} value={shown} onChange={(name) => own.set({ name })} onSubmit={() => void save()} help={stands.help('name')} focused />
          {stands.under('name', true)}
        </View>
      </View>
    ),
  };
}
