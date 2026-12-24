import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { corners, movement } from '@almodeer/tokens';
import { Act, Acts, edge, Target, useLook, useScroller, Words } from '../kit';
import type { Follow } from '../kit/frame/room';
import { useTRPC, useTRPCClient } from '../lib/trpc';
import { Icon } from '../ui/Icon';
import { ArrowDownIcon } from '../ui/icons';
import { isWeb, web } from '../ui/web';
import { Card } from './Card';
import type { Channel } from './data';
import { levels, opensAt, rowsOf, type Row } from './hold';
import { Message, UnsentMessage } from './Message';
import { outbox, useOutbox, useOutboxPlace } from './outbox';
import { useTalk } from './talk';

/** The column of cards beside the messages, and what parts the two. */
export const CARDS = 339;
export const APART = 24;
/** Between a card and the next. */
const CARD_GAP = 16;
/** What stays over a message that was gone to. */
const OVER = 40;
/** This near its foot, the page is being read at its newest end. */
const NEAR = 80;
/** This near its top, older messages are read. */
const EARLY = 600;
/** How far a lit message's ground reaches past its words, on both sides. */
export const LEAN = 14;

type Node = ComponentRef<typeof View>;

/** Where each message stands in what scrolls. A browser is asked; the apps say it themselves as they lay it out. */
function usePlaces() {
  const nodes = useRef(new Map<string, Node>());
  const said = useRef(new Map<string, number>());
  const content = useRef<Node>(null);
  const places = useRef(new Map<string, (node: Node | null) => void>());
  const place = useCallback((id: string) => {
    const known = places.current.get(id) ?? ((node: Node | null) => void (node ? nodes.current.set(id, node) : nodes.current.delete(id)));
    places.current.set(id, known);
    return known;
  }, []);
  const topOf = useCallback((id: string): number | null => {
    if (!isWeb) return said.current.get(id) ?? null;
    const [node, whole] = [nodes.current.get(id), content.current] as unknown as [HTMLElement | undefined, HTMLElement | null];
    return node && whole ? node.getBoundingClientRect().top - whole.getBoundingClientRect().top : null;
  }, []);
  /** The first message that begins under `y`. */
  const firstUnder = useCallback((y: number): string | null => [...nodes.current.keys()].map((id) => ({ id, top: topOf(id) ?? -1 })).filter(({ top }) => top >= y).sort((a, b) => a.top - b.top)[0]?.id ?? null, [topOf]);
  const laid = useCallback((id: string) => (e: LayoutChangeEvent) => void said.current.set(id, e.nativeEvent.layout.y), []);
  const focus = useCallback((id: string) => {
    if (isWeb) (nodes.current.get(id) as unknown as HTMLElement | undefined)?.focus({ preventScroll: true });
  }, []);
  return { content, place, topOf, firstUnder, laid, focus };
}

export interface StreamHandle {
  /** Goes to a message that is held. */
  bring: (id: string, soft: boolean) => void;
}

/** The messages, the oldest first, with what waits to be recorded level with the words it came from. */
export function Stream({ channel, handle, head, cover, follow }: { channel: Channel; handle: { current: StreamHandle | null }; /** The page's own head, where there is no room to keep it in sight. */ head: ReactNode; /** How much of its top something stands over. */ cover: number; /** Told what scrolls. */ follow: Follow }) {
  const { c, still } = useLook();
  const { w, held, projectId, waiting, beside } = useTalk();
  const client = useTRPCClient();
  const trpc = useTRPC();
  const qc = useQueryClient();
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const rows = useMemo(() => rowsOf(held, opened), [held, opened]);
  const known = useMemo(() => new Set(rows.flatMap((r) => (r.kind === 'message' ? [r.said.id] : []))), [rows]);
  const outgoing = useOutboxPlace();
  const sent = useOutbox(outgoing);
  const unsent = sent.filter((one) => !known.has(one.id));
  // One whose answer was lost may have arrived all the same: it is a message like any other from now on.
  useEffect(() => sent.forEach((one) => known.has(one.id) && outbox.take(outgoing, one.id)), [sent, known, outgoing]);
  const { content, place, topOf, firstUnder, laid, focus } = usePlaces();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const scroller = useScroller(
    useCallback(
      (node: ComponentRef<typeof ScrollView> | null) => {
        scroll.current = node;
        follow(node);
      },
      [follow],
    ),
  );
  /** What the reader has before them: how far down, whether that is the newest end, and the first message that begins there. */
  const at = useRef({ y: 0, whole: 0, view: 0, near: true, on: null as { id: string; top: number } | null });
  const over = useRef(0);
  const [below, setBelow] = useState(false);
  const [tall, setTall] = useState(0);
  const { hasOlder, hasNewer } = held;
  const { further, more, earlier } = channel;

  const box = useCallback(() => (isWeb ? (scroll.current?.getScrollableNode() as HTMLElement | undefined) : undefined), []);
  /** The head's height, where the head goes with the messages. */
  const ahead = useCallback(() => {
    const [node, whole] = [box(), content.current as unknown as HTMLElement | null];
    return node && whole ? whole.getBoundingClientRect().top - node.getBoundingClientRect().top + node.scrollTop : over.current;
  }, [box, content]);
  const look = useCallback(() => {
    const node = box();
    if (!node) return;
    const { scrollTop: y, scrollHeight: whole, clientHeight: view } = node;
    const id = firstUnder(y - ahead());
    at.current = { y, whole, view, near: whole - y - view < NEAR, on: id === null ? null : { id, top: ahead() + (topOf(id) ?? 0) } };
  }, [box, firstUnder, topOf, ahead]);
  const move = useCallback(
    (y: number | null, soft: boolean) => {
      if (y === null) scroll.current?.scrollToEnd({ animated: soft });
      else scroll.current?.scrollTo({ y: Math.max(0, y), animated: soft });
      if (!soft) look();
    },
    [look],
  );
  const bring = useCallback(
    (id: string, soft: boolean) => {
      const top = topOf(id);
      if (top === null) return;
      move(ahead() + top - OVER - cover, soft && !still);
      focus(id);
    },
    [topOf, move, ahead, focus, still, cover],
  );
  useLayoutEffect(() => {
    handle.current = { bring };
    return () => {
      handle.current = null;
    };
  }, [handle, bring]);

  // It opens where the reader left off, at the message its address names, or at the newest. From then on what is being read
  // keeps its place, whatever comes in over it: older messages, a card. Read at its newest end, it follows what comes in there.
  const begun = useRef(false);
  const count = held.messages.reduce((n, m) => n + 1 + m.replies.shown.length, 0);
  const was = useRef({ count, first: held.messages[0]?.id, unsent: unsent.length });
  const settle = useCallback(() => {
    if (!begun.current) {
      const start = opensAt(held);
      const top = start === null ? null : topOf(start);
      if (start !== null && top === null) return;
      begun.current = true;
      return move(top === null ? null : ahead() + top - OVER - cover, false);
    }
    const node = box();
    if (!node || (node.scrollHeight === at.current.whole && node.clientHeight === at.current.view)) return;
    const { near, on, y } = at.current;
    if (near && !held.hasNewer) return move(null, false);
    const top = on && topOf(on.id);
    if (on && top !== null) move(y + ahead() + top - on.top, false);
  }, [held, topOf, ahead, move, box, cover]);
  useLayoutEffect(() => {
    const before = was.current;
    was.current = { count, first: held.messages[0]?.id, unsent: unsent.length };
    // One's own is gone to from wherever it was written.
    if (unsent.length > before.unsent) return move(null, false);
    if (count > before.count && before.first === held.messages[0]?.id && !at.current.near && !held.hasNewer) setBelow(true);
    settle();
  });

  const read = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    if (isWeb) look();
    else at.current = { ...at.current, y: contentOffset.y, near: contentSize.height - contentOffset.y - layoutMeasurement.height < NEAR };
    const { near } = at.current;
    if (near && below) setBelow(false);
    if (more || !begun.current) return;
    if (contentOffset.y < EARLY && hasOlder) void further('older').catch(() => undefined);
    else if (near && hasNewer) void further('newer').catch(() => undefined);
    else if (near) reached();
  };

  // Where the reader left off is kept once they have the newest before them, for the line that says what is new next time.
  const kept = useRef(held.place ?? 0);
  const { lastNumber } = held;
  const channelId = held.channel.id;
  const reached = useCallback(() => {
    if (!channelId || hasNewer || lastNumber <= kept.current || (isWeb && document.visibilityState !== 'visible')) return;
    const from = kept.current;
    kept.current = lastNumber;
    client.conversation.keepPlace.mutate({ channelId, number: lastNumber }).then(
      // What was read here waits on their Today no more.
      () => qc.invalidateQueries(trpc.conversation.marks.pathFilter()),
      () => {
        kept.current = from;
      },
    );
  }, [client, qc, trpc, channelId, hasNewer, lastNumber]);
  useEffect(() => {
    if (begun.current && at.current.near) reached();
  }, [reached, tall]);

  const cards = beside ? (waiting?.cards ?? []) : [];
  const day = (i: number): string => rows.slice(0, i + 1).findLast((r): r is Extract<Row, { kind: 'day' }> => r.kind === 'day')?.day ?? held.today;
  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      <ScrollView
        ref={scroller}
        role="log"
        aria-label={w.messages}
        {...(isWeb ? ({ tabIndex: 0 } as object) : null)}
        onScroll={read}
        scrollEventThrottle={32}
        maintainVisibleContentPosition={isWeb ? undefined : { minIndexForVisible: 1, autoscrollToTopThreshold: 0 }}
        onLayout={settle}
        onContentSizeChange={(_, height) => {
          setTall(height);
          settle();
        }}
        style={[{ flex: 1, marginHorizontal: -LEAN }, web({ overflowAnchor: 'none', scrollPaddingTop: cover ? cover + 16 : undefined })]}
        contentContainerStyle={{ flexGrow: 1, paddingTop: cover, paddingHorizontal: LEAN, paddingBottom: 24 }}
      >
        {head}
        <View ref={content} onLayout={(e) => void (over.current = e.nativeEvent.layout.y)} style={beside ? { flexDirection: 'row', gap: APART } : null}>
          <View style={beside ? { flex: 1, minWidth: 0 } : null}>
            {hasOlder ? (
              <Acts centred>
                <Act small onPress={() => void further('older').catch(() => undefined)}>
                  {w.conversation.showOlder}
                </Act>
              </Acts>
            ) : null}
            {rows.map((row, i) => (
              <View key={row.key} onLayout={isWeb || row.kind !== 'message' ? undefined : laid(row.said.id)}>
                {row.kind === 'day' ? (
                  <DayLine words={w.dayLine(row.day)} fresh={row.fresh ? w.conversation.newLine : null} first={i === 0} />
                ) : row.kind === 'fresh' ? (
                  <DayLine words={null} fresh={w.conversation.newLine} first={false} />
                ) : row.kind === 'earlier' ? (
                  <View style={{ paddingStart: 46 }}>
                    <Act
                      small
                      onPress={() => {
                        setOpened((o) => new Set([...o, row.to.id]));
                        const from = row.to.replies.shown[0]?.number;
                        if (from !== undefined && row.to.replies.shown.length < row.to.replies.count) void earlier(row.to.id, from).catch(() => undefined);
                      }}
                    >
                      {w.earlierReplies}
                    </Act>
                  </View>
                ) : (
                  <Message said={row.said} answers={row.answers} fresh={row.fresh} day={day(i)} place={place} />
                )}
              </View>
            ))}
            {hasNewer ? (
              <Acts centred>
                <Act small onPress={() => void further('newer').catch(() => undefined)}>
                  {w.conversation.showNewer}
                </Act>
              </Acts>
            ) : null}
            {unsent.map((one) => (
              <UnsentMessage key={one.id} one={one} name={held.readers.find((r) => r.personId === held.me.personId)?.name ?? ''} />
            ))}
          </View>
          {beside ? <Beside cards={cards} topOf={topOf} tall={tall} /> : null}
        </View>
      </ScrollView>
      {below ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', bottom: 16, start: 0, end: 0, alignItems: 'center' }}>
          <Target
            to={{ onPress: () => move(null, !still) }}
            gives
            style={[{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 18, borderRadius: corners.full, backgroundColor: c.raised, ...edge(c.control, 1) }, web({ transitionDuration: `${movement.quick}ms` })]}
          >
            <Words as="note" weight="600">
              {w.newMessages}
            </Words>
            <Icon icon={ArrowDownIcon} weight="bold" size={14} color={c.ink} />
          </Target>
        </View>
      ) : null}
    </View>
  );
}

/** A day's line over its messages; what is new begins under a line in ink with the word at its end. */
function DayLine({ words, fresh, first }: { words: string | null; fresh: string | null; first: boolean }) {
  const { c } = useLook();
  return (
    <View role={words ? undefined : 'separator'} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: first ? 8 : 18, marginBottom: 4 }}>
      {words ? (
        <Words as="note" tone={fresh ? 'ink' : 'mute'} weight={fresh ? '600' : '400'} heading={2} balance={false}>
          {words}
        </Words>
      ) : null}
      <View style={{ flex: 1, height: fresh ? 1.5 : 1, backgroundColor: fresh ? c.ink : c.hair }} />
      {fresh ? (
        <Words as="note" weight="600">
          {fresh}
        </Words>
      ) : null}
    </View>
  );
}

/** The cards in a column of their own, each level with its message, or as near under it as the one above lets it stand. */
function Beside({ cards, topOf, tall }: { cards: readonly Parameters<typeof Card>[0]['card'][]; topOf: (id: string) => number | null; tall: number }) {
  const { w } = useTalk();
  const [heights, setHeights] = useState<Record<string, number>>({});
  const [ats, setAts] = useState<Record<string, number>>({});
  useLayoutEffect(() => {
    const next = Object.fromEntries(cards.map((card) => [card.id, topOf(card.messageIds[0] ?? '') ?? 0]));
    setAts((was) => (cards.length === Object.keys(was).length && cards.every((card) => was[card.id] === next[card.id]) ? was : next));
  }, [cards, topOf, tall]);
  const { tops, foot } = levels(cards.map((card) => ({ id: card.id, at: ats[card.id] ?? 0, height: heights[card.id] ?? 0 })), CARD_GAP);
  return (
    <View role="complementary" aria-label={w.waiting} style={{ width: CARDS, minHeight: foot }}>
      {cards.map((card) => (
        <View
          key={card.id}
          onLayout={(e) => {
            const { height } = e.nativeEvent.layout;
            setHeights((was) => (was[card.id] === height ? was : { ...was, [card.id]: height }));
          }}
          style={{ position: 'absolute', top: tops[card.id], start: 0, end: 0, opacity: heights[card.id] ? 1 : 0 }}
        >
          <Card card={card} />
        </View>
      ))}
    </View>
  );
}
