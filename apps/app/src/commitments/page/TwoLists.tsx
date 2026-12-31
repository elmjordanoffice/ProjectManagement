import { useId, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import type { WaitWords } from '@almodeer/i18n';
import { Done, Drop, FootLinks, Go, Loading, Menu, NotLoaded, NotSaved, PageHead, Second, Target, Tile, TilePage, TileStack, Unfolds, useLook, Words, type Did, type Press } from '../../kit';
import { LEVEL } from '../../kit/parts/Buttons';
import { Say } from './Say';
import type { Bit, PagePerson } from './view';
import { foldOf, leadOf, type ListName, type Wait, type Waits } from './lists';
import { Behind, Faces, Opener, Stones } from './WaitParts';

/** What moves a row: a press, or what a press did already. `failed`: why the last one wasn't kept. */
export type Move = ({ words: string; onPress: () => void; waiting?: boolean; /** Nothing is missing here, so the page never leads with it. */ settled?: boolean } | { did: Did }) & { failed?: unknown };

interface OfRows {
  w: WaitWords;
  /** The one thing that moves a row, or null where there is nothing the reader can do about it. */
  move: (wait: Wait, list: ListName) => Move | null;
  onOpen: (id: string) => void;
}

export interface TwoListsProps extends OfRows {
  waits: Waits;
  reads: Reads;
  /** Whose lists they are; null where the reader has a list of their own and reads it. */
  whose: PagePerson | null;
  /** Everyone whose lists can be read, the reader first. */
  cast: readonly PagePerson[];
  me: string | null;
  onWhose: (id: string) => void;
  /** The panel of whoever's lists they are, where that isn't the reader. */
  onAbout: (id: string) => void;
  /** The whole of it, in one table. */
  all: Press;
  children?: ReactNode;
}

/**
 * Which list comes first follows the reader's part in the project and never the day, so nobody's lists change places: whoever
 * runs the project or pays for it asks for whom they wait, and everyone else can do something only about who waits for them.
 */
const ORDER: Record<'asks' | 'answers', readonly ListName[]> = { asks: ['waitsFor', 'waitedOn'], answers: ['waitedOn', 'waitsFor'] };
export type Reads = keyof typeof ORDER;

/** Something the reader has still to do. */
const isNeeded = (move: Move | null) => !!move && 'words' in move && !move.settled;

/** Whom do I wait for, and who waits for me: two lists, and in each row a name, what it is about, by when, and one button. */
export function TwoLists({ w, waits, reads, whose, cast, me, onWhose, move, onOpen, onAbout, all, children }: TwoListsProps) {
  return (
    <>
      <TilePage head={<PageHead title={w.title} end={cast.length > 1 ? <Whose w={w} whose={whose} cast={cast} me={me} onWhose={onWhose} /> : undefined} />}>
        <Both key={whose?.id ?? 'me'} w={w} waits={waits} reads={reads} name={whose?.name ?? null} move={move} onOpen={onOpen} />
        <FootLinks ways={[{ words: w.all, ...all }, ...(whose ? [{ words: w.about(whose.name), onPress: () => onAbout(whose.id) }] : [])]} />
      </TilePage>
      {children}
    </>
  );
}

/** The two lists of one person. The row the page leads with stays the same for as long as they are looked at: what was done about it is said there. */
function Both({ w, waits, reads, name, move, onOpen }: OfRows & { waits: Waits; reads: Reads; name: string | null }) {
  const lists = ORDER[reads];
  const leads = () => leadOf(waits, lists, (row, list) => isNeeded(move(row, list)));
  const [first] = useState(leads);
  const lead = first && waits[first.list].some((row) => row.id === first.id && row.stands === 'late') ? first : leads();
  const heads = w.heads(name);
  const most = Math.max(0, ...lists.flatMap((list) => waits[list].map((row) => row.behind.length)));
  // The page has one orange button: the leading row's, or once that has nothing left to do the next one there is.
  const needs = (row: Wait | undefined, list: ListName) => !!row && isNeeded(move(row, list));
  const next = lists.flatMap((list) => foldOf(waits[list]).shown.flatMap((row) => (needs(row, list) ? [`${list}:${row.id}`] : [])))[0] ?? null;
  const lit = lead && needs(waits[lead.list].find((row) => row.id === lead.id), lead.list) ? `${lead.list}:${lead.id}` : next;
  return lists.map((list) => <List key={list} w={w} list={list} head={heads[list]} none={(waits[list].length > 0 ? w.onTime : w.noOne)(list, name)} rows={waits[list]} lead={lead?.list === list ? lead.id : null} lit={lit} most={most} move={move} onOpen={onOpen} />);
}

/** The same page before its lists have come, under their own names, and when they couldn't come. */
export function TwoListsComing({ w, reads, failed, onRetry }: { w: WaitWords; reads: Reads; failed: unknown; onRetry: () => void }) {
  const heads = w.heads(null);
  return (
    <TilePage head={<PageHead title={w.title} />}>
      {failed ? (
        <Tile size="full">
          <NotLoaded error={failed} onRetry={onRetry} />
        </Tile>
      ) : (
        ORDER[reads].map((list) => (
          <Tile key={list} name={heads[list]} size="half" fits>
            <Loading blocks={[{ kind: 'rows', count: 3 }]} />
          </Tile>
        ))
      )}
    </TilePage>
  );
}

function Whose({ w, whose, cast, me, onWhose }: Pick<TwoListsProps, 'w' | 'whose' | 'cast' | 'me' | 'onWhose'>) {
  const on = whose?.id ?? me;
  const name = (whose ?? cast.find((p) => p.id === on))?.name ?? '';
  return (
    <Menu
      label={w.whose}
      groups={[cast.map((p) => ({ words: p.name, record: true, on: p.id === on, onPress: () => onWhose(p.id) }))]}
      button={(way) => (
        <Drop {...way} label={w.whose}>
          {w.first(name)}
        </Drop>
      )}
    />
  );
}

interface ListProps extends OfRows {
  list: ListName;
  head: string;
  /** What it says where all of it is on time, or nothing is in it. */
  none: string;
  rows: readonly Wait[];
  /** The row the page leads with, where it is one of these. */
  lead: string | null;
  /** The row with the page's one orange button, where the page leads with none. */
  lit: string | null;
  most: number;
}

/** One list. The row the page leads with stands on the dark tile, and the others on the one under it. */
function List({ w, list, head, none, rows, lead, lit, most, move, onOpen }: ListProps) {
  const id = useId();
  const [all, setAll] = useState(false);
  const { shown, rest, calm } = foldOf(rows);
  const led = shown.find((row) => row.id === lead);
  const under = shown.filter((row) => row !== led);
  const line = (row: Wait, rule: boolean) => <Row key={row.id} w={w} row={calm ? { ...row, behind: [] } : row} landing={`${list}:${row.id}`} lit={lit === `${list}:${row.id}`} rule={rule} top={!!led && !rule} most={most} move={move(row, list)} onOpen={onOpen} />;
  const lines =
    under.length + rest.length > 0 ? (
      <>
        <View role="list" aria-label={head}>
          {under.map((row, i) => line(row, i > 0))}
        </View>
        {rest.length > 0 ? (
          <>
            <Unfolds open={all} id={id} role="list" aria-label={head}>
              {rest.map((row, i) => line(row, under.length > 0 || i > 0))}
            </Unfolds>
            <Ruled bare={under.length === 0 && !all}>
              <Opener words={all ? w.less : w.rest({ count: rest.length, late: rest.filter((r) => r.stands === 'late').length, onTime: rest.every((r) => r.stands === 'later' || r.stands === 'soon') })} id={id} open={all} onPress={() => setAll(!all)} />
            </Ruled>
          </>
        ) : null}
      </>
    ) : null;
  if (calm)
    return (
      <Tile name={head} tone="agreed" size="half" fits>
        <Words as="lead" weight="500" balance style={{ marginTop: 6 }}>
          {none}
        </Words>
        {lines ? (
          <View style={{ marginTop: 22 }}>
            <Words as="small" tone="mute">
              {w.next}
            </Words>
            {lines}
          </View>
        ) : null}
      </Tile>
    );
  if (!led)
    return (
      <Tile name={head} size="half" fits>
        {lines}
      </Tile>
    );
  return (
    <TileStack size="half">
      <Tile name={head} tone="lead">
        <Led w={w} row={led} landing={`${list}:${led.id}`} lit={lit === `${list}:${led.id}`} most={most} move={move(led, list)} onOpen={onOpen} />
      </Tile>
      {lines ? <Tile>{lines}</Tile> : null}
    </TileStack>
  );
}

function Ruled({ bare, children }: { bare: boolean; children: ReactNode }) {
  const { c } = useLook();
  return <View style={bare ? null : { borderTopWidth: 1, borderColor: c.hair, paddingTop: 8 }}>{children}</View>;
}

interface RowProps {
  w: WaitWords;
  row: Wait;
  landing: string;
  most: number;
  move: Move | null;
  onOpen: (id: string) => void;
}

/** What a row says: a name, what it is about, and by when. A press on it opens the piece. */
function Told({ w, row: { people, parties, piece, stands }, led = false, onOpen }: Pick<RowProps, 'w' | 'row' | 'onOpen'> & { led?: boolean }) {
  return (
    <>
      <Words as={led ? 'lead' : 'body'} weight={led ? '500' : '600'} tight={!led} balance={led}>
        {w.named(people.map((p) => p.name), parties.map((p) => p.name))}
      </Words>
      <Target to={{ onPress: () => onOpen(piece.id) }} style={[LEVEL, { alignSelf: 'stretch', marginTop: led ? 4 : 0 }]}>
        {({ hovered }) => (
          <>
            <Words record tight balance style={hovered ? { textDecorationLine: 'underline' } : undefined}>
              {piece.name}
            </Words>
            <View style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, zIndex: 1 }} />
          </>
        )}
      </Target>
      <Words as="note" style={{ marginTop: 2 }}>
        <Say of={standsOf(w, { piece, stands })} />
      </Words>
    </>
  );
}

/** Room for a button of the usual length, so that the stones of the dark tile and of the rows under it begin at one place and are compared at a glance. */
const BESIDE = { led: 259, row: 205 } as const;

/** What moves it, and what waits for it, in stones and in words. */
function useFoot({ w, row: { piece, behind }, landing, most, move, onOpen, led = false, lit }: RowProps & { led?: boolean; lit: boolean }) {
  const { layout } = useLook();
  // The dark tile's button is as wide as a phone, as it is on Today.
  const wide = led && layout === 'phone';
  const id = useId();
  const [held, setHeld] = useState(false);
  const foot =
    move || behind.length > 0 ? (
      <View style={{ zIndex: 2, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 20, rowGap: led ? 10 : 4 }}>
        {move ? (
          <View style={{ minWidth: behind.length > 0 ? BESIDE[led ? 'led' : 'row'] : undefined, maxWidth: '100%', gap: 8, ...(wide ? { width: '100%' } : { alignItems: 'flex-start' }) }}>
            <Moves move={move} of={piece.name} led={led} lit={lit} wide={wide} landing={landing} />
          </View>
        ) : null}
        {behind.length > 0 ? <Opener words={w.held(behind.length)} over={<Stones count={behind.length} most={most} />} id={id} open={held} onPress={() => setHeld(!held)} /> : null}
      </View>
    ) : null;
  const opened = behind.length > 0 ? <Behind w={w} of={behind} open={held} id={id} onOpen={onOpen} /> : null;
  return { foot, opened };
}

/** The row the page leads with, on the dark tile: whom to talk to first. */
function Led(props: RowProps & { lit: boolean }) {
  const { layout } = useLook();
  const { w, row, onOpen } = props;
  const { foot, opened } = useFoot({ ...props, led: true });
  const many = row.people.length + row.parties.length > 1;
  return (
    <View style={{ marginTop: 10 }}>
      <View style={many ? { gap: 14 } : { flexDirection: 'row', alignItems: 'flex-start', gap: layout === 'phone' ? 14 : 18 }}>
        <Faces people={row.people} parties={row.parties} across />
        <View style={[LEVEL, many ? null : { flex: 1, minWidth: 0 }]}>
          <Told w={w} row={row} led onOpen={onOpen} />
        </View>
      </View>
      {foot ? <View style={{ zIndex: 2, marginTop: layout === 'phone' ? 18 : 24 }}>{foot}</View> : null}
      <View style={{ zIndex: 2, marginTop: 8 }}>{opened}</View>
    </View>
  );
}

function Row(props: RowProps & { lit: boolean; rule: boolean; /** Nothing stands over it in its tile. */ top: boolean }) {
  const { c } = useLook();
  const { w, row, move, rule, top, onOpen } = props;
  const { foot, opened } = useFoot(props);
  return (
    <View role="listitem" style={{ borderTopWidth: rule ? 1 : 0, borderColor: c.hair, paddingTop: top ? 2 : 16, paddingBottom: 16, flexDirection: 'row', alignItems: 'flex-start', gap: 14 }}>
      <Faces people={row.people} parties={row.parties} />
      <View style={[LEVEL, { flex: 1, minWidth: 0 }]}>
        <Told w={w} row={row} onOpen={onOpen} />
        {foot ? <View style={{ zIndex: 2, marginTop: move ? 12 : 4, marginBottom: move ? 0 : -8 }}>{foot}</View> : null}
        <View style={{ zIndex: 2 }}>{opened}</View>
      </View>
    </View>
  );
}

interface MovesProps {
  move: Move;
  /** The piece it is about, for whoever hears the button without its row. */
  of: string;
  led: boolean;
  lit: boolean;
  wide: boolean;
  landing: string;
}

function Moves({ move, ...way }: MovesProps) {
  return (
    <>
      <Pressed move={move} {...way} />
      {move.failed ? <NotSaved error={move.failed} /> : null}
    </>
  );
}

function Pressed({ move, of, led, lit, wide, landing }: MovesProps) {
  if ('did' in move) return <Done {...move.did} landing={landing} />;
  const { words, onPress, waiting } = move;
  const way = { onPress, waiting, landing, wide, said: `${words}: ${of}` };
  return lit ? (
    <Go {...way} arrow={led}>
      {words}
    </Go>
  ) : (
    <Second {...way}>{words}</Second>
  );
}

/** How it stands: how late; its date with the day it is expected; or its date. */
function standsOf(w: WaitWords, { piece, stands }: Pick<Wait, 'piece' | 'stands'>): Bit[] {
  if (piece.delivered) return [{ words: w.delivered(piece.delivered) }];
  const comma: Bit = { words: w.comma, tone: 'mute' };
  const said = piece.expected;
  if (stands === 'late') return [{ words: w.late(piece.lateBy), tone: 'late', strong: true }, ...(said ? [comma, { words: w.lands(said) }] : [])];
  if (piece.owesNoDay) return [];
  const due: Bit = { words: w.due(piece.due, piece.otherDue), tone: 'mute' };
  if (stands !== 'miss' && stands !== 'moved') return [due];
  const lands = said ?? piece.lands;
  return [due, comma, lands && lands > (piece.otherDue ?? piece.due) ? { words: w.lands(lands), strong: true } : { words: w.risk, tone: 'risk', strong: true }];
}
