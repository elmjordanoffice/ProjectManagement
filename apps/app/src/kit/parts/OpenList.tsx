import { useEffect, useId, useRef, type ComponentRef } from 'react';
import { ScrollView, View } from 'react-native';
import { formatNumber, partsWords } from '@almodeer/i18n';
import { corners } from '@almodeer/tokens';
import { Stone } from '../../drawings/marks';
import { CaretLeftIcon } from '../../ui/icons';
import { domProps, isWeb, rowMark } from '../../ui/web';
import { PageArea, usePageWidth } from '../Brief';
import { slides } from '../frame/useAside';
import { FrameTop, useScroller } from '../frame/FrameTop';
import { useKeptClear } from '../frame/room';
import { Stuck, STUCK } from '../frame/Stuck';
import { Ground } from '../Ground';
import { useLook } from '../look';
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

/** A list that stays open beside one of its entries. Each side scrolls by itself. */
export function OpenList({ groups, open, onOpen, above, one, below, children }: OpenListProps) {
  const { c, columns, dir, layout, locale, scale } = useLook();
  const list = usePageWidth();
  const phone = layout === 'phone';
  const alone = phone || list.page.width / scale < BESIDE;
  const narrow = !alone && !list.page.wide;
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
  const width = columns.start + (narrow ? LIST.narrow : LIST.wide) * scale;
  const foot = phone ? 128 : 64;
  return (
    <Ground of="paper" style={{ flex: 1, flexDirection: 'row', direction: dir }}>
      {/* Its width without the list, whichever way the two stand. */}
      <View onLayout={list.measure} style={{ position: 'absolute', height: 0, start: columns.start, end: columns.end }} />
      <PageArea page={list.page}>
        {alone ? (
          <ScrollView
            ref={open === null ? scroller : undefined}
            style={[{ flex: 1, backgroundColor: c.paper, display: open === null ? 'flex' : 'none' }, kept]}
            contentContainerStyle={{ paddingTop: phone ? 8 : 32, paddingStart: columns.start, paddingEnd: columns.end, paddingBottom: foot }}
          >
            {phone ? <FrameTop inset={0} /> : null}
            {listed}
          </ScrollView>
        ) : (
          <Ground of="quiet" style={{ width }}>
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: 32, paddingStart: columns.start, paddingEnd: narrow ? 14 : 20, paddingBottom: foot }}>
              {listed}
            </ScrollView>
          </Ground>
        )}
      </PageArea>
      {alone && open === null ? null : (
        <ScrollView
          // Another entry starts at its top.
          key={open}
          {...domProps({ id: beside })}
          {...slides}
          ref={alone ? scroller : undefined}
          style={[{ flex: 1, backgroundColor: c.paper }, kept]}
          contentContainerStyle={{ paddingTop: phone ? 8 : 32, paddingStart: alone ? columns.start : narrow ? 28 : 56, paddingEnd: columns.end, paddingBottom: foot, maxWidth: alone ? undefined : 1240 }}
        >
          {phone ? <FrameTop inset={0} /> : null}
          {alone && !phone ? (
            <View style={{ marginStart: -14, marginBottom: 4 }}>
              <Round icon={CaretLeftIcon} label={partsWords(locale).toList} onPress={() => onOpen(null)} directional />
            </View>
          ) : null}
          <OpenEntry inside={entry}>{children}</OpenEntry>
        </ScrollView>
      )}
    </Ground>
  );
}

/** The open entry, a page of its own width, so what stands in it goes by the room it has. */
function OpenEntry({ inside, children }: Pick<OpenListProps, 'children'> & { inside: React.RefObject<ComponentRef<typeof View> | null> }) {
  const { page, measure } = usePageWidth();
  return (
    <PageArea page={page}>
      <View ref={inside} onLayout={measure}>
        {children}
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
