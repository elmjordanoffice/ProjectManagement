/** What was said of a task: comments, answers and changes, one under the other, the newest last. */
import { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { mentionRuns, type Confidence } from '@almodeer/domain';
import { howFarText, interpolate, isolate, personName } from '@almodeer/i18n';
import type { StoneState } from '@almodeer/charts';
import { Stone } from '../drawings/marks';
import { Act, Acts, Filter, Go, Lands, Loading, Menu, NotLoaded, NotSaved, useRest, useTell } from '../kit/parts';
import { Round } from '../kit/parts/Choosing';
import { land } from '../kit/parts/landing';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';
import { puttingBack, standsAgain } from '../lib/putBack';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { joinList } from '../plan/format';
import type { PlanSaid } from '../plan/said';
import { DotsThreeIcon, PencilSimpleIcon, TrashIcon } from '../ui/icons';
import { File } from './Comment';
import { MentionInput } from './MentionInput';
import { FaceOf, Fold, Said } from './parts';
import { useTaskPage, type ActivityItem } from './useTask';
import { sideOf } from './view';

type Kind = 'all' | 'comments' | 'answers' | 'changes';
const OF: Record<Exclude<Kind, 'all'>, ActivityItem['kind']> = { comments: 'comment', answers: 'checkin', changes: 'change' };
/** Shown before the rest fold: the newest, since they read down to where the next one is written. */
const SHOWN = 10;
export const STONE_OF: Record<Confidence, StoneState> = { sure: 'open', likely: 'open', at_risk: 'risk', will_miss: 'late' };

/** Someone on the project by the name a record holds, for their face. */
function useSide() {
  const { snapshot } = useTaskPage();
  return (name: string | null) => {
    const person = snapshot.people.find((p) => p.name === name);
    return person ? sideOf(person, snapshot.myPersonId) : 'us';
  };
}

export function Voices({ first = false }: { first?: boolean }) {
  const { w, activity } = useTaskPage();
  const items = activity.data?.items ?? [];
  // What was changed, or that it was added, is among them but was said by nobody.
  const last = items.findLast((i) => i.kind !== 'change');
  const who = !last ? null : last.kind === 'comment' ? last.authorName : last.personName;
  const note = !activity.data ? (activity.error ? w.unread : '') : last ? (who ? w.person(w.said.last, who, { date: w.long(last.on) }) : w.long(last.on)) : w.said.none;
  return (
    <Fold id="said" title={w.said.title} note={note} first={first}>
      <List items={items} />
    </Fold>
  );
}

/** A change has no key of its own: its day and its place among those shown. */
const voiceKey = (item: ActivityItem, i: number) => (item.kind === 'change' ? `${item.on}${i}` : item.id);

function List({ items }: { items: readonly ActivityItem[] }) {
  const { w, activity } = useTaskPage();
  const [kind, setKind] = useState<Kind>('all');
  const [all, setAll] = useState(false);
  const [why, setWhy] = useState<string | null>(null);
  const rest = useRest();
  if (activity.error) return <NotLoaded error={activity.error} onRetry={activity.retry} />;
  if (!activity.data) return <Loading blocks={[{ kind: 'rows', count: 2 }]} />;
  if (!items.length)
    return (
      <>
        <Said at="said" />
        <Words tone="mute">{w.said.none}</Words>
      </>
    );
  const found = kind === 'all' ? items : items.filter((i) => i.kind === OF[kind]);
  const shown = all ? found : found.slice(-SHOWN);
  const v = w.said.views;
  const has = (k: Exclude<Kind, 'all'>) => items.some((i) => i.kind === OF[k]);
  return (
    <View>
      <Filter
        small
        label={w.said.label}
        chosen={kind}
        onChoose={setKind}
        kinds={[{ id: 'all', words: v.all }, { id: 'comments', words: v.comments }, ...(has('answers') ? [{ id: 'answers' as const, words: v.answers }] : []), { id: 'changes', words: v.changes }]}
      />
      <Said at="said" />
      {why ? <NotSaved why={why} /> : null}
      {shown.length < found.length ? (
        <Acts>
          <Act small onPress={() => rest(voiceKey(found[0]!, 0), () => setAll(true))}>
            {w.count(w.said.earlier, found.length - shown.length)}
          </Act>
        </Acts>
      ) : null}
      {shown.length ? (
        <View role="list" aria-label={w.said.title} style={{ gap: 18, marginTop: 10 }}>
          {shown.map((item, i) => (
            <Lands key={voiceKey(item, i)} at={voiceKey(item, i)} role="listitem">
              {item.kind === 'comment' ? <Comment item={item} onFail={setWhy} /> : item.kind === 'checkin' ? <Answer item={item} /> : <Change item={item} />}
            </Lands>
          ))}
        </View>
      ) : (
        <Words tone="mute" style={{ marginTop: 10 }}>
          {w.said.noneOf}
        </Words>
      )}
    </View>
  );
}

function Comment({ item, onFail }: { item: Extract<ActivityItem, { kind: 'comment' }>; onFail: (why: string) => void }) {
  const { m, locale } = useLook();
  const { w, say, goneOn } = useTaskPage();
  const trpc = useTRPC();
  const client = useTRPCClient();
  const qc = useQueryClient();
  const side = useSide();
  const tell = useTell();
  const [words, setWords] = useState<string | null>(null);
  const refetch = () => qc.invalidateQueries(trpc.tasks.activity.pathFilter());
  const edit = useMutation({
    mutationFn: (body: string) => client.tasks.editComment.mutate({ commentId: item.id, body }),
    meta: { saysWhy: true },
    onSuccess: async () => {
      await refetch();
      setWords(null);
      tell(w.said.kept);
    },
  });
  /** The keyboard goes to what came of it, unless the person has gone on to something else since they asked. */
  const answer = (askedAt: number, said: Omit<PlanSaid, 'of'>) => {
    say('said', { ...said, of: item.id }, askedAt);
    if (!goneOn(askedAt)) land('said');
  };
  const remove = useMutation({
    mutationFn: (_askedAt: number) => client.tasks.deleteComment.mutate({ commentId: item.id }),
    meta: { saysWhy: true },
    onSuccess: async (_gone, askedAt) => {
      await refetch();
      let undoneAt = 0;
      const undo = puttingBack(
        m,
        () => {
          undoneAt = performance.now();
          return client.tasks.putBackComment.mutate({ commentId: item.id }).then(refetch);
        },
        () => standsAgain(qc, trpc.tasks.activity.pathFilter(), item.id),
        (tone, words, again) => answer(undoneAt, { tone, words, ...(again ? { undo: again } : null) }),
      );
      answer(askedAt, { tone: 'success', words: w.said.removed, undo });
    },
  });
  const who = item.authorName ?? m.task.someone;
  const save = () => {
    if (words !== null && (words.trim() || item.files.length) && !edit.isPending) edit.mutate(words.trim());
  };
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <FaceOf name={who} side={side(item.authorName)} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
          <Words as="note" style={{ flex: 1, paddingTop: 2 }}>
            <Words weight="600">{personName(locale, who)}</Words>{' '}
            <Words as="small" tone="mute" piece>
              {[w.day(item.on), item.editedAt ? w.said.edited : null].filter(Boolean).join(w.comma)}
            </Words>
          </Words>
          {item.mine && words === null ? (
            <View style={{ marginVertical: -10 }}>
              <Menu
                label={w.said.ways}
                button={(way) => <Round icon={DotsThreeIcon} label={w.said.ways} onPress={way.onPress} size={18} />}
                groups={[
                  [{ words: w.said.edit, icon: PencilSimpleIcon, onPress: () => setWords(item.body) }],
                  [{ words: w.said.remove, icon: TrashIcon, onPress: () => remove.mutate(performance.now()) }],
                ]}
              />
            </View>
          ) : null}
        </View>
        {words !== null ? (
          <View style={{ gap: 10, marginTop: 6 }}>
            <MentionInput label={w.said.editing} value={words} onChange={setWords} onSend={save} focused />
            {edit.error ? <NotSaved error={edit.error} /> : null}
            <Acts>
              <Go onPress={save} waiting={edit.isPending}>
                {w.said.keep}
              </Go>
              <Act onPress={() => setWords(null)}>{m.common.cancel}</Act>
            </Acts>
          </View>
        ) : item.body ? (
          <Body body={item.body} mentions={item.mentions} />
        ) : null}
        {remove.error ? <NotSaved error={remove.error} /> : null}
        {item.files.map((file) => (
          <File key={file.id} file={file} onFail={onFail} />
        ))}
      </View>
    </View>
  );
}

/** What was written, in its own language's direction, with the people it names in bold. */
function Body({ body, mentions }: { body: string; mentions: readonly { personId: string; name: string }[] }) {
  return (
    <Words record="whole" weight="400" balance={false}>
      {mentionRuns(body, mentions.map((x) => ({ id: x.personId, name: x.name }))).map((run, i) =>
        run.personId ? (
          <Words key={i} weight="600">
            {isolate(run.text)}
          </Words>
        ) : (
          run.text
        ),
      )}
    </Words>
  );
}

/** How sure its owner was, or the day they gave, as an answer. */
function Answer({ item }: { item: Extract<ActivityItem, { kind: 'checkin' }> }) {
  const { m, locale } = useLook();
  const { w } = useTaskPage();
  const s = w.said;
  const date = w.day(item.checkedOn);
  const told = item.recordedBy;
  const line = item.expectedOn ? w.fill(told ? s.dayTold : s.day, { day: '{level}', date, name: told ? w.record(told) : '' }) : w.fill(told ? s.levelTold : s.level, { level: '{level}', date, name: told ? w.record(told) : '' });
  const [before, after] = line.split('{level}');
  const drafted = item.noteSource === 'draft' ? m.commitments.fromDraft : null;
  const came = item.recordedOn && w.fill(s.came, { date: w.day(item.recordedOn) });
  const share = item.percent === null ? null : howFarText(locale, m.commitments.percentDone, item.percent);
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <View style={{ width: 32, alignItems: 'center', paddingTop: 5 }}>
        <Stone state={item.expectedOn ? 'late' : STONE_OF[item.confidence]} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Words as="note">
          {before}
          <Words weight="600">{item.expectedOn ? w.long(item.expectedOn) : w.question.levels[item.confidence].words}</Words>
          {after}
        </Words>
        <Words as="note" tone="mute">
          {[personName(locale, item.personName), share, drafted, came].filter(Boolean).join(w.comma)}
        </Words>
        {item.note ? (
          <Words as="note" record="whole" weight="400" balance={false} style={{ marginTop: 2 }}>
            {item.note}
          </Words>
        ) : null}
      </View>
    </View>
  );
}

function Change({ item }: { item: Extract<ActivityItem, { kind: 'change' }> }) {
  const { m, locale } = useLook();
  const { w } = useTaskPage();
  const line = interpolate(m.task.activity.changeLine, { name: personName(locale, item.actorName ?? m.task.someone), changes: joinList(locale, item.changes.map((c) => m.task.changes[c])) });
  return (
    <View style={{ paddingStart: 44 }}>
      <Words as="note" tone="mute">
        {line} <Words as="small" piece>{w.day(item.on)}</Words>
      </Words>
    </View>
  );
}

