/** The parts an item is drawn with on the board, in the lists and in the stand-up. */
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { countPhrase } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Face, Stone } from '../drawings/marks';
import { Ground } from '../kit/Ground';
import { useLook } from '../kit/look';
import { Act } from '../kit/parts';
import { usePlace } from '../kit/parts/landing';
import { Target, type TargetNode } from '../kit/Target';
import { Words } from '../kit/Words';
import { LEVEL } from '../tasks/pieces';
import { initialsOf, Tooltip } from '../ui';
import { Icon } from '../ui/Icon';
import { ArrowClockwiseIcon, PlusIcon } from '../ui/icons';
import { Bricks } from './Bricks';
import { LARGE } from './Points';
import type { BoardItem, Item, Work } from './useWork';

type Sized = Pick<Item, 'estimate' | 'status' | 'kind' | 'carriedFrom' | 'addedOn'>;

/** Where it came from, in small words: another sprint, or a day after this one had started. */
export function Kept({ item, w, flow = false, on }: { item: Pick<Sized, 'kind' | 'carriedFrom' | 'addedOn'>; w: Work['w']; /** Work in flow is made of tasks, so there a task isn't said to be one. */ flow?: boolean; /** The past sprint whose page it stands on: what was moved out of that one, or of a later one, didn't come from there. */ on?: number }) {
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
      {item.kind === 'story' || (flow && item.kind === 'task') ? null : words(w.kinds[item.kind])}
      {item.carriedFrom === null || (on !== undefined && item.carriedFrom >= on) ? null : words(w.of(w.board.from, { number: item.carriedFrom, name: null }), <Icon icon={ArrowClockwiseIcon} weight="bold" directional size={12} color={c.mute} />)}
      {item.addedOn ? words(w.fill(w.board.added, { date: w.day(item.addedOn) }), <Icon icon={PlusIcon} weight="bold" size={11} color={c.mute} />) : null}
    </>
  );
}

/** Its points as bricks with their figure, and where it came from. In flow an item needs no estimate, so only one that has it says it. */
export function SizeRow({ item, w, kept = true, flow = false, on }: { item: Sized; w: Work['w']; kept?: boolean; flow?: boolean; on?: number }) {
  if (flow && item.estimate === null && item.kind !== 'bug') return null;
  return (
    <View style={{ flexShrink: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', columnGap: 10, rowGap: 2, minHeight: 20 }}>
      <Bricks points={item.estimate} done={item.status === 'done'} />
      {flow && item.estimate === null ? null : (
        <Words as="small" tone="mute" piece>
          {item.estimate === null ? w.board.noEstimate : w.size('points', item.estimate)}
        </Words>
      )}
      {kept ? <Kept item={item} w={w} flow={flow} on={on} /> : null}
    </View>
  );
}

/** Who has it, their faces beside their names, or the place nobody has yet. */
export function OwnersOf({ names, page, small = false }: { names: readonly string[]; page: Pick<Work, 'w' | 'voices'>; small?: boolean }) {
  const { w, voices } = page;
  const { scale } = useLook();
  const said = names.length ? w.names(names) : w.board.nobody;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, minWidth: 0 }}>
      <View aria-hidden style={{ flexDirection: 'row', gap: 4 }}>
        {names.length ? names.slice(0, 2).map((name) => <Face key={name} initials={initialsOf(name)} side={voices.side(name)} size="small" />) : <Face size="small" />}
      </View>
      <Words as={small ? 'small' : 'note'} tone={names.length ? 'ink' : 'mute'} style={{ flexShrink: 1 }}>
        {/* A long name is wider than a card once the letters are large, so there it takes a second line. */}
        {scale >= LARGE ? said.replaceAll('\u00a0', ' ') : said}
      </Words>
    </View>
  );
}

const SEAT = 32;

/** The place of an item nobody has: an empty circle, and who runs the plan presses it to give the item to someone. */
export function EmptySeat({ item, w, onGive }: { item: Pick<BoardItem, 'id' | 'name'>; w: Work['w']; /** For who may give it to someone. */ onGive?: (() => void) | undefined }) {
  const { c, touch } = useLook();
  const place = usePlace<TargetNode>(onGive ? `give:${item.id}` : undefined);
  const circle = (ink: string, plus: boolean) => (
    <View style={{ width: SEAT, height: SEAT, borderRadius: SEAT / 2, borderWidth: 1.5, borderStyle: 'dashed', borderColor: ink, alignItems: 'center', justifyContent: 'center' }}>{plus ? <Icon icon={PlusIcon} weight="bold" size={13} color={ink} /> : null}</View>
  );
  if (!onGive)
    return (
      <View role="img" aria-label={w.board.nobody}>
        {circle(c.planned, false)}
      </View>
    );
  const room = ((touch ? 44 : SEAT) - SEAT) / 2;
  return (
    <View style={{ zIndex: 2, margin: -room }}>
      <Target ref={place} to={{ onPress: onGive }} aria-label={`${w.give.go}: ${item.name}`} style={{ padding: room }}>
        {({ hovered, named }) => (
          <>
            {circle(hovered ? c.ink : c.control, true)}
            <Tooltip label={w.give.go} show={named} />
          </>
        )}
      </Target>
    </View>
  );
}

/** How long it has been in progress, said once that is longer than usual, and marked past the age by which most were done, with why. */
export function AgeOf({ item, page }: { item: Pick<BoardItem, 'id'>; page: Pick<Work, 'w' | 'ages'> }) {
  const { locale } = useLook();
  const { w, ages } = page;
  const age = ages?.items.find((i) => i.itemId === item.id);
  if (!age || !ages || ages.usual === null || age.days <= ages.usual) return null;
  const days = countPhrase(locale, 'workingDays', age.days);
  if (!age.olderThanMost)
    return (
      <Words as="note" tone="mute" piece>
        {days}
      </Words>
    );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, flexShrink: 1 }}>
      <Stone state="risk" />
      <Words as="note" tone="riskInk" weight="600" balance style={{ flexShrink: 1 }}>
        {w.fill(w.board.old, { days })}
      </Words>
    </View>
  );
}

/** What its owner last said of it, or that it is stuck, which was said today. */
export function SaidOf({ item, page }: { item: Pick<Item, 'id' | 'stuck' | 'status'>; page: Pick<Work, 'w' | 'voices'> }) {
  const { scale } = useLook();
  const said = item.status === 'done' ? null : item.stuck ? ({ state: 'risk', words: page.w.board.stuck } as const) : page.voices.said(item.id);
  if (!said) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, flexShrink: 1 }}>
      <Stone state={said.state} />
      <Words as="note" weight={item.stuck ? '600' : '400'} piece={scale < 1.6} style={{ flexShrink: 1 }}>
        {said.words}
      </Words>
    </View>
  );
}

/** An item's name, which opens it: the whole of what it stands in is pressed. */
export function NameOf({ item, page, large = false }: { item: Pick<Item, 'id' | 'name'>; page: Pick<Work, 'openItem'>; large?: boolean }) {
  const place = usePlace<TargetNode>(`item:${item.id}`);
  return (
    <Target ref={place} to={{ onPress: () => page.openItem(item.id) }} style={[LEVEL, { minWidth: 0, maxWidth: '100%', minHeight: 24, justifyContent: 'center' }]}>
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
export function AcceptBox({ page, column = false }: { page: Work; /** It stands in a column, so its act goes under its words. */ column?: boolean }) {
  const { layout, scale } = useLook();
  const { w, waiting, board, setOpen } = page;
  const { productOwner, can } = board.acceptance;
  if (!waiting.length) return null;
  const me = can === 'answer';
  const names = page.names && !productOwner;
  // Two acts leave the words no room on a phone, and larger text leaves them none beside one.
  const low = column || scale >= 1.4 || (layout === 'phone' && can !== null && names);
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
      {can || names ? (
        <View style={[{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 }, low ? { width: '100%', paddingStart: 44 } : null]}>
          {names ? (
            <Act small landing="owner" onPress={() => setOpen({ kind: 'owner' })}>
              {w.waiting.name}
            </Act>
          ) : null}
          {can ? (
            <Act small landing="answers" onPress={() => setOpen({ kind: 'answers' })}>
              {me || !productOwner ? w.waiting.answer : w.first(w.waiting.record, productOwner.name)}
            </Act>
          ) : null}
        </View>
      ) : null}
    </Ground>
  );
}

/** That work in a column is stuck, beside its name on a phone, where one column is seen at a time. */
export function stuckIn(w: Work['w'], column: { items: readonly Pick<Item, 'stuck' | 'status'>[] }): string | undefined {
  const count = column.items.filter((i) => i.stuck && i.status !== 'done').length;
  return count ? w.count(w.board.stuckIn, count) : undefined;
}

/** What a sprint is for, under its own name: a sentence alone at the head of a page would say nothing of what it is. */
export function Goal({ children, w, small = false }: { children: string; w: Work['w']; /** In a workbench's own line. */ small?: boolean }) {
  return (
    <View style={{ flexShrink: 1, minWidth: 0 }}>
      <Words as={small ? 'small' : 'note'} tone="mute">
        {w.goal}
      </Words>
      <Words as={small ? 'note' : 'body'} record="whole" weight="400" balance={false}>
        {children}
      </Words>
    </View>
  );
}

/** A part of a panel under its own small heading, with what can be done about all of it at its end. */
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
