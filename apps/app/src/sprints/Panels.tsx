/** What opens beside the board: a full column's question, the answers finished work waits for, what done means, the past sprints, cancelling, and an item to add. */
import { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { ItemKind } from '@almodeer/domain';
import { Brought } from '../drafts/Brought';
import { useForm } from '../drafts/useDraft';
import { useLook } from '../kit/look';
import { Act, Acts, Answers, Field, Go, Loading, NotLoaded, NotSaved, Panel, PickField, Row, Rows, Second } from '../kit/parts';
import { Words } from '../kit/Words';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useManagesProject } from '../money/data';
import { useProjectId } from '../rituals/data';
import type { BacklogPage, SprintPage } from './data';
import { SizeRow } from './pieces';
import { useSave, useSprintWords, type BoardItem, type Column, type Item, type Work } from './useWork';
import { criteriaLines } from './words';

/** A column that holds its limit already: it asks once, and nothing is refused. */
export function FullPanel({ page, item, to }: { page: Work; item: BoardItem; to: Column }) {
  const { w, put, close } = page;
  const name = w.column(to);
  return (
    <Panel
      open
      onClose={close}
      title={w.fill(w.full.title, { column: name })}
      foot={
        <>
          <Go
            wide
            onPress={() => {
              close();
              put(item, to);
            }}
          >
            {w.full.move}
          </Go>
          <Second wide onPress={close}>
            {w.full.leave}
          </Second>
        </>
      }
    >
      <View style={{ gap: 12 }}>
        <Words>{w.fill(w.full.says, { column: name, limit: w.n(to.limit!) })}</Words>
        <Words weight="600" record="whole">
          {item.name}
        </Words>
      </View>
    </Panel>
  );
}

/** Accept with one press, or return with a reason. The product owner answers; for a client's own, a manager writes down what was said. */
export function AnswerActs({ page, item }: { page: Pick<Work, 'w' | 'projectId'>; item: Pick<Item, 'id' | 'name'> & { can: 'answer' | 'record' } }) {
  const { w, projectId } = page;
  const client = useTRPCClient();
  const save = useSave();
  const [reason, setReason] = useState<string | null>(null);
  const send = (outcome: 'accepted' | 'returned') => {
    const base = { projectId, taskId: item.id, outcome, reason: outcome === 'returned' ? reason!.trim() : null };
    const words = w.named(outcome === 'accepted' ? w.waiting.accepted : w.waiting.returned, item.name);
    // One slip would accept work for the client, so it is taken back as easily. A return is written, and asks for the work again.
    const done = outcome === 'accepted' ? { words, back: ({ id }: { id: string }) => client.backlog.takeBackAcceptance.mutate({ projectId, id }) } : words;
    save.run(() => (item.can === 'answer' ? client.backlog.accept.mutate(base) : client.backlog.recordAcceptance.mutate({ ...base, evidence: 'said_in_review', note: null })), done, () => setReason(null));
  };
  return (
    <View style={{ gap: 8 }}>
      {reason === null ? (
        <Acts>
          <Second waiting={save.busy} said={`${w.waiting.accept}: ${item.name}`} onPress={() => send('accepted')}>
            {w.waiting.accept}
          </Second>
          <Act small said={`${w.waiting.return}: ${item.name}`} onPress={() => setReason('')}>
            {w.waiting.return}
          </Act>
        </Acts>
      ) : (
        <View style={{ gap: 10 }}>
          <Field label={w.waiting.why} kind="lines" value={reason} onChange={(v) => setReason(v.slice(0, 500))} focused />
          <Acts>
            <Go waiting={save.busy} notYet={reason.trim() ? null : w.waiting.needsReason} onPress={() => send('returned')}>
              {w.waiting.returnIt}
            </Go>
            <Act small onPress={() => setReason(null)}>
              {w.cancel}
            </Act>
          </Acts>
        </View>
      )}
      {save.why ? <NotSaved why={save.why} /> : null}
    </View>
  );
}

/** What a finished item had to do, under its name where it is accepted or returned: the first condition, and the others once asked for. */
function HadTo({ item, w }: { item: Pick<Item, 'name' | 'criteria'>; w: Work['w'] }) {
  const [all, setAll] = useState(false);
  const { criteria } = item;
  const rest = criteria.length - 1;
  if (all) return <Lines of={criteria} label={w.item.criteria} />;
  return (
    <View style={{ alignItems: 'flex-start', gap: 2 }}>
      <Words as="note" tone="mute" record={criteria.length ? 'whole' : undefined} weight="400" balance={false}>
        {criteria[0] ?? w.item.noCriteria}
      </Words>
      {rest > 0 ? (
        <Act small said={`${w.count(w.item.moreCriteria, rest)}. ${w.item.criteria}: ${item.name}`} onPress={() => setAll(true)}>
          {w.count(w.item.moreCriteria, rest)}
        </Act>
      ) : null}
    </View>
  );
}

export function AnswersPanel({ page }: { page: Work }) {
  const { w, waiting, board, close } = page;
  const { c } = useLook();
  const { can, productOwner } = board.acceptance;
  return (
    <Panel
      open
      onClose={close}
      title={w.waiting.panel}
      sub={
        <Words as="note" tone="mute">
          {can === 'record' && productOwner ? `${w.person(w.waiting.who, productOwner.name)}. ${w.waiting.note}` : productOwner && can !== 'answer' ? w.person(w.waiting.who, productOwner.name) : w.waiting.you}
        </Words>
      }
    >
      {waiting.length && can ? (
        <View role="list" aria-label={w.waiting.panel}>
          {waiting.map((item, i) => (
            <View key={item.id} role="listitem" style={{ borderTopWidth: i ? 1 : 0, borderColor: c.hair, paddingVertical: 14, gap: 6 }}>
              <Words weight="600" record="whole" heading={3}>
                {item.name}
              </Words>
              <SizeRow item={item} w={w} />
              <HadTo item={item} w={w} />
              <AnswerActs page={page} item={{ ...item, can }} />
            </View>
          ))}
        </View>
      ) : (
        <Words tone="mute">{w.waiting.none}</Words>
      )}
    </Panel>
  );
}

/** Finished work that waits for the reader's own answer, over Today: a client's product owner is shown no sprint. */
export function AcceptPanel({ onClose }: { onClose: () => void }) {
  const { c, m } = useLook();
  const trpc = useTRPC();
  const projectId = useProjectId();
  // No date is said here, so there is no day to say it from.
  const w = useSprintWords('');
  const waiting = useQuery(trpc.sprintReview.waiting.queryOptions({ projectId }, { enabled: !!projectId }));
  return (
    <Panel open onClose={onClose} title={m.rituals.today.waitingTitle}>
      {waiting.data?.length ? (
        <View role="list" aria-label={m.rituals.today.waitingTitle}>
          {waiting.data.map((item, i) => (
            <View key={item.id} role="listitem" style={{ borderTopWidth: i ? 1 : 0, borderColor: c.hair, paddingVertical: 14, gap: 10 }}>
              <Words weight="600" record="whole" heading={3}>
                {item.name}
              </Words>
              <HadTo item={item} w={w} />
              <AnswerActs page={{ w, projectId }} item={{ ...item, can: 'answer' }} />
            </View>
          ))}
        </View>
      ) : waiting.data ? (
        <Words tone="mute">{w.waiting.none}</Words>
      ) : waiting.isError ? (
        <NotLoaded error={waiting.error} onRetry={() => void waiting.refetch()} />
      ) : (
        <Loading blocks={[{ kind: 'rows', count: 3 }]} />
      )}
    </Panel>
  );
}

export function MeansPanel({ page }: { page: Work }) {
  const { w, board, close } = page;
  const manages = useManagesProject();
  return (
    <Panel open onClose={close} title={w.means.title} foot={manages ? <Act href="/settings/project">{w.means.change}</Act> : undefined}>
      {board.definitionOfDone.length ? <Lines of={board.definitionOfDone} label={w.means.title} /> : <Words tone="mute">{w.means.none}</Words>}
    </Panel>
  );
}

/** Conditions as they were written, one under the other. */
export function Lines({ of, label }: { of: readonly string[]; label: string }) {
  const { c } = useLook();
  return (
    <View role="list" aria-label={label}>
      {of.map((line, i) => (
        <View key={i} role="listitem" style={{ borderTopWidth: i ? 1 : 0, borderColor: c.hair, paddingVertical: 10 }}>
          <Words record="whole" weight="400" balance={false}>
            {line}
          </Words>
        </View>
      ))}
    </View>
  );
}

export function PastPanel({ page, past }: { page: Work; past: SprintPage['past'] }) {
  const { w, close } = page;
  return (
    <Panel open onClose={close} title={w.pastList.title}>
      <PastRows w={w} past={past} />
    </Panel>
  );
}

/** The sprints that closed or were cancelled, the latest first, each its own page. */
export function PastRows({ w, past }: { w: Work['w']; past: SprintPage['past'] }) {
  if (!past.length) return <Words tone="mute">{w.pastList.none}</Words>;
  return (
    <Rows label={w.pastList.title}>
      {past.map((s) => {
        const { count } = s;
        const how = s.state === 'cancelled' ? [w.fill(w.pastList.cancelled, { reason: w.own(s.cancelReason ?? '') })] : count?.total ? [w.doneOf(w.one.closed, count.unit, count.done, count.total), w.onTheWay(count.unit, count.added)] : [w.one.empty];
        return <Row key={s.id} name={<>{w.sprint(s)}</>} note={[w.span(s.startsOn, s.endsOn), ...how].filter(Boolean).join(' · ')} caret open={{ href: `/run/sprint/${s.number}` }} />;
      })}
    </Rows>
  );
}

export function CancelPanel({ page, sprint }: { page: Work; sprint: NonNullable<SprintPage['sprint']> }) {
  const { w, projectId, close } = page;
  const client = useTRPCClient();
  const save = useSave();
  const [reason, setReason] = useState('');
  const title = w.of(w.cancelling.title, sprint);
  return (
    <Panel
      open
      onClose={close}
      title={title}
      fills
      foot={
        <>
          {save.why ? <NotSaved why={save.why} /> : null}
          <Go wide waiting={save.busy} notYet={reason.trim() ? null : w.waiting.needsReason} onPress={() => save.run(() => client.sprints.cancel.mutate({ projectId, sprintId: sprint.id, version: sprint.version, reason: reason.trim() }), w.of(w.cancelling.cancelled, sprint), close)}>
            {title}
          </Go>
        </>
      }
    >
      <View style={{ gap: 14 }}>
        <Words>{w.cancelling.note}</Words>
        <Field label={w.cancelling.why} kind="lines" value={reason} onChange={(v) => setReason(v.slice(0, 500))} focused />
      </View>
    </Panel>
  );
}

type Kind = Exclude<ItemKind, 'epic'>;

/** Where an item without an epic stands: under the first phase, where the plan has phases beside its sprints. */
export const homeOf = ({ approach, phases }: Pick<BacklogPage, 'approach' | 'phases'>): string | null => (approach === 'hybrid' ? (phases[0]?.id ?? null) : null);

/** An item for the backlog. Somebody who may only report a bug adds that, and it is asked for by its name. */
export function AddItemPanel({ w, projectId, backlog, bug = false, name: typed = '', onClose, onAdded }: { w: Work['w']; projectId: string; backlog: Pick<BacklogPage, 'can' | 'epics' | 'phases' | 'approach'>; bug?: boolean; /** What was typed of it already. */ name?: string; onClose: () => void; onAdded?: () => void }) {
  const client = useTRPCClient();
  const save = useSave();
  const kinds = backlog.can.add;
  const only = kinds.length === 1 ? kinds[0]! : null;
  const none = { from: typed, kind: (bug && kinds.includes('bug') ? 'bug' : (kinds[0] ?? 'story')) as Kind, name: typed, under: backlog.epics[0]?.id ?? 'none', criteria: '' };
  // What was begun from the line of names comes back with the same line, and not over another one.
  const form = useForm('newItem', typed ? 'line' : null, none, {
    brings: (was) => (was.from !== typed ? none : { ...was, kind: kinds.includes(was.kind) ? was.kind : none.kind, under: was.under === 'none' || backlog.epics.some(({ id }) => id === was.under) ? was.under : none.under }),
  });
  const { kind, name, under, criteria } = form.written;
  const parentId = under === 'none' ? homeOf(backlog) : under;
  const add = () =>
    name.trim() &&
    save.run(
      async () => {
        await client.backlog.add.mutate({ projectId, kind, name: name.trim(), parentId, criteria: criteriaLines(criteria) });
        form.letGo();
        onAdded?.();
      },
      w.named(w.add.added, name.trim()),
      onClose,
    );
  return (
    <Panel
      open
      onClose={onClose}
      title={only === 'bug' ? w.add.titleBug : w.add.title}
      fills
      foot={
        <>
          {save.why ? <NotSaved why={save.why} /> : null}
          <Go wide waiting={save.busy} notYet={name.trim() ? null : w.add.nameIt} onPress={add}>
            {w.add.add}
          </Go>
        </>
      }
    >
      <View style={{ gap: 16 }}>
        <Brought of={form} />
        <Field label={w.add.name} value={name} onChange={(v) => form.set({ name: v.slice(0, 300) })} onSubmit={add} focused />
        {only ? null : <Answers snug label={w.add.kind} answers={kinds.map((id) => ({ id, words: w.kinds[id] }))} chosen={kind} onAnswer={(id) => form.set({ kind: id })} />}
        <PickField label={w.add.epic} groups={[backlog.epics.map((e) => ({ id: e.id, words: e.name, record: true })), [{ id: 'none', words: w.item.noEpic }]]} chosen={under} onChoose={(id) => form.set({ under: id })} />
        <Field label={w.item.criteria} help={w.item.criteriaNote} kind="lines" value={criteria} onChange={(v) => form.set({ criteria: v.slice(0, 4000) })} />
      </View>
    </Panel>
  );
}
