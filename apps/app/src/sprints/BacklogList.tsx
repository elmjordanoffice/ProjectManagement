/** The backlog in its order: what stands in the sprint that runs and in the next one, what is in none, and what is done. */
import { useMemo, useState, type ComponentRef } from 'react';
import { View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import type { BacklogMove } from '@almodeer/domain';
import type { SprintPageWords } from '@almodeer/i18n';
import { Face, type Side } from '../drawings/marks';
import { useLook } from '../kit/look';
import { Act, Acts, Menu, Second, Tool, Unfolds } from '../kit/parts';
import type { MenuWay } from '../kit/parts/contract';
import { Words } from '../kit/Words';
import { placeOf, sizeOf, sprintOf } from '../lib/instant/kinds/backlog';
import { useSaid } from '../plan/said';
import { mark } from '../schedule/mark';
import { RowStyle } from '../schedule/RowStyle';
import { useAgileNav } from '../shell/nav';
import { useInstant } from '../state/history';
import { useSession } from '../state/session';
import { CardStyle } from '../tasks/CardStyle';
import { useCardDrag } from '../tasks/useCardDrag';
import { initialsOf } from '../ui';
import { DotsThreeIcon } from '../ui/icons';
import { sprintsErrorText, type BacklogItem, type BacklogPage } from './data';
import { GroupHead, ItemLine, Some } from './ItemRows';
import { EmptySeat } from './pieces';
import { RefusedLines } from './RefusedLines';
import { ReleaseBars, UnderBar } from './ReleaseBars';
import { TypedItems, useAddItem } from './TypedItems';
import { useLineKeys } from './useLineKeys';
import { useTypedLines } from './useTypedLines';
import { useVoices } from './useWork';
import { answerText, movesAt, releaseLabel } from './words';

interface Group {
  id: 'current' | 'next' | 'none' | 'done';
  name: string;
  items: readonly BacklogItem[];
  /** The sprint its items are in, where they are in one. */
  sprint: string | null;
}

/** "3 items, 11 points": the points only where each has some. */
export function amountOf(w: SprintPageWords, items: readonly BacklogItem[]): string {
  const count = w.size('items', items.length);
  return items.length && items.every((i) => i.estimate !== null) ? `${count}${w.comma}${w.size('points', items.reduce((sum, i) => sum + i.estimate!, 0))}` : count;
}

/** The party most of the list is shown to, and whether it is all of it. It is said once over the list, and a row says only where it isn't so. */
function seenBy(items: readonly BacklogItem[]): { party: string; all: boolean } | null {
  const counts = new Map<string, number>();
  for (const party of items.flatMap((i) => i.sharedWith)) counts.set(party, (counts.get(party) ?? 0) + 1);
  const [most] = [...counts].sort((a, b) => b[1] - a[1]);
  return most && most[1] * 2 > items.length ? { party: most[0], all: most[1] === items.length } : null;
}

export function BacklogList({ page, w, onOpen, onGive, typing, onTyping, onWhole }: { page: BacklogPage; w: SprintPageWords; onOpen: (id: string) => void; /** Whoever may, gives what nobody has yet to someone. */ onGive?: ((item: BacklogItem) => void) | undefined; typing: boolean; onTyping: (open: boolean) => void; /** To write one with its conditions, from what was typed so far. */ onWhole: (name: string) => void }) {
  const { c, locale, m, layout, scale, float } = useLook();
  const nav = useAgileNav();
  const router = useRouter();
  const projectId = useSession().project!.id;
  const voices = useVoices(page.today);
  const instant = useInstant();
  const say = useSaid();
  const { can, groups, sentence, releases } = page;
  const b = w.backlog;
  const [turned, setTurned] = useState<Record<string, boolean>>({});
  const lines = useTypedLines('backlog', useAddItem(page, w, projectId), (error) => sprintsErrorText({ m }, error));
  const [list, setList] = useState<ComponentRef<typeof View> | null>(null);
  const wide = layout === 'desktop' && scale < 1.4;
  const adds = can.add.length > 0;
  const bug = can.add.length === 1;

  const all: Group[] = useMemo(() => {
    const { current, next, notInSprint, done } = groups;
    return [
      ...(current ? [{ id: 'current' as const, name: w.sprint(current.sprint), items: current.items, sprint: current.sprint.id }] : []),
      ...(next ? [{ id: 'next' as const, name: w.sprint(next.sprint), items: next.items, sprint: next.sprint.id }] : []),
      { id: 'none', name: current || next ? b.groups.notInSprint : b.groups.all, items: notInSprint, sprint: null },
      ...(done.length ? [{ id: 'done' as const, name: b.groups.done, items: done, sprint: null }] : []),
    ];
  }, [groups, w, b]);
  const everything = useMemo(() => all.flatMap((g) => g.items), [all]);
  const seen = useMemo(() => seenBy(everything), [everything]);
  const groupOf = (id: string) => all.find((g) => g.items.some((i) => i.id === id));

  const place = (item: BacklogItem, to: number) => {
    const { undo } = instant(placeOf, { projectId, taskId: item.id, to }, page.readAt);
    say.success(w.named(b.row.moved, item.name), { label: w.schedule.undo, run: undo });
  };
  const move = (item: BacklogItem, how: BacklogMove) => {
    const { items } = groupOf(item.id)!;
    const at = items.indexOf(item);
    if (movesAt(at, items.length).includes(how)) place(item, how === 'up' ? at - 1 : how === 'down' ? at + 1 : how === 'top' ? 0 : items.length - 1);
  };
  const put = (item: BacklogItem, sprintId: string | null) => {
    if (!can.plan || (item.sprint?.id ?? null) === sprintId) return;
    const { undo } = instant(sprintOf, { projectId, taskId: item.id, sprintId }, item.version);
    const sprint = page.sprints.find((s) => s.id === sprintId);
    say.success(w.named(sprint ? w.of(b.row.put, sprint) : b.row.taken, item.name), { label: w.schedule.undo, run: undo });
  };
  const estimate = (item: BacklogItem, points: number | null) => {
    if (points === item.estimate) return;
    const { undo } = instant(sizeOf, { projectId, taskId: item.id, estimate: points }, item.version);
    say.success(points === null ? w.named(w.planning.estimateGone, item.name) : w.named(w.planning.estimated, item.name, { amount: w.size('points', points) }), { label: w.schedule.undo, run: undo });
  };
  const byId = (id: string) => groupOf(id)?.items.find((i) => i.id === id);
  useCardDrag<Group['id']>(
    list,
    (id, to) => {
      const item = byId(id);
      if (item) put(item, all.find((g) => g.id === to)!.sprint);
    },
    can.order ? { line: c.ink, put: (id, at) => place(byId(id)!, at) } : undefined,
  );
  useLineKeys(list, { onMove: can.order ? (id, how) => move(byId(id)!, how) : undefined, onInsert: adds ? () => onTyping(true) : undefined });

  if (sentence.case === 'empty' && !typing && !lines.refused.length)
    return (
      <View style={{ gap: 14, paddingTop: 12, maxWidth: 480 }}>
        <View style={{ gap: 4 }}>
          <Words as="title" heading={2}>
            {b.empty.title}
          </Words>
          <Words tone="mute">{b.empty.words}</Words>
        </View>
        {adds ? (
          <View style={{ flexDirection: 'row' }}>
            <Second onPress={() => onTyping(true)}>{b.empty.add}</Second>
          </View>
        ) : null}
      </View>
    );

  const open = releases.filter((r) => r.forecast.case !== 'delivered');

  const row = (group: Group) => (item: BacklogItem, index: number) => {
    const sprints = can.plan && item.status !== 'done' ? page.sprints : [];
    const ways: MenuWay[][] = [
      // A phone's row has no room for whose it is, so what nobody has is given from its menu.
      layout === 'phone' && onGive && !item.owners.length && item.status !== 'done' ? [{ words: w.give.go, onPress: () => onGive(item) }] : [],
      sprints.map((s) => ({ words: w.of(item.sprint?.id === s.id ? b.row.out : b.row.into, s), onPress: () => put(item, item.sprint?.id === s.id ? null : s.id) })),
      can.order ? movesAt(index, group.items.length).map((how) => ({ words: b.row[how], onPress: () => move(item, how) })) : [],
    ].filter((ways) => ways.length);
    const release = item.release ? releaseLabel(locale, item.release) : null;
    // One that is in a later sprint says which: its own group is not there.
    const later = group.id === 'none' && item.sprint ? w.sprint(item.sprint) : null;
    const small = [
      ...(later ? [later] : []),
      ...(item.stuck && item.status !== 'done' ? [w.board.stuck] : []),
      ...(item.answer && !(item.answer.outcome === 'returned' && item.status === 'done') ? [item.answer.outcome === 'accepted' ? b.row.accepted : answerText(locale, m, item.answer)] : []),
      ...item.sharedWith.filter((party) => party !== seen?.party).map((party) => w.fill(b.row.seen, { party: w.own(party) })),
      ...(seen && !item.sharedWith.includes(seen.party) ? [w.fill(b.row.unseen, { party: w.own(seen.party) })] : []),
      ...(item.jiraKey ? [w.fill(b.row.jira, { key: w.own(item.jiraKey) })] : []),
    ];
    return (
      <ItemLine
        key={item.id}
        item={item}
        w={w}
        chosen={item.status === 'done'}
        pulled={group.id !== 'done' && (can.order || can.plan)}
        note={wide ? null : [item.epic ? w.own(item.epic.name) : null, release].filter(Boolean).join(' · ') || null}
        small={small}
        onOpen={() => onOpen(item.id)}
        onEstimate={can.estimate && item.status !== 'done' ? (points) => estimate(item, points) : undefined}
        end={
          <>
            {wide ? (
              <>
                <Words as="note" tone="mute" record={1} style={{ width: 210 }}>
                  {item.epic?.name ?? ''}
                </Words>
                <Words as="note" tone="mute" style={{ width: 104 }}>
                  {release ?? ''}
                </Words>
              </>
            ) : null}
            {layout === 'phone' ? null : (
              <View {...mark({ part: 'give' })} style={{ width: 60, alignItems: 'flex-end' }}>
                {item.owners.length ? <Owners names={item.owners} side={voices.side} said={w.names(item.owners)} /> : item.status === 'done' ? null : <EmptySeat item={item} w={w} onGive={onGive ? () => onGive(item) : undefined} />}
              </View>
            )}
            {ways.length ? (
              <View {...mark({ more: '', part: 'more' })} style={{ marginEnd: -2 }}>
                <Menu label={w.named(b.row.more, item.name)} groups={ways} button={(way) => <Tool icon={DotsThreeIcon} label={w.named(b.row.more, item.name)} {...way} />} />
              </View>
            ) : null}
          </>
        }
      />
    );
  };

  const typed = (
    <>
      <RefusedLines lines={lines} />
      {typing ? <TypedItems typed={lines} page={page} w={w} projectId={projectId} onClose={() => onTyping(false)} onWhole={onWhole} /> : null}
    </>
  );
  return (
    <View style={{ gap: 26 }}>
      <RowStyle hover={c.hover} />
      <CardStyle lifted={float} over={can.plan ? c.ink : 'transparent'} quiet={false} />
      {everything.length ? (
        <View style={{ gap: 16, paddingTop: 8 }}>
          <ReleaseBars
            label={m.agile.backlogViews.releases}
            w={w}
            of={open.map((r) => ({ ...r, ...r.forecast, items: everything.filter((i) => i.release?.id === r.id), href: `/plan/backlog/releases/${r.number}`, under: <UnderBar release={r} points={page.estimates === 'points'} w={w} /> }))}
          />
          {seen ? (
            <Words as="note" tone="mute">
              {w.fill(seen.all ? b.seen : b.seenMostly, { party: w.own(seen.party) })}
            </Words>
          ) : null}
        </View>
      ) : null}
      <View ref={setList} testID="backlog-list">
        {all.map((group) => {
          const folded = turned[group.id] ?? group.id === 'done';
          const { current, next } = groups;
          const way = !nav?.sprint ? null : group.id === 'current' && current ? { words: w.of(b.open, current.sprint), href: '/run/sprint' } : group.id === 'next' && next ? { words: w.of(b.plan, next.sprint), href: '/run/sprint/next' } : null;
          return (
            <View key={group.id} role="group" aria-label={group.name} {...(group.id === 'done' ? null : mark({ column: group.id }))}>
              <GroupHead
                id={group.id}
                name={group.name}
                note={group.items.length ? amountOf(w, group.items) : b.groups.none}
                folded={folded}
                onFold={group.items.length ? () => setTurned({ ...turned, [group.id]: !folded }) : undefined}
                end={
                  way ? (
                    <Act small onPress={() => router.push(way.href as Href)}>
                      {way.words}
                    </Act>
                  ) : null
                }
              />
              {/* A bug that somebody reports goes to the foot; what those who keep the order add, to the head. */}
              {group.id === 'none' && !bug ? typed : null}
              {group.items.length ? (
                <Unfolds open={!folded} style={{ paddingBottom: 18 }}>
                  <Some of={group.items} w={w}>
                    {row(group)}
                  </Some>
                </Unfolds>
              ) : null}
              {group.id === 'none' && bug ? typed : null}
            </View>
          );
        })}
        {adds && !typing && everything.length > 12 ? (
          <Acts>
            <Act onPress={() => onTyping(true)}>{bug ? b.addBug : b.add}</Act>
          </Acts>
        ) : null}
      </View>
    </View>
  );
}

/** Whose it is: their faces, with the names heard. */
function Owners({ names, side, said }: { names: readonly string[]; side: (name: string) => Side; said: string }) {
  return (
    <View role="img" aria-label={said} style={{ flexDirection: 'row', gap: 4 }}>
      {names.slice(0, 2).map((name) => (
        <Face key={name} initials={initialsOf(name)} side={side(name)} size="small" />
      ))}
    </View>
  );
}
