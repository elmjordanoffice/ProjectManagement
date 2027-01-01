/**
 * The board, one for a sprint and for work in flow (docs/ui/pages/workbench.md section 3): what hasn't started stands thin
 * when there is nothing in it, what moves is in cards, and what is done in quiet rows under the box that waits for its
 * answer. A card is moved by its menu or pulled to a column; a full column asks first and is never refused.
 */
import { useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { corners } from '@almodeer/tokens';
import { Ground } from '../kit/Ground';
import { useLook } from '../kit/look';
import { Act, Acts, Menu } from '../kit/parts';
import { Words } from '../kit/Words';
import { useFootRoom } from '../kit/Workbench';
import { mark } from '../schedule/mark';
import { CardStyle } from '../tasks/CardStyle';
import { LEVEL, MoveButton } from '../tasks/pieces';
import { useCardDrag } from '../tasks/useCardDrag';
import { Measured } from '../ui/Measured';
import { web } from '../ui/web';
import { AcceptBox, AgeOf, EmptySeat, NameOf, OwnersOf, SaidOf, SizeRow } from './pieces';
import type { BoardItem, Column, Work } from './useWork';

/** A column shows this many before it asks. */
const LONG = 20;
/** Room round the board, so that no card's shadow is cut at its edge. */
const AIR = 16;
const GAP = 24;
const THIN = 118;
/** The least a column can be and still hold a card's words. */
const LEAST = 210;

export function BoardView({ page, before, after }: { page: Work; /** What stands over the board: the sprint's goal. */ before?: ReactNode; after?: ReactNode }) {
  const { w, phone, columns, shown, items, move } = page;
  const { touch, float, c, layout, scale } = useLook();
  const foot = useFootRoom();
  const [area, setArea] = useState<ComponentRef<typeof View> | null>(null);
  const [width, setWidth] = useState(0);
  useCardDrag<string>(area, (id, to) => {
    const item = items.find((i) => i.id === id);
    const column = columns.find((x) => x.id === to);
    if (item && column) move(item, column);
  });
  const style = <CardStyle lifted={float} over={c.ink} quiet={!touch} />;
  if (phone)
    return (
      <View ref={setArea} style={{ paddingTop: 10, gap: 16 }}>
        {style}
        {before}
        {shown ? (
          <View style={{ gap: 12 }}>
            <Held w={w} column={shown} />
            <InColumn page={page} column={shown} />
          </View>
        ) : null}
        {after ? <View style={{ marginTop: 16 }}>{after}</View> : null}
      </View>
    );
  const thin = (column: Column) => !column.items.length && column.category === 'not_started';
  const wide = columns.filter((x) => !thin(x)).length;
  const across = layout === 'desktop' && (!width || (width - (columns.length - wide) * (THIN + GAP) - (wide - 1) * GAP) / wide >= LEAST * Math.min(1.5, scale));
  const start = columns.filter((x) => x.category !== 'done' && !thin(x));
  const end = columns.filter((x) => x.category === 'done');
  return (
    <ScrollView style={{ flex: 1, marginHorizontal: -AIR }} contentContainerStyle={{ paddingHorizontal: AIR, paddingTop: 4, paddingBottom: 40 + foot, gap: 28 }}>
      {style}
      <View>
        {before}
        <Measured onSize={(size) => setWidth(size.width)}>
          <View ref={setArea} role="group" aria-label={w.board.label} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: GAP }}>
            {across ? (
              columns.map((column) => <InBoard key={column.id} page={page} column={column} thin={thin(column)} style={thin(column) ? { width: THIN * Math.min(scale, 1.4) } : { flex: 1, minWidth: 0 }} />)
            ) : (
              <>
                {start.length ? (
                  <View style={{ flex: 1, minWidth: 0, gap: 20 }}>
                    {start.map((column) => (
                      <InBoard key={column.id} page={page} column={column} />
                    ))}
                  </View>
                ) : null}
                <View style={{ flex: 1, minWidth: 0, gap: 20 }}>
                  {end.map((column) => (
                    <InBoard key={column.id} page={page} column={column} />
                  ))}
                </View>
              </>
            )}
          </View>
        </Measured>
      </View>
      {after}
    </ScrollView>
  );
}

/** How much a column holds against its limit, where it has one: beside its name, or on a phone over its cards, since the switch only counts them. */
function Held({ w, column: { count, limit } }: { w: Work['w']; column: Column }) {
  if (limit === null) return null;
  const over = count > limit;
  return (
    <Words as="note" tone={over ? 'riskInk' : 'mute'} weight={over ? '600' : '400'} piece>
      {w.held(count, limit)}
    </Words>
  );
}

function InBoard({ page, column, thin = false, style }: { page: Work; column: Column; thin?: boolean; style?: object }) {
  const { c } = useLook();
  const { w, flow, board, setOpen } = page;
  const { limit, count } = column;
  const done = column.category === 'done';
  // A flow without any limit is asked once for its first, where the work is; the rest are set with it.
  const unlimited = page.columns.some((x) => x.limit !== null) ? undefined : page.columns.find((x) => x.category === 'in_progress');
  return (
    <View role="region" aria-label={w.column(column)} {...mark({ column: column.id })} style={[style, { minHeight: 160 }]}>
      <View style={[{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', columnGap: 8, minHeight: 48, backgroundColor: c.paper }, web({ position: 'sticky', top: -4, zIndex: 3 })]}>
        <Words weight={thin ? '500' : '600'} tone={thin ? 'mute' : 'ink'} heading={2} balance={false} style={{ flexShrink: 1 }}>
          {w.column(column)}
        </Words>
        {limit !== null ? (
          <Held w={w} column={column} />
        ) : thin ? null : (
          <Words as="note" tone="mute" figures>
            {String(flow && done ? column.items.length : count)}
          </Words>
        )}
        {done && board.definitionOfDone.length ? (
          <View style={{ marginStart: 'auto' }}>
            <Act small landing="means" onPress={() => setOpen({ kind: 'means' })}>
              {w.board.means}
            </Act>
          </View>
        ) : flow && column === unlimited && board.can.columns ? (
          <View style={{ marginStart: 'auto' }}>
            <Act small landing="columns" onPress={() => setOpen({ kind: 'columns' })}>
              {w.board.limit}
            </Act>
          </View>
        ) : null}
      </View>
      <InColumn page={page} column={column} />
    </View>
  );
}

function InColumn({ page, column }: { page: Work; column: Column }) {
  const { w, flow, phone, board, setOpen } = page;
  const [all, setAll] = useState(false);
  const done = column.category === 'done';
  const shown = all ? column.items : column.items.slice(0, LONG);
  const left = column.items.length - LONG;
  return (
    <View style={{ gap: done ? 0 : 12 }}>
      {done ? <AcceptBox page={page} column={!phone} /> : null}
      {done && flow && column.items.length ? (
        <Words as="note" tone="mute" style={{ paddingTop: page.waiting.length ? 14 : 0, paddingBottom: 4 }}>
          {w.board.doneLately}
        </Words>
      ) : null}
      {column.items.length ? (
        <View role="list" aria-label={w.column(column)} style={done ? { marginTop: page.waiting.length && !flow ? 6 : 0 } : { gap: 12 }}>
          {shown.map((item, i) => (done ? <DoneRow key={item.id} page={page} item={item} first={i === 0} /> : <Card key={item.id} page={page} item={item} />))}
        </View>
      ) : (
        <Words as="note" tone="mute">
          {w.board.empty[column.category]}
        </Words>
      )}
      {left > 0 ? (
        <Acts>
          <Act small onPress={() => setAll(!all)}>
            {all ? w.board.fewer : w.count(w.board.more, left)}
          </Act>
        </Acts>
      ) : null}
      {done && phone && board.definitionOfDone.length ? (
        <Acts>
          <Act small landing="means" onPress={() => setOpen({ kind: 'means' })}>
            {w.board.means}
          </Act>
        </Acts>
      ) : null}
    </View>
  );
}

function Card({ page, item }: { page: Work; item: BoardItem }) {
  const { lift } = useLook();
  const { w, flow } = page;
  const returned = item.answer?.outcome === 'returned' ? item.answer.reason : null;
  return (
    <Ground of="raised" role="listitem" {...mark(item.movable ? { card: item.id } : { card: '' })} style={{ borderRadius: corners.card, boxShadow: lift, paddingTop: 14, paddingHorizontal: 16, paddingBottom: 12, gap: 8 }}>
      <View style={[LEVEL, { paddingEnd: item.movable ? 32 : 0, gap: 8 }]}>
        <SizeRow item={item} w={w} flow={flow} />
        <NameOf item={item} page={page} large />
      </View>
      {returned ? (
        <Words as="note" tone="riskInk">
          {w.fill(w.board.returned, { reason: w.own(returned) })}
        </Words>
      ) : null}
      <View style={[LEVEL, { minHeight: 32, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', columnGap: 12, rowGap: 6 }]}>
        {item.owners.length ? <OwnersOf names={item.owners} page={page} /> : <EmptySeat item={item} w={page.w} onGive={page.gives ? () => page.setOpen({ kind: 'give', item }) : undefined} />}
        <View style={{ flexShrink: 1, marginStart: 'auto', flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', columnGap: 14 }}>
          <SaidOf item={item} page={page} />
          <AgeOf item={item} page={page} />
        </View>
      </View>
      {item.movable ? (
        <View style={{ position: 'absolute', top: 4, end: 4, zIndex: 2 }}>
          <MoveMenu page={page} item={item} />
        </View>
      ) : null}
    </Ground>
  );
}

/** What is done: no card, a line between one and the next. */
function DoneRow({ page, item, first }: { page: Work; item: BoardItem; first: boolean }) {
  const { c } = useLook();
  const { w, flow } = page;
  const accepted = item.answer?.outcome === 'accepted';
  return (
    <View role="listitem" {...(item.movable ? mark({ card: item.id, flat: '' }) : {})} style={{ borderTopWidth: first ? 0 : 1, borderColor: c.hair, paddingVertical: 10, gap: 4 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, paddingEnd: item.movable ? 44 : 0 }}>
        <SizeRow item={item} w={w} flow={flow} />
        {accepted ? (
          <Words as="small" tone="mute" piece>
            {w.board.accepted}
          </Words>
        ) : null}
      </View>
      <View style={[LEVEL, { paddingEnd: item.movable ? 44 : 0 }]}>
        <NameOf item={item} page={page} />
      </View>
      {item.movable ? (
        <View style={{ position: 'absolute', top: 2, end: -6, zIndex: 2 }}>
          <MoveMenu page={page} item={item} />
        </View>
      ) : null}
    </View>
  );
}

/** Where an item can go, one of the columns by its name; the one it stands in is ticked. */
function MoveMenu({ page, item }: { page: Work; item: BoardItem }) {
  const { w, columns, move } = page;
  const { touch } = useLook();
  const label = w.named(w.board.move, item.name);
  return (
    <Menu
      label={label}
      button={({ opens, onPress }) => <MoveButton id={item.id} label={label} open={opens.open} size={touch ? 44 : 40} onPress={onPress} />}
      groups={[
        columns.map((column) => ({
          words: w.column(column),
          on: column.id === item.columnId,
          onPress: () => move(item, column),
        })),
      ]}
    />
  );
}
