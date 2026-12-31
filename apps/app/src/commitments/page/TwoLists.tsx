import { useId, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { formatNumber, type WaitWords } from '@almodeer/i18n';
import { marks } from '@almodeer/tokens';
import { Face } from '../../drawings';
import { Act, Done, Drop, FootLinks, Go, Loading, Menu, NotLoaded, PageHead, Second, Target, Tile, TilePage, Unfolds, useLook, Words, type Did, type Press } from '../../kit';
import { LEVEL } from '../../kit/parts/Buttons';
import { None } from '../../kit/tiles/Tile';
import { Icon } from '../../ui/Icon';
import { CaretDownIcon, CaretUpIcon } from '../../ui/icons';
import { initialsOf } from '../../ui/initials';
import { domProps } from '../../ui/web';
import { Say } from './Say';
import type { Bit, PagePerson, Piece } from './view';
import { foldOf, type Wait, type Waits } from './lists';

/** What moves a row: a press, or what a press did already. */
export type Move = { words: string; onPress: () => void; waiting?: boolean } | { did: Did };
export type ListName = keyof Waits;

export interface TwoListsProps {
  w: WaitWords;
  waits: Waits;
  /** Whose lists they are; null where the reader has a list of their own and reads it. */
  whose: PagePerson | null;
  /** Everyone whose lists can be read, the reader first. */
  cast: readonly PagePerson[];
  me: string | null;
  onWhose: (id: string) => void;
  /** The one thing that moves a row, or null where there is nothing the reader can do about it. */
  move: (wait: Wait, list: ListName) => Move | null;
  onOpen: (id: string) => void;
  /** The whole of it, in one table. */
  all: Press;
  children?: ReactNode;
}

/** Whom do I wait for, and who waits for me: two lists, and in each row a name, what it is about, by when, and one button. */
export function TwoLists({ w, waits, whose, cast, me, onWhose, move, onOpen, all, children }: TwoListsProps) {
  const heads = w.heads(whose?.name ?? null);
  const moves = new Map((['waitsFor', 'waitedOn'] as const).flatMap((list) => foldOf(waits[list]).shown.map((row) => [`${list}:${row.id}`, move(row, list)] as const)));
  // The page's one orange button is the most urgent press still open on it.
  const first = [...moves].find(([, to]) => to && 'words' in to)?.[0];
  const list = (name: ListName) => (
    <Tile name={heads[name]} size="half" fits>
      <List w={w} list={name} rows={waits[name]} first={first} move={move} onOpen={onOpen} />
    </Tile>
  );
  return (
    <>
      <TilePage head={<PageHead title={w.title} end={cast.length > 1 ? <Whose w={w} whose={whose} cast={cast} me={me} onWhose={onWhose} /> : undefined} />}>
        {list('waitsFor')}
        {list('waitedOn')}
        <FootLinks ways={[{ words: w.all, ...all }]} />
      </TilePage>
      {children}
    </>
  );
}

/** The same page before its lists have come, under their own names, and when they couldn't come. */
export function TwoListsComing({ w, failed, onRetry }: { w: WaitWords; failed: unknown; onRetry: () => void }) {
  const heads = w.heads(null);
  return (
    <TilePage head={<PageHead title={w.title} />}>
      {failed ? (
        <Tile size="full">
          <NotLoaded error={failed} onRetry={onRetry} />
        </Tile>
      ) : (
        (['waitsFor', 'waitedOn'] as const).map((name) => (
          <Tile key={name} name={heads[name]} size="half" fits>
            <Loading blocks={[{ kind: 'rows', count: 3 }]} />
          </Tile>
        ))
      )}
    </TilePage>
  );
}

function Whose({ w, whose, cast, me, onWhose }: Pick<TwoListsProps, 'w' | 'whose' | 'cast' | 'me' | 'onWhose'>) {
  const on = whose?.id ?? me;
  const name = cast.find((p) => p.id === on)?.name ?? '';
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

interface ListProps extends Pick<TwoListsProps, 'w' | 'move' | 'onOpen'> {
  list: ListName;
  rows: readonly Wait[];
  first: string | undefined;
}

function List({ w, list, rows, first, move, onOpen }: ListProps) {
  const id = useId();
  const [all, setAll] = useState(false);
  if (rows.length === 0) return <None>{w.nobody}</None>;
  const { shown, rest } = foldOf(rows);
  const lines = (some: readonly Wait[], after: boolean) => some.map((row, i) => <Row key={row.id} w={w} row={row} list={list} lit={first === `${list}:${row.id}`} rule={after || i > 0} move={move(row, list)} onOpen={onOpen} />);
  return (
    <>
      <View role="list">{lines(shown, false)}</View>
      {rest.length > 0 ? (
        <>
          <Unfolds open={all} id={id} role="list">
            {lines(rest, true)}
          </Unfolds>
          <Ruled>
            <Act small opens={{ id, open: all }} onPress={() => setAll(!all)}>
              {all ? w.less : w.rest({ count: rest.length, late: rest.filter((r) => r.stands === 'late').length, onTime: rest.every((r) => r.stands === 'later' || r.stands === 'soon') })}
            </Act>
          </Ruled>
        </>
      ) : null}
    </>
  );
}

function Ruled({ children }: { children: ReactNode }) {
  const { c } = useLook();
  return <View style={{ borderTopWidth: 1, borderColor: c.hair, paddingTop: 8 }}>{children}</View>;
}

/** A name, what it is about, and by when. The whole row opens the piece; its button moves it. */
function Row({ w, row, list, lit, rule, move, onOpen }: { w: WaitWords; row: Wait; list: ListName; lit: boolean; rule: boolean; move: Move | null; onOpen: (id: string) => void }) {
  const { c } = useLook();
  const id = useId();
  const [held, setHeld] = useState(false);
  const { piece, people, parties, behind } = row;
  const nobody = people.length + parties.length === 0;
  const landing = `${list}:${row.id}`;
  return (
    <View role="listitem" style={{ borderTopWidth: rule ? 1 : 0, borderColor: c.hair, paddingVertical: 16, flexDirection: 'row', alignItems: 'flex-start', gap: 14 }}>
      <Round people={people} parties={parties} />
      <View style={[LEVEL, { flex: 1, minWidth: 0 }]}>
        <Words weight="600" tight>
          {nobody ? w.unowned : w.named(people.map((p) => p.name), parties)}
        </Words>
        <Target to={{ onPress: () => onOpen(piece.id) }} style={[LEVEL, { alignSelf: 'stretch' }]}>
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
          <Say of={standsOf(w, row)} />
        </Words>
        {move || behind.length > 0 ? (
          <View style={{ zIndex: 2, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 20, rowGap: 4, marginTop: move ? 12 : 0, marginBottom: move ? 0 : -10 }}>
            {move ? <Moves move={move} lit={lit} landing={landing} /> : null}
            {behind.length > 0 ? <Held words={w.held(behind.length)} opens={{ id, open: held }} onPress={() => setHeld(!held)} /> : null}
          </View>
        ) : null}
        <Unfolds open={held} id={id} role="list" style={{ zIndex: 2, paddingTop: 4 }}>
          {behind.map((other) => (
            <Behind key={other.id} w={w} piece={other} onOpen={onOpen} />
          ))}
        </Unfolds>
      </View>
    </View>
  );
}

/** How many tasks move once this one does, and the press that names them. */
function Held({ words, opens, onPress }: { words: string; opens: { id: string; open: boolean }; onPress: () => void }) {
  const { c } = useLook();
  return (
    <Target to={{ onPress }} aria-expanded={opens.open} {...domProps({ 'aria-controls': opens.open ? opens.id : undefined })} style={{ flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, maxWidth: '100%' }}>
      {({ hovered }) => (
        <>
          <Words as="note" tone={hovered ? 'ink' : 'mute'} style={{ flexShrink: 1 }}>
            {words}
          </Words>
          <Icon icon={opens.open ? CaretUpIcon : CaretDownIcon} weight="bold" size={12} color={hovered ? c.ink : c.mute} />
        </>
      )}
    </Target>
  );
}

function Behind({ w, piece, onOpen }: { w: WaitWords; piece: Piece; onOpen: (id: string) => void }) {
  return (
    <View role="listitem">
      <Target to={{ onPress: () => onOpen(piece.id) }} style={{ minHeight: 44, paddingVertical: 4, justifyContent: 'center' }}>
        {({ hovered }) => (
          <>
            <Words as="note" record style={hovered ? { textDecorationLine: 'underline' } : undefined}>
              {piece.name}
            </Words>
            {piece.owners.length > 0 ? (
              <Words as="small" tone="mute">
                {w.named(piece.owners.map((p) => p.name))}
              </Words>
            ) : null}
          </>
        )}
      </Target>
    </View>
  );
}

function Moves({ move, lit, landing }: { move: Move; lit: boolean; landing: string }) {
  if ('did' in move) return <Done {...move.did} landing={landing} />;
  const { words, onPress, waiting } = move;
  return lit ? (
    <Go onPress={onPress} waiting={waiting} landing={landing}>
      {words}
    </Go>
  ) : (
    <Second onPress={onPress} waiting={waiting} landing={landing}>
      {words}
    </Second>
  );
}

/** How it stands: how late; its date with the day it is expected; or its date. */
function standsOf(w: WaitWords, { piece, stands }: Wait): Bit[] {
  if (piece.delivered) return [{ words: w.delivered(piece.delivered) }];
  const comma: Bit = { words: w.comma, tone: 'mute' };
  const said = piece.word?.expected;
  if (stands === 'late') return [{ words: w.late(piece.lateBy), tone: 'late', strong: true }, ...(said ? [comma, { words: w.lands(said) }] : [])];
  if (piece.owesNoDay) return [];
  const due: Bit = { words: w.due(piece.due, piece.otherDue), tone: 'mute' };
  if (stands !== 'miss') return [due];
  const lands = said ?? piece.lands;
  return [due, comma, lands && lands > (piece.otherDue ?? piece.due) ? { words: w.lands(lands), strong: true } : { words: w.risk, tone: 'risk', strong: true }];
}

/** Before the names: the one there is, or how many of them. */
function Round({ people, parties }: Pick<Wait, 'people' | 'parties'>) {
  const { c, locale } = useLook();
  const all = [...people, ...parties.map((name) => ({ name, initials: initialsOf(name), side: 'client' as const, photo: undefined }))];
  if (all.length < 2) return <Face initials={all[0]?.initials} side={all[0]?.side} photo={all[0]?.photo} size="tile" />;
  const across = marks.face.tile;
  return (
    <View aria-hidden style={{ width: across, minHeight: across, borderRadius: across / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: c.faceUs }}>
      <Words as="note" weight="600" figures piece grows={1.25} style={{ color: c.onFaceUs }}>
        {formatNumber(locale, all.length)}
      </Words>
    </View>
  );
}
