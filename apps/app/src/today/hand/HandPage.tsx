import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { partsWords } from '@almodeer/i18n';
import type { TileSize } from '@almodeer/tokens';
import { Act, GroupHeading, PageHead, Panel, Row, Rows, Tile, TilePage, TileStack, useLook, Words } from '../../kit';
import { useAsk } from '../../shell/useAsk';
import { useDayPage } from '../day';
import type { Standing } from '../Stands';
import { DoneLine } from './DoneLine';
import type { DoneThing } from './done';
import { handOf, sharesPlace, type Hand } from './order';
import { StandsFirst } from './Parts';
import { Kept, line, Passes } from './Passes';

/** A thing that needs the reader, in the three sizes it has: in hand, as a tile of its own, and as a line. */
export interface Waiting {
  key: string;
  /** Where one thing has several parts, the part that is asked about now: the next one comes into its place like a thing of its own. */
  part?: string | undefined;
  /** All that can be done about it today is done, though it isn't settled. */
  rests?: boolean;
  hand: () => ReactNode;
  tile: (size: TileSize) => ReactNode;
  /** Its tile is as high as the thing in hand, so nothing stands under it there. */
  high?: boolean;
  /** It takes little room, so two of these may share the place beside the thing in hand. */
  short?: boolean;
  words: string;
  /** Under its words as a line: what kind of record it is, and by when. */
  by: string | null;
  late: boolean;
}

/** What has the place of the thing in hand when nothing waits. `alone`: it has the whole row. */
export interface Quiet {
  id: string;
  tile: ReactNode;
  alone: boolean;
}

interface HandPageProps {
  waits: readonly Waiting[];
  done: readonly DoneThing[];
  quiet: Quiet | null;
  /** What the head says before anything was done, and the title where it isn't how many things need the reader. */
  line: string;
  title?: string | undefined;
  /** How high the thing in hand is on a phone where it stands first: one height for all that this reader gets, so that what there is to do lies under the thumb each time. */
  height: number;
  /** Its own head, where the page is shown to someone it isn't for, and what the things that wait stand in there. */
  head?: ReactNode;
  shows?: ((tile: ReactNode) => ReactNode) | undefined;
  /** Before everything, until its reader says they have it. */
  first?: ReactNode;
  /** Beside the one thing there is, on a desktop, each under the other: one of the group below, the first of it unless it is said which, and the contract's next date. */
  beside: Standing | null;
  next?: ReactNode;
  /** What has no place in the order and still has something to do: a contract date just met, while other things wait. */
  also?: readonly Standing[];
  /** How it all stands, without what the quiet tile says already, and what can be done with all of it, beside its name. No name while it isn't known what is in it. */
  stands: { name: string | null; end?: ReactNode; of: readonly Standing[] };
  /** What can wait, under it. */
  children?: ReactNode;
}

/** As many lines as stand on a page before the rest is behind "and 12 more". */
const LINES = { phone: 5, wide: 4 };
/** As many as have a tile of their own on a desktop. */
const TILES = 3;

/** The thing in hand, and what the reader brought there. */
function useInHand(waits: readonly Waiting[]): Waiting | null {
  const { front } = useDayPage();
  const [hand, setHand] = useState<Hand<{ key: string }>>({ was: null, met: null });
  const now = handOf(waits.map((one) => ({ key: one.key, rests: !!one.rests })), hand, front);
  if (now.met !== hand.met || now.was?.key !== hand.was?.key || now.was?.rests !== hand.was?.rests) setHand(now);
  return waits.find((one) => one.key === now.was?.key) ?? null;
}

/**
 * Today for whoever has things to deal with (docs/one-today.md section 5.3): one thing in hand, on the dark tile, whose place
 * never changes; those behind it, as tiles beside and under it and then as lines, and on a phone as lines alone; and what was
 * done, in words, under the page's own line. What is answered leaves the page, and the next one is in hand.
 */
export function HandPage({ waits, done, quiet, line: first, title, height, head, shows = (tile) => tile, first: before, beside: chosen, next, also = [], stands, children }: HandPageProps) {
  const { layout, locale, still } = useLook();
  const { say } = useDayPage();
  const ask = useAsk();
  const held = useInHand(waits);
  const phone = layout === 'phone';
  const others = waits.filter((one) => one !== held);
  const tiles = phone ? [] : others.slice(0, TILES);
  const lines = phone ? others : others.slice(TILES);
  // What stands beside is out of the group below.
  const alone = !phone && (held ? !tiles.length : quiet !== null && !quiet.alone);
  const beside = alone ? (chosen ?? stands.of.find((one) => !one.waits) ?? null) : null;
  const group = beside ? stands.of.filter((one) => one.key !== beside.key) : stands.of;
  const size: TileSize = group.length === 1 ? 'full' : group.length === 3 ? 'third' : 'half';
  const near = tiles.slice(0, sharesPlace(held, tiles) ? 2 : 1);
  const stacked = alone || near.length === 2 || (tiles.length === 1 && !!next && !tiles[0]!.high);
  const under = tiles.slice(near.length);
  const hand = held ? (
    <Kept key="hand" id={held.key} as="hand">
      <StandsFirst value={!before}>{shows(held.hand())}</StandsFirst>
    </Kept>
  ) : null;
  // On a phone the next date comes after what was just met, and not between things that wait.
  const after = phone && !held && quiet !== null && !quiet.alone ? next : null;
  return (
    <TilePage head={head ?? <PageHead on={useDayPage().today} title={title ?? (waits.length ? partsWords(locale).needs(waits.length) : say.tiles.clear)} below={<DoneLine first={first} done={done} />} onAsk={ask} />}>
      <Passes when={[held?.key, held?.part, ...others.map((one) => one.key), '', ...done.map((one) => one.key)].join('|')} still={still}>
        {before ? (
          <Kept key="first" id="first">
            {before}
          </Kept>
        ) : null}
        {held ? (
          <>
            {phone && !before ? <Strut high={height} /> : null}
            {alone && !beside && !next ? (
              // A project of which nothing else is known yet has nothing to stand beside it.
              <TileStack key="lone" size="full" fills>
                {hand}
              </TileStack>
            ) : (
              hand
            )}
          </>
        ) : quiet ? (
          <Kept key="quiet" id={quiet.id} as="calm">
            {quiet.tile}
          </Kept>
        ) : null}
        {stacked && (tiles[0] || beside || next) ? (
          <TileStack key="beside" size="beside" fills>
            {near.length ? (
              near.map((one) => (
                <Kept key={one.key} id={one.key}>
                  {shows(one.tile('full'))}
                </Kept>
              ))
            ) : beside ? (
              <Kept key={beside.key} id={beside.key}>
                {beside.tile('full')}
              </Kept>
            ) : null}
            {next ? (
              <Kept key="next" id="next">
                {next}
              </Kept>
            ) : null}
          </TileStack>
        ) : tiles[0] ? (
          <Kept key={tiles[0].key} id={tiles[0].key}>
            {shows(tiles[0].tile('beside'))}
          </Kept>
        ) : null}
        {under.map((one) => (
          <Kept key={one.key} id={one.key}>
            {shows(one.tile(under.length === 2 ? 'half' : 'full'))}
          </Kept>
        ))}
        {lines.length ? (
          <Kept key="queue" id="queue">
            {shows(<Queue of={lines} />)}
          </Kept>
        ) : null}
        {after ? (
          <Kept key="next" id="next">
            {after}
          </Kept>
        ) : null}
        {also.map((one) => (
          <Kept key={one.key} id={one.key}>
            {one.tile(also.length === 2 ? 'half' : 'full')}
          </Kept>
        ))}
        {group.length && stands.name && (held || quiet) ? (
          <Kept key="stands" id="stands" as="plain">
            <GroupHeading end={stands.end}>{stands.name}</GroupHeading>
          </Kept>
        ) : null}
        {group.map((one) => (
          <Kept key={one.key} id={one.key}>
            {one.tile(size)}
          </Kept>
        ))}
        {children}
      </Passes>
    </TilePage>
  );
}

/** Whatever stands in the place of the thing in hand, that is as high as this. */
const Strut = ({ high }: { high: number }) => <View aria-hidden style={{ width: 0, minHeight: high, marginEnd: -10 }} />;

/** Those that have no tile, a line each. A press brings one to the front. */
function Queue({ of }: { of: readonly Waiting[] }) {
  const { layout } = useLook();
  const { bring, hand, say } = useDayPage();
  const [all, setAll] = useState(false);
  const most = LINES[layout === 'phone' ? 'phone' : 'wide'];
  // One more takes the place of the button to it, so nothing is ever alone behind that.
  const shown = of.length > most + 1 ? of.slice(0, most) : of;
  const name = say.othersNeed(of.length);
  const row = (one: Waiting) => (
    <View key={one.key} {...line(one.key)}>
      <Row
        name={one.words}
        whole
        note={
          one.by ? (
            <Words as="note" weight={one.late ? '600' : undefined} tone={one.late ? 'lateInk' : 'mute'}>
              {one.by}
            </Words>
          ) : undefined
        }
        open={{
          onPress: () => {
            setAll(false);
            bring(one.key);
          },
        }}
        caret
      />
    </View>
  );
  return (
    <Tile size="full" name={name}>
      <View style={{ marginTop: 2 }}>
        <Rows>{shown.map(row)}</Rows>
      </View>
      {shown.length < of.length ? (
        <View style={{ marginTop: 8, alignItems: 'flex-start' }}>
          <Act small onPress={() => setAll(true)}>
            {hand.more(of.length - shown.length)}
          </Act>
        </View>
      ) : null}
      <Panel open={all} onClose={() => setAll(false)} title={name}>
        <Rows>{of.map(row)}</Rows>
      </Panel>
    </Tile>
  );
}
