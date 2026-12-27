/**
 * An item of the backlog, opened from the board, the backlog or a release. What planning needs first: its estimate, its
 * sprint and its release, each saved as it is chosen; then who does it, what it has to do, and the product owner's answer.
 * Its name, kind, epic and conditions are written with one Save. Who sees it outside the team is the project manager's
 * alone to change. Each part is changed only by those the server lets change it.
 */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { jiraHistoryLines } from '@almodeer/i18n';
import { Brought } from '../drafts/Brought';
import { useLook } from '../kit/look';
import { Act, Acts, Answers, Field, Go, Loading, NotLoaded, NotSaved, Panel, PickField } from '../kit/parts';
import { Words } from '../kit/Words';
import { useTRPCClient } from '../lib/trpc';
import { usePlan } from '../plan/data';
import { useTaskSheet } from '../plan/TaskSheet';
import { useStands } from '../registers/Stands';
import { useCorrection } from '../registers/useCorrection';
import { useSession } from '../state/session';
import { useBacklog, useItem, type BacklogPage, type ItemPage } from './data';
import { EstimatePick } from './EstimatePick';
import { AnswerActs, homeOf, Lines } from './Panels';
import { OwnersOf, SizeRow } from './pieces';
import { useSave, useSprintWords, useVoices, type Work } from './useWork';
import { answerText, criteriaLines, releaseLabel } from './words';

type Kind = 'story' | 'bug' | 'task';

interface Typed {
  name: string;
  kind: Kind;
  epic: string;
  criteria: string;
}

export function ItemPanel({ itemId, onClose, onTask }: { itemId: string | null; onClose: () => void; /** Opens it as a task, where this stands in that one's place. */ onTask?: () => void }) {
  const loaded = useItem(itemId);
  const backlog = useBacklog();
  if (!itemId) return null;
  if (loaded.data && backlog.data) return <Opened key={loaded.data.item.id} data={loaded.data} backlog={backlog.data} onClose={onClose} onTask={onTask} />;
  return <Waiting failed={loaded.isError ? loaded : backlog.isError ? backlog : null} onClose={onClose} />;
}

function Waiting({ failed, onClose }: { failed: { error: unknown; refetch: () => unknown } | null; onClose: () => void }) {
  const { m } = useLook();
  return (
    <Panel open onClose={onClose} title={failed ? m.sprints.item.name : m.common.loading}>
      {failed ? <NotLoaded error={failed.error} onRetry={() => void failed.refetch()} /> : <Loading blocks={[{ kind: 'title' }, { kind: 'button' }, { kind: 'rows', count: 4 }]} />}
    </Panel>
  );
}

function Opened({ data, backlog, onClose, onTask }: { data: ItemPage; backlog: BacklogPage; onClose: () => void; onTask?: () => void }) {
  const { item, can } = data;
  const { locale, m } = useLook();
  const w = useSprintWords(backlog.today);
  const voices = useVoices(backlog.today);
  const page: Pick<Work, 'w' | 'voices' | 'projectId'> = { w, voices, projectId: useSession().project!.id };
  const { projectId } = page;
  const client = useTRPCClient();
  const quick = useSave();
  const typing = useSave();
  const { open: openTask } = useTaskSheet();
  // One in no sprint has no days, so the plan holds no task of it to open.
  const planned = !!usePlan().data?.tasks.some((t) => t.id === item.id);
  const parent = data.parentId && backlog.epics.some((e) => e.id === data.parentId) ? data.parentId : 'none';
  const kept: Typed = { name: item.name, kind: item.kind, epic: parent, criteria: item.criteria.join('\n') };
  // What somebody else changes meanwhile stays, and stands under what the person wrote over it.
  const correction = useCorrection<Typed>('sprintItem', item.id, item.version, kept);
  const { draft: now, set } = correction;
  const [writing, setWriting] = useState(!!correction.back);
  const criteria = criteriaLines(now.criteria);
  const changed = can.edit && (now.name.trim() !== kept.name || now.kind !== kept.kind || now.epic !== kept.epic || criteria.join('\n') !== kept.criteria);
  const base = { projectId, taskId: item.id, version: item.version };
  const done = w.item.saved;
  const stands = useStands<Typed>(correction, {
    name: { label: w.item.name, said: kept.name },
    kind: { label: w.item.kind, said: w.kinds[kept.kind] },
    epic: { label: w.item.epic, said: backlog.epics.find((e) => e.id === kept.epic)?.name ?? w.item.noEpic },
    criteria: { label: w.item.criteria, said: kept.criteria },
  });
  const saveTyped = () =>
    typing.run(
      () => client.backlog.edit.mutate({ ...base, version: correction.version, kind: now.kind, name: now.name.trim(), parentId: now.epic === 'none' ? homeOf(backlog) : now.epic, criteria }),
      done,
      () => {
        correction.saved(now);
        setWriting(false);
      },
      correction.refused,
    );
  const canPlan = can.plan && (item.sprint === null || backlog.sprints.some((s) => s.id === item.sprint!.id));
  const shares = backlog.shares.filter((s) => s.subject === 'item' && s.subjectId === item.id);
  const waits = item.status === 'done' && item.answer?.outcome !== 'accepted';
  const answers = can.accept ? 'answer' : can.recordAcceptance ? 'record' : null;
  // What is chosen further up is saved at once, and fails here too: in sight wherever the panel was scrolled to.
  const why = (typing.why && stands.why) ?? typing.why ?? quick.why;
  const under = [w.kinds[item.kind], item.epic ? w.own(item.epic.name) : null, data.column ? w.column(data.column) : null].filter(Boolean).join(' · ');
  return (
    <Panel
      open
      onClose={onClose}
      title={item.name}
      named
      sub={
        <Words as="note" tone="mute">
          {under}
        </Words>
      }
      foot={
        why || writing || changed ? (
          <>
            {why ? <NotSaved why={why} /> : null}
            {writing || changed ? (
              <Go wide waiting={typing.busy} notYet={now.name.trim() ? null : w.item.name} onPress={changed ? saveTyped : () => setWriting(false)}>
                {w.item.save}
              </Go>
            ) : null}
          </>
        ) : undefined
      }
      fills={writing}
    >
      <View style={{ gap: 26 }}>
        {waits || item.answer ? (
          <Section title={w.item.answer}>
            <Words tone={item.answer ? 'ink' : 'mute'}>{item.answer ? answerText(locale, m, item.answer) : w.item.noAnswer}</Words>
            {waits && answers ? <AnswerActs page={page} item={{ id: item.id, name: item.name, can: answers }} /> : null}
          </Section>
        ) : null}
        <Section title={w.item.estimate}>
          {can.estimate ? <EstimatePick key={item.estimate} w={w} value={item.estimate} busy={quick.busy} onPick={(estimate) => quick.run(() => client.backlog.estimate.mutate({ ...base, estimate }), done)} /> : <SizeRow item={item} w={w} />}
        </Section>
        {canPlan ? (
          <PickField
            label={w.item.sprint}
            groups={[backlog.sprints.map((s) => ({ id: s.id, words: w.sprint(s) })), [{ id: 'none', words: w.item.noSprint }]]}
            chosen={item.sprint?.id ?? 'none'}
            onChoose={(id) => quick.run(() => client.backlog.plan.mutate({ ...base, sprintId: id === 'none' ? null : id }), done)}
          />
        ) : (
          <Section title={w.item.sprint}>
            <Words>{item.sprint ? w.sprint(item.sprint) : w.item.noSprint}</Words>
          </Section>
        )}
        {can.setRelease ? (
          <PickField
            label={w.item.release}
            groups={[backlog.releases.filter((r) => r.forecast.case !== 'delivered' || r.id === item.release?.id).map((r) => ({ id: r.id, words: releaseLabel(locale, r) })), [{ id: 'none', words: w.item.noRelease }]]}
            chosen={item.release?.id ?? 'none'}
            onChoose={(id) => quick.run(() => client.backlog.setRelease.mutate({ ...base, releaseId: id === 'none' ? null : id }), done)}
          />
        ) : (
          <Section title={w.item.release}>
            <Words>{item.release ? releaseLabel(locale, item.release) : w.item.noRelease}</Words>
          </Section>
        )}
        <Section title={w.item.who}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 14 }}>
            <OwnersOf names={item.owners} page={page} />
            {planned ? (
              <Act
                small
                onPress={() => {
                  if (onTask) return onTask();
                  onClose();
                  openTask(item.id);
                }}
              >
                {w.item.openTask}
              </Act>
            ) : null}
          </View>
        </Section>
        {writing ? (
          <View style={{ gap: 16 }}>
            <Brought of={correction} changed={correction.clashes.length > 0} />
            <View>
              <Field label={w.item.name} help={stands.help('name')} value={now.name} onChange={(v) => set({ name: v.slice(0, 300) })} focused />
              {stands.under('name', true)}
            </View>
            <View>
              <Field label={w.item.criteria} help={stands.help('criteria') ?? w.item.criteriaNote} kind="lines" value={now.criteria} onChange={(v) => set({ criteria: v.slice(0, 4000) })} />
              {stands.under('criteria', true)}
            </View>
            <View>
              <Answers snug label={w.item.kind} answers={(['story', 'bug', 'task'] as const).map((id) => ({ id, words: w.kinds[id] }))} chosen={now.kind} onAnswer={(kind) => set({ kind })} />
              {stands.under('kind')}
            </View>
            <View>
              <PickField label={w.item.epic} groups={[backlog.epics.map((e) => ({ id: e.id, words: e.name, record: true })), [{ id: 'none', words: w.item.noEpic }]]} chosen={now.epic} onChoose={(epic) => set({ epic })} />
              {stands.under('epic')}
            </View>
          </View>
        ) : (
          <Section
            title={w.item.criteria}
            end={
              can.edit ? (
                <Act small landing="write" said={`${w.item.change}: ${item.name}`} onPress={() => setWriting(true)}>
                  {w.item.change}
                </Act>
              ) : null
            }
          >
            {item.criteria.length ? <Lines of={item.criteria} label={w.item.criteria} /> : <Words tone="mute">{w.item.noCriteria}</Words>}
          </Section>
        )}
        {data.definitionOfDone.length ? (
          <Section title={w.item.means}>
            <Lines of={data.definitionOfDone} label={w.item.means} />
          </Section>
        ) : null}
        <Section title={w.item.sharing}>
          <Words tone={item.sharedWith.length ? 'ink' : 'mute'}>{item.sharedWith.length ? w.fill(w.item.seesIt, { party: w.names(item.sharedWith) }) : w.item.notShared}</Words>
          {can.share ? (
            <Acts>
              {backlog.parties.flatMap((party) => {
                const live = shares.find((s) => s.partyId === party.id);
                const name = { party: w.own(party.name) };
                if (live)
                  return (
                    <Act key={party.id} small waiting={quick.busy} onPress={() => quick.run(() => client.backlog.unshare.mutate({ projectId, shareId: live.id }), w.fill(w.item.unshared, name))}>
                      {w.fill(w.item.unshare, name)}
                    </Act>
                  );
                // Seen through its release or its epic, it is stopped where it was shared.
                if (item.sharedWith.includes(party.name)) return [];
                return (
                  <Act key={party.id} small waiting={quick.busy} onPress={() => quick.run(() => client.backlog.share.mutate({ projectId, partyId: party.id, subject: 'item', id: item.id }), w.fill(w.item.shared, name))}>
                    {w.fill(w.item.share, name)}
                  </Act>
                );
              })}
            </Acts>
          ) : null}
        </Section>
        {waits || item.answer ? null : (
          <Section title={w.item.answer}>
            <Words tone="mute">{w.item.answerWaits}</Words>
          </Section>
        )}
        {data.jira ? (
          <Section title={w.item.jira}>
            <View testID="jira-history" style={{ gap: 2 }}>
              {jiraHistoryLines(locale, data.jira).map((line) => (
                <Words key={line} as="note">
                  {line}
                </Words>
              ))}
            </View>
          </Section>
        ) : null}
      </View>
    </Panel>
  );
}

export function Section({ title, end, children }: { title: string; end?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 14 }}>
        <Words as="note" weight="600" heading={3}>
          {title}
        </Words>
        {end}
      </View>
      {children}
    </View>
  );
}
