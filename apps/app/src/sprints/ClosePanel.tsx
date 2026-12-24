/** Closing a sprint: what it records, where each open item goes, and what the team said held it back. It is ready to be closed as it opens. */
import { useState } from 'react';
import { View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useLook } from '../kit/look';
import { Act, Go, Loading, NotLoaded, NotSaved, Panel } from '../kit/parts';
import { Words } from '../kit/Words';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { useCloseSheet, type CloseSheetPage, type SprintPage } from './data';
import { Records } from './LeftView';
import { SizeRow } from './pieces';
import { useSave, type Work } from './useWork';

type Goes = 'next' | 'backlog';

export function ClosePanel({ page, sprint, retrospective }: { page: Work; sprint: NonNullable<SprintPage['sprint']>; retrospective: boolean }) {
  const { w, projectId, close } = page;
  const sheet = useCloseSheet(true);
  const client = useTRPCClient();
  const save = useSave();
  const [goes, setGoes] = useState<Record<string, Goes>>({});
  const data = sheet.data;
  const title = w.of(w.close, sprint);
  const at = (id: string, ready: Goes) => goes[id] ?? ready;
  const send = () =>
    data &&
    save.run(() => client.sprints.close.mutate({ projectId, sprintId: data.sprint.id, version: data.sprint.version, next: data.next?.id ?? null, choices: Object.fromEntries(data.unfinished.map((u) => [u.item.id, at(u.item.id, u.choice)])) }), w.of(w.closing.closed, sprint), close);
  return (
    <Panel
      open
      onClose={close}
      title={title}
      fills
      foot={
        data ? (
          <>
            {save.why ? <NotSaved why={save.why} /> : null}
            <Go wide waiting={save.busy} notYet={data.sheet.canClose ? null : w.of(w.closing.from, sprint, { date: w.long(sprint.endsOn) })} onPress={send}>
              {title}
            </Go>
          </>
        ) : undefined
      }
    >
      {data ? (
        <View style={{ gap: 26 }}>
          <Recorded data={data} w={w} />
          <View>
            <Words as="name" heading={3}>
              {data.unfinished.length ? (data.next ? w.count(w.closing.open, data.unfinished.length, { sprint: w.sprint(data.next) }) : w.count(w.closing.openNoNext, data.unfinished.length)) : w.closing.all}
            </Words>
            {data.unfinished.length && !data.next ? (
              <Words as="note" tone="mute">
                {w.closing.noNext}
              </Words>
            ) : null}
            <View role="list" aria-label={w.left.open}>
              {data.unfinished.map((u, i) => (
                <Going key={u.item.id} w={w} item={u.item} next={data.next} to={at(u.item.id, u.choice)} first={i === 0} onChange={(to) => setGoes({ ...goes, [u.item.id]: to })} />
              ))}
            </View>
          </View>
          {data.waiting.length ? (
            <Words as="note" tone="mute">
              {w.count(w.closing.waiting, data.waiting.length)}
            </Words>
          ) : null}
          <HeldBack notes={data.heldBack} page={page} />
          <Records data={{ today: data.today, sprint, retrospective, records: true }} w={w} always />
        </View>
      ) : sheet.isError ? (
        <NotLoaded error={sheet.error} onRetry={() => void sheet.refetch()} />
      ) : (
        <Loading blocks={[{ kind: 'title' }, { kind: 'rows', count: 3 }]} />
      )}
    </Panel>
  );
}

function Recorded({ data, w }: { data: CloseSheetPage; w: Work['w'] }) {
  const { done, held } = data.sheet;
  const points = data.estimates === 'points' && done.pointsTenths !== null && held.pointsTenths !== null;
  const size = (x: { pointsTenths: number | null; items: number }) => (points ? x.pointsTenths! / 10 : x.items);
  return <Words>{w.doneOf(w.closing.counts, points ? 'points' : 'items', size(done), size(held))}</Words>;
}

/** An open item, where it goes, and the way to send it the other way. */
function Going({ w, item, next, to, first, onChange }: { w: Work['w']; item: CloseSheetPage['unfinished'][number]['item']; next: CloseSheetPage['next']; to: Goes; first: boolean; onChange: (to: Goes) => void }) {
  const { c } = useLook();
  return (
    <View role="listitem" style={{ borderTopWidth: first ? 0 : 1, borderColor: c.hair, paddingTop: 12, paddingBottom: 6, gap: 4 }}>
      <Words weight="600" record="whole">
        {item.name}
      </Words>
      <SizeRow item={item} w={w} kept={false} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 14 }}>
        <Words as="note" tone="mute">
          {to === 'next' && next ? w.of(w.closing.toNext, next) : w.closing.toBacklog}
        </Words>
        {next ? (
          <Act small said={`${to === 'next' ? w.closing.back : w.of(w.closing.take, next)}: ${item.name}`} onPress={() => onChange(to === 'next' ? 'backlog' : 'next')}>
            {to === 'next' ? w.closing.back : w.of(w.closing.take, next)}
          </Act>
        ) : null}
      </View>
    </View>
  );
}

/** What held the team back, from its retrospective: each can become a lesson, with nobody's name on it, and counts once a manager confirms it. */
function HeldBack({ notes, page }: { notes: CloseSheetPage['heldBack']; page: Work }) {
  const { w, projectId } = page;
  const { c } = useLook();
  const client = useTRPCClient();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const save = useSave();
  const [made, setMade] = useState<readonly string[]>([]);
  const [now, setNow] = useState<string | null>(null);
  const left = notes.filter((n) => !made.includes(n.id));
  if (!left.length) return null;
  const lesson = (id: string) => {
    setNow(id);
    save.run(
      async () => {
        await client.retrospective.toLesson.mutate({ projectId, noteId: id });
        await qc.invalidateQueries(trpc.registers.pathFilter());
      },
      w.closing.lessonMade,
      () => setMade((all) => [...all, id]),
    );
  };
  return (
    <View testID="held-back-notes">
      <Words as="name" heading={3}>
        {w.closing.held}
      </Words>
      <Words as="note" tone="mute">
        {w.closing.heldNote}
      </Words>
      <View role="list" aria-label={w.closing.held} style={{ marginTop: 6 }}>
        {left.map((n, i) => (
          <View key={n.id} role="listitem" style={{ borderTopWidth: i ? 1 : 0, borderColor: c.hair, paddingTop: 10 }}>
            <Words record="whole" weight="400">
              {n.text}
            </Words>
            <Act small waiting={save.busy && now === n.id} said={`${w.closing.lesson}: ${n.text}`} onPress={() => lesson(n.id)}>
              {w.closing.lesson}
            </Act>
          </View>
        ))}
      </View>
      {save.why ? <NotSaved why={save.why} /> : null}
    </View>
  );
}
