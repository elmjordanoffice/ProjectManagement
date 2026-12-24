/** The parts an item is drawn with on the board, in the lists and in the stand-up. */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { corners } from '@almodeer/tokens';
import { Face, Stone } from '../drawings/marks';
import { Ground } from '../kit/Ground';
import { useLook } from '../kit/look';
import { Act } from '../kit/parts';
import { usePlace } from '../kit/parts/landing';
import { Target, type TargetNode } from '../kit/Target';
import { Words } from '../kit/Words';
import { LEVEL } from '../tasks/pieces';
import { initialsOf } from '../ui';
import { Icon } from '../ui/Icon';
import { ArrowClockwiseIcon, PlusIcon } from '../ui/icons';
import { Bricks } from './Bricks';
import type { Item, Work } from './useWork';

type Sized = Pick<Item, 'estimate' | 'status' | 'kind' | 'carriedFrom' | 'addedOn'>;

/** Where it came from, in small words: another sprint, or a day after this one had started. */
export function Kept({ item, w }: { item: Pick<Sized, 'kind' | 'carriedFrom' | 'addedOn'>; w: Work['w'] }) {
  const { c } = useLook();
  const words = (text: string, icon?: ReactNode) => (
    <View key={text} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      {icon}
      <Words as="small" tone="mute" piece>
        {text}
      </Words>
    </View>
  );
  return (
    <>
      {item.kind === 'story' ? null : words(w.kinds[item.kind])}
      {item.carriedFrom === null ? null : words(w.of(w.board.from, { number: item.carriedFrom, name: null }), <Icon icon={ArrowClockwiseIcon} weight="bold" directional size={12} color={c.mute} />)}
      {item.addedOn ? words(w.fill(w.board.added, { date: w.day(item.addedOn) }), <Icon icon={PlusIcon} weight="bold" size={11} color={c.mute} />) : null}
    </>
  );
}

/** Its points as bricks with their figure, and where it came from. */
export function SizeRow({ item, w, kept = true }: { item: Sized; w: Work['w']; kept?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 2, minHeight: 20 }}>
      <Bricks points={item.estimate} done={item.status === 'done'} />
      <Words as="small" tone="mute" piece>
        {item.estimate === null ? w.board.noEstimate : w.size('points', item.estimate)}
      </Words>
      {kept ? <Kept item={item} w={w} /> : null}
    </View>
  );
}

/** Who has it, their faces beside their names, or the place nobody has yet. */
export function OwnersOf({ names, page, small = false }: { names: readonly string[]; page: Pick<Work, 'w' | 'voices'>; small?: boolean }) {
  const { w, voices } = page;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, minWidth: 0 }}>
      <View aria-hidden style={{ flexDirection: 'row', gap: 4 }}>
        {names.length ? names.slice(0, 2).map((name) => <Face key={name} initials={initialsOf(name)} side={voices.side(name)} size="small" />) : <Face size="small" />}
      </View>
      <Words as={small ? 'small' : 'note'} tone={names.length ? 'ink' : 'mute'} style={{ flexShrink: 1 }}>
        {names.length ? w.names(names) : w.board.nobody}
      </Words>
    </View>
  );
}

/** What its owner last said of it, or that it is stuck, which was said today. */
export function SaidOf({ item, page }: { item: Pick<Item, 'id' | 'stuck' | 'status'>; page: Pick<Work, 'w' | 'voices'> }) {
  const said = item.status === 'done' ? null : item.stuck ? ({ state: 'risk', words: page.w.board.stuck } as const) : page.voices.said(item.id);
  if (!said) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
      <Stone state={said.state} />
      <Words as="note" weight={item.stuck ? '600' : '400'} piece>
        {said.words}
      </Words>
    </View>
  );
}

/** An item's name, which opens it: the whole of what it stands in is pressed. */
export function NameOf({ item, page, large = false }: { item: Pick<Item, 'id' | 'name'>; page: Pick<Work, 'openItem'>; large?: boolean }) {
  const place = usePlace<TargetNode>(`item:${item.id}`);
  return (
    <Target ref={place} to={{ onPress: () => page.openItem(item.id) }} style={[LEVEL, { minWidth: 0, minHeight: 24, justifyContent: 'center' }]}>
      {({ hovered }) => (
        <>
          <Words as={large ? 'body' : 'note'} record="whole" weight="500" tight style={hovered ? { textDecorationLine: 'underline' } : null}>
            {item.name}
          </Words>
          <View style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, zIndex: 1 }} />
        </>
      )}
    </Target>
  );
}

/** Finished work whose answer hasn't come: how many, whose it is, and the way to give or to write down that answer. */
export function AcceptBox({ page, low = false }: { page: Work; /** It stands in a column, so its act goes under its words. */ low?: boolean }) {
  const { w, waiting, board, setOpen } = page;
  const { productOwner, can } = board.acceptance;
  if (!waiting.length) return null;
  const me = can === 'answer';
  return (
    <Ground of="quiet" style={{ borderRadius: corners.field, paddingVertical: 12, paddingHorizontal: 14, flexDirection: 'row', flexWrap: low ? 'wrap' : 'nowrap', alignItems: 'center', columnGap: 12, rowGap: 4 }}>
      <Face {...(productOwner ? { initials: initialsOf(productOwner.name), side: page.voices.side(productOwner.name) } : {})} size="small" />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Words as="note" weight="600" heading={3} balance={false}>
          {w.count(w.waiting.title, waiting.length)}
        </Words>
        <Words as="note" tone="mute">
          {productOwner ? (me ? w.waiting.you : w.person(w.waiting.who, productOwner.name)) : w.waiting.nobody}
        </Words>
      </View>
      {can ? (
        <View style={low ? { width: '100%', paddingStart: 44 } : null}>
          <Act small landing="answers" onPress={() => setOpen({ kind: 'answers' })}>
            {me || !productOwner ? w.waiting.answer : w.first(w.waiting.record, productOwner.name)}
          </Act>
        </View>
      ) : null}
    </Ground>
  );
}
