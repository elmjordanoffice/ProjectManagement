import { useEffect, useId, useMemo, useRef, type ComponentRef } from 'react';
import { ScrollView, View } from 'react-native';
import { formatNumber, partsWords } from '@almodeer/i18n';
import { bandPad, corners, tilePlace, TILES_MOST, WIDE } from '@almodeer/tokens';
import { Stone } from '../../drawings/marks';
import { CaretLeftIcon } from '../../ui/icons';
import { domProps, isWeb, rowMark } from '../../ui/web';
import { PageArea, type Page } from '../Page';
import { slides } from '../frame/useAside';
import { FrameTop, useScroller } from '../frame/FrameTop';
import { useKeptClear } from '../frame/room';
import { Stuck, STUCK } from '../frame/Stuck';
import { useLook } from '../look';
import { PageGround } from '../PageGround';
import { useTiled } from '../tiles/look';
import { ToolTile } from '../tiles/Tile';
import { useHeadRoom } from '../tiles/TilePage';
import { useRealWidth } from '../tiles/useRealWidth';
import { Target, type TargetNode } from '../Target';
import { Words } from '../Words';
import type { Entry, OpenListProps } from './contract';
import { Round } from './Choosing';
import { FOLD, useFold } from './Fold';
import { land, putOn, usePlace } from './landing';
import { Under } from './Rows';
import { useTell } from './tell';

/** The list's width beside its entry, and where the page has less room. Under the least, each is a page. */
const LIST = { wide: 348, narrow: 232 };
const BESIDE = 640;

const keyOf = (id: string) => `entry:${id}`;

/** The entry that was open on the page just left. Where each has an address of its own, the list that takes its place is drawn anew. */
const left: { id: string | null } = { id: null };

/** A list that stays open beside one of its entries: the list on the page's ground, and the entry on a tile. Each side scrolls by itself. */
export function OpenList(props: OpenListProps) {
  return (
    <PageGround>
      <Both {...props} />
    </PageGround>
  );
}

function Both({ groups, open, onOpen, head, above, one, below, children }: OpenListProps) {
  const { dir, frame, layout, locale, scale, window } = useLook();
  const { space } = useTiled();
  const { over, sides } = useHeadRoom();
  const phone = layout === 'phone';
  const place = tilePlace[frame];
  const aside = phone ? 0 : Math.min(8, Math.max(0, (window.width - place.start - place.end - TILES_MOST) / 2));
  // A phone's tile is a sheet as wide as its window.
  const [start, far] = phone ? [0, 0] : [place.start + aside, place.end + aside];
  /** The width of both, whichever way the two stand. */
  const { width, ...measured } = useRealWidth(window.width - start - far);
  const alone = phone || width / scale < BESIDE;
  const narrow = !alone && width / scale < WIDE;
  const across = alone ? width : (narrow ? LIST.narrow : LIST.wide) * scale;
  const pad = narrow ? 28 : alone ? space.pad : 40;
  /** What the words on the tile have. */
  const inside = (alone ? width : width - across) - pad * 2;
  const page = useMemo<Page>(() => ({ width: alone ? inside : width, wide: width / scale >= WIDE, pad: bandPad[layout] }), [alone, inside, width, scale, layout]);
  const entry = useRef<ComponentRef<typeof View>>(null);
  const was = useRef<string | null | undefined>(undefined);
  const scroller = useScroller();
  const stays = phone && !!one && open === null;
  const kept = useKeptClear(stays ? STUCK : 0);

  const tell = useTell();
  const beside = useId();
  // Where each is a page, opening one takes the list away and going back takes the entry: the keyboard goes with it. Beside
  // the list the keyboard stays where it was pressed, and what opened there is told.
  const opened = groups.flatMap((group) => group.entries).find((entry) => entry.id === open)?.name;
  useEffect(() => {
    const before = was.current !== undefined ? was.current : open === null ? left.id : open;
    was.current = open;
    if (before === open) return;
    if (!alone) {
      if (opened) tell(opened);
    } else if (open === null) {
      if (before !== null) land(keyOf(before));
    } else if (isWeb) {
      const within = entry.current as unknown as HTMLElement | null;
      const heading = within?.querySelector<HTMLElement>('[role="heading"], h1, h2, h3');
      if (heading) putOn(heading);
    }
  }, [open, alone, opened, tell]);
  useEffect(
    () => () => {
      left.id = alone ? open : null;
      setTimeout(() => (left.id = null), 0);
    },
    [open, alone],
  );

  const listed = (
    <>
      {above}
      {stays ? <Stuck>{one}</Stuck> : null}
      {groups
        .filter((group) => group.entries.length)
        .map((group) => (
          <Group key={group.id} title={group.title} entries={group.entries} open={alone ? null : open} beside={beside} longer={narrow} onOpen={onOpen} />
        ))}
      {below}
    </>
  );
  const foot = phone ? 128 : 40;
  const round = { borderTopStartRadius: space.radius, borderTopEndRadius: space.radius, ...(phone ? null : { borderBottomStartRadius: space.radius, borderBottomEndRadius: space.radius }) };
  /** Where one of the two has the whole page, it is a tile that grows with what it holds. */
  const sheet = [round, { flexGrow: 1, paddingTop: phone ? 16 : pad, paddingBottom: foot }];
  const whole = { flexGrow: 1, paddingTop: phone ? 8 : 0, paddingStart: start, paddingEnd: far, paddingBottom: phone ? 0 : 12 };
  const top = phone ? <FrameTop inset={place.start + sides} /> : null;
  return (
    <View style={{ flex: 1, flexDirection: 'row', direction: dir }}>
      <View {...measured} style={{ position: 'absolute', height: 0, start, end: far }} />
      <PageArea page={page}>
        {alone ? (
          <ScrollView ref={open === null ? scroller : undefined} style={[{ flex: 1, display: open === null ? 'flex' : 'none' }, kept]} contentContainerStyle={whole}>
            {top}
            <View style={{ paddingTop: phone ? 4 : over - 5, paddingHorizontal: place.start * (phone ? 1 : 0) + sides, paddingBottom: phone ? 14 : 16 }}>{head}</View>
            <ToolTile width={inside} pad={pad} style={sheet}>
              {listed}
            </ToolTile>
          </ScrollView>
        ) : (
          <ScrollView style={{ flexGrow: 0, flexShrink: 0, width: start + across }} contentContainerStyle={{ paddingTop: over - 5, paddingStart: start + sides, paddingEnd: narrow ? 18 : 24, paddingBottom: foot }}>
            {head}
            {listed}
          </ScrollView>
        )}
      </PageArea>
      {alone && open === null ? null : alone ? (
        <ScrollView key={open} {...domProps({ id: beside })} {...slides} ref={scroller} style={[{ flex: 1 }, kept]} contentContainerStyle={whole}>
          {top}
          {phone ? null : (
            <View style={{ paddingTop: 12, marginStart: -10, paddingBottom: 4 }}>
              <Round icon={CaretLeftIcon} label={partsWords(locale).toList} onPress={() => onOpen(null)} directional />
            </View>
          )}
          <ToolTile width={inside} pad={pad} style={sheet}>
            <OpenEntry width={inside} inside={entry}>
              {children}
            </OpenEntry>
          </ToolTile>
        </ScrollView>
      ) : (
        <View style={{ flex: 1, minWidth: 0, paddingVertical: 12, paddingEnd: far }}>
          <ToolTile width={inside} pad={0} style={[round, { flex: 1, minHeight: 0, overflow: 'hidden' }]}>
            {/* Another entry starts at its top. */}
            <ScrollView key={open} {...domProps({ id: beside })} {...slides} style={[{ flex: 1 }, kept]} contentContainerStyle={{ paddingTop: narrow ? 24 : 32, paddingHorizontal: pad, paddingBottom: foot }}>
              <OpenEntry width={inside} inside={entry}>
                {children}
              </OpenEntry>
            </ScrollView>
          </ToolTile>
        </View>
      )}
    </View>
  );
}

/** The open entry, a page of its own width, so what stands in it goes by the room it has. */
function OpenEntry({ width: expected, inside, children }: Pick<OpenListProps, 'children'> & { width: number; inside: React.RefObject<ComponentRef<typeof View> | null> }) {
  const { layout, scale } = useLook();
  const { width, ...measured } = useRealWidth(expected);
  const page = useMemo<Page>(() => ({ width, wide: width / scale >= WIDE, pad: bandPad[layout] }), [width, scale, layout]);
  return (
    <PageArea page={page}>
      <View {...measured}>
        <View ref={inside}>{children}</View>
      </View>
    </PageArea>
  );
}

function Group({ title, entries, open, beside, longer, onOpen }: { title: string; entries: readonly Entry[]; open: string | null; beside: string; longer: boolean; onOpen: OpenListProps['onOpen'] }) {
  const { locale } = useLook();
  // An entry that is open is never folded away.
  const { shown, more } = useFold(entries, entries.findIndex((entry) => entry.id === open) >= FOLD, keyOf);
  return (
    <View role="region" aria-label={title}>
      <Words as="note" tone="mute" heading={2} balance={false} style={{ marginTop: 20, marginBottom: 8 }}>
        {title}
        {entries.length > FOLD ? ` ${formatNumber(locale, entries.length)}` : null}
      </Words>
      <View role="list" style={{ marginHorizontal: -12 }}>
        {shown.map((entry) => (
          <View key={entry.id} role="listitem">
            <EntryRow entry={entry} on={entry.id === open} beside={beside} longer={longer} onOpen={onOpen} />
          </View>
        ))}
      </View>
      {more}
    </View>
  );
}

function EntryRow({ entry, on, beside, longer, onOpen }: { entry: Entry; on: boolean; /** The part of the page it opens in, by its id. */ beside: string; longer: boolean; onOpen: OpenListProps['onOpen'] }) {
  const { c, lift, scale } = useLook();
  const node = usePlace<TargetNode>(keyOf(entry.id));
  return (
    <Target
      ref={node}
      to={{ onPress: () => onOpen(entry.id) }}
      {...domProps({ 'aria-current': on ? 'true' : undefined, 'aria-controls': on ? beside : undefined })}
      {...rowMark(entry.id)}
      style={({ hovered }) => [
        { flexDirection: 'row', alignItems: 'flex-start', gap: 12, minHeight: 52, paddingVertical: 10, paddingHorizontal: 12, borderRadius: corners.choice },
        on ? { backgroundColor: c.paper, boxShadow: lift } : hovered ? { backgroundColor: c.hover } : null,
      ]}
    >
      <View style={{ width: 16 * scale, alignItems: 'center', paddingTop: 4 * scale }}>
        <Stone state={entry.state} said={entry.said} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Words record={longer ? 'longer' : true} tight weight="500">
          {entry.name}
        </Words>
        <Under note={entry.note} />
      </View>
    </Target>
  );
}
