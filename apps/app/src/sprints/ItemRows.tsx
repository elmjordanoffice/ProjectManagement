/** The rows of the backlog, on its own page and where a sprint is planned: a group that folds, and an item with its points in a square. */
import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { ESTIMATE_BUTTONS } from '@almodeer/domain';
import type { SprintPageWords } from '@almodeer/i18n';
import { edge } from '../kit/edge';
import { Heard } from '../kit/Heard';
import { useLook } from '../kit/look';
import { Act, Acts, Menu, Tool, useGrows } from '../kit/parts';
import type { MenuWay } from '../kit/parts/contract';
import { usePlace } from '../kit/parts/landing';
import { Target, type TargetNode } from '../kit/Target';
import { Words } from '../kit/Words';
import { mark } from '../schedule/mark';
import { Icon } from '../ui/Icon';
import { CaretDownIcon, CaretRightIcon, CheckIcon, PlusIcon } from '../ui/icons';
import { domProps, web } from '../ui/web';
import type { BacklogItem } from './data';
import { Kept } from './pieces';
import { estimateChipName } from './words';

/** How many of a group stand there before it asks. */
const LONG = 60;

/** A group's own line: it folds, says how much is in it, and stays at the head of the window while its rows go by. One that holds nothing is this line alone. */
export function GroupHead({ id, name, record = false, note, folded = false, onFold, end, under }: { id: string; name: string; /** A person gave it its name. */ record?: boolean; note?: ReactNode; folded?: boolean; /** Left out where it holds nothing to fold. */ onFold?: () => void; end?: ReactNode; /** What the line holds where it has no room beside its words. */ under?: ReactNode }) {
  const { c, layout, scale } = useLook();
  const place = usePlace<TargetNode>(`group:${id}`);
  const stays = layout !== 'phone' && scale < 1.6;
  const said = (hovered = false) => (
    <Words weight="600" record={record || undefined} tight style={[{ flexShrink: 1 }, hovered ? { textDecorationLine: 'underline' } : null]}>
      {name}
    </Words>
  );
  return (
    <View style={[{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', columnGap: 12, minHeight: 52, backgroundColor: c.paper, borderBottomWidth: 1, borderColor: c.planned }, stays ? web({ position: 'sticky', top: 0, zIndex: 3 }) : null]}>
      <View role="heading" aria-level={2} style={{ flexShrink: 1 }}>
        {onFold ? (
          <Target ref={place} to={{ onPress: onFold }} ring="inside" aria-expanded={!folded} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}>
            {({ hovered }) => (
              <>
                <Icon icon={folded ? CaretRightIcon : CaretDownIcon} weight="bold" directional={folded} size={12} color={c.mute} />
                {said(hovered)}
              </>
            )}
          </Target>
        ) : (
          said()
        )}
      </View>
      {typeof note === 'string' ? (
        <Words as="note" tone="mute" style={{ flexShrink: 1 }}>
          {note}
        </Words>
      ) : (
        note
      )}
      {end ? <View style={{ marginStart: 'auto' }}>{end}</View> : null}
      {under ? <View style={{ width: '100%', paddingTop: 4, paddingBottom: 14 }}>{under}</View> : null}
    </View>
  );
}

const SQUARE = 28;

/** The points in their square: solid once the item is chosen, dashed while it may still be done elsewhere, a dash of its own where nobody has estimated it. */
function PointSquare({ points, look = 'line', w }: { points: number | null; look?: 'line' | 'solid' | 'dashed'; w: SprintPageWords }) {
  const { c, scale } = useLook();
  const size = SQUARE * Math.min(1.6, scale);
  const solid = look === 'solid' && points !== null;
  return (
    <View
      aria-hidden
      style={[
        { minWidth: size, height: size, paddingHorizontal: 4, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
        solid ? { backgroundColor: c.ink } : look === 'dashed' ? { borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.planned } : edge(c.control),
      ]}
    >
      <Words as="note" weight="600" figures tone={solid ? 'paper' : points === null ? 'mute' : 'ink'}>
        {points === null ? '–' : w.n(points)}
      </Words>
    </View>
  );
}

/** An item's points where they can't be changed: the square to see, and in words for whoever hears the page. */
export function ItsPoints({ points, look, w }: { points: number | null; look?: 'line' | 'solid' | 'dashed'; w: SprintPageWords }) {
  return (
    <View>
      <Heard>{points === null ? w.board.noEstimate : w.size('points', points)}</Heard>
      <PointSquare points={points} look={look} w={w} />
    </View>
  );
}

/** The square as it is pressed: the team's usual numbers under it, any other in the item's own panel. */
function Estimated({ item, look, w, onEstimate, onOther }: { item: Shown; look: 'line' | 'solid'; w: SprintPageWords; onEstimate: (points: number | null) => void; onOther: () => void }) {
  const { c, locale } = useLook();
  const said = `${w.named(w.planning.estimate, item.name)}: ${item.estimate === null ? w.board.noEstimate : estimateChipName(locale, item.estimate)}`;
  const groups: MenuWay[][] = [
    ESTIMATE_BUTTONS.map((n) => ({ words: w.size('points', n), on: item.estimate === n, onPress: () => onEstimate(n) })),
    [
      { words: w.item.estimateOther, onPress: onOther },
      ...(item.estimate === null ? [] : [{ words: w.board.noEstimate, quiet: true, onPress: () => onEstimate(null) }]),
    ],
  ];
  return (
    <Menu
      label={said}
      groups={groups}
      button={({ opens, onPress }) => (
        <Target to={{ onPress }} aria-label={said} aria-expanded={opens.open} {...domProps({ 'aria-haspopup': 'menu' })} {...mark({ part: 'points' })} style={{ minWidth: 44, minHeight: 44, marginStart: -8, alignItems: 'center', justifyContent: 'center' }}>
          {({ hovered }) => (
            <View style={hovered || opens.open ? { borderRadius: 8, backgroundColor: c.hover } : null}>
              <PointSquare points={item.estimate} look={look} w={w} />
            </View>
          )}
        </Target>
      )}
    />
  );
}

type Shown = Pick<BacklogItem, 'id' | 'name' | 'estimate' | 'kind' | 'carriedFrom' | 'addedOn'>;

export interface ItemLineProps {
  item: Shown;
  w: SprintPageWords;
  /** Its points can be read by whoever reads it. */
  sized?: boolean;
  /** It is in the sprint that is being planned. */
  chosen?: boolean;
  onOpen: () => void;
  onEstimate?: ((points: number | null) => void) | undefined;
  /** Its other words, at its end where there is room and under its name where there isn't. */
  note?: string | null;
  /** It stands in a column beside something else, too narrow for them at its end. */
  narrow?: boolean;
  /** What stands under its name wherever it is: who sees it, what was answered. */
  small?: readonly string[];
  /** What stands at its end: the plus that chooses it, or its menu. */
  end?: ReactNode;
  /** It can be pulled by its whole face. */
  pulled?: boolean;
}

/** One item: its points, its name, which opens it, and what can be done with it here. */
export function ItemLine({ item, w, sized = true, chosen = false, onOpen, onEstimate, note, narrow = false, small = [], end, pulled = false }: ItemLineProps) {
  const { c, layout, scale } = useLook();
  const place = usePlace<TargetNode>(`item:${item.id}`);
  const wide = layout === 'desktop' && scale < 1.4 && !narrow;
  const look = chosen ? 'solid' : 'line';
  const from = <Kept item={item} w={w} />;
  const quiet = item.kind !== 'story' || item.carriedFrom !== null || !!item.addedOn;
  return (
    <View role="listitem" {...mark({ line: item.id, ...(pulled ? { card: item.id, flat: '' } : {}) })} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: wide ? 44 : 56, backgroundColor: c.paper, borderBottomWidth: 1, borderColor: c.hair }}>
      {onEstimate ? (
        <View style={{ marginEnd: -8 }}>
          <Estimated item={item} look={look} w={w} onEstimate={onEstimate} onOther={onOpen} />
        </View>
      ) : sized ? (
        <ItsPoints points={item.estimate} look={look} w={w} />
      ) : null}
      <Target ref={place} to={{ onPress: onOpen }} ring="inside" {...mark({ part: 'name' })} style={{ flex: 1, minWidth: 0, minHeight: 44, paddingVertical: 6, justifyContent: 'center', gap: 2 }}>
        {({ hovered }) => (
          <>
            <Words as="note" record weight="500" tight tone={chosen ? 'mute' : 'ink'} style={hovered ? { textDecorationLine: 'underline' } : null}>
              {item.name}
            </Words>
            {(wide || (!quiet && !note)) && !small.length ? null : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10 }}>
                {wide ? null : from}
                {[...(note && !wide ? [note] : []), ...small].map((words) => (
                  <Words key={words} as="small" tone="mute">
                    {words}
                  </Words>
                ))}
              </View>
            )}
          </>
        )}
      </Target>
      {wide && (quiet || note) ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 12, maxWidth: '42%' }}>
          {quiet ? <View style={{ flexDirection: 'row', gap: 10 }}>{from}</View> : null}
          {note ? (
            <Words as="note" tone="mute" record={1} align="end" style={{ flexShrink: 1 }}>
              {note}
            </Words>
          ) : null}
        </View>
      ) : null}
      {end}
    </View>
  );
}

/** A plus that puts it in, and the tick it becomes. */
export function Chooses({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) {
  return (
    <View {...mark({ more: '', part: 'add' })} style={{ marginEnd: -2 }}>
      <Tool icon={on ? CheckIcon : PlusIcon} label={label} on={on} onPress={onPress} />
    </View>
  );
}

/** The items a panel acts on: each may be left out of it, and put back. */
export function WhichItems({ items, without, onWithout, label, add, leave, w }: { items: readonly { id: string; name: string; estimate: number | null }[]; without: ReadonlySet<string>; onWithout: (without: ReadonlySet<string>) => void; label: string; add: string; leave: string; w: SprintPageWords }) {
  const { c } = useLook();
  return (
    <View role="list" aria-label={label}>
      {items.map(({ id, name, estimate }) => {
        const out = without.has(id);
        return (
          <View key={id} role="listitem" style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52, borderBottomWidth: 1, borderColor: c.hair }}>
            <ItsPoints points={estimate} w={w} />
            <Words as="note" weight="500" record="whole" tone={out ? 'mute' : 'ink'} style={{ flex: 1, minWidth: 0, paddingVertical: 8 }}>
              {name}
            </Words>
            {items.length > 1 ? <Chooses on={!out} label={w.named(out ? add : leave, name)} onPress={() => onWithout(new Set(out ? [...without].filter((x) => x !== id) : [...without, id]))} /> : null}
          </View>
        );
      })}
    </View>
  );
}

/** Many of a group: the first of them, and the rest once they are asked for. */
export function Some<T>({ of, w, children }: { of: readonly T[]; w: SprintPageWords; children: (item: T, index: number) => ReactNode }) {
  const [all, setAll] = useState(false);
  const grows = useGrows();
  const left = of.length - LONG;
  return (
    <>
      <View role="list">{(all ? of : of.slice(0, LONG)).map(children)}</View>
      {left > 0 ? (
        <Acts>
          <Act onPress={() => (all ? setAll(false) : grows(() => setAll(true)))}>{all ? w.board.fewer : w.count(w.board.more, left)}</Act>
        </Acts>
      ) : null}
    </>
  );
}
