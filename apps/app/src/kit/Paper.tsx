import { createContext, useCallback, useContext, useEffect, useId, useMemo, useState, type ReactNode } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import type { StyleName } from '@almodeer/tokens';
import { web } from '../ui/web';
import { PageArea, usePageWidth } from './Brief';
import { useScroller } from './frame/FrameTop';
import { PIECE, TOP_BAR, TopBar } from './frame/TopBar';
import { useKeptClear } from './frame/room';
import { Fade } from './Fade';
import { Ground } from './Ground';
import { useLook } from './look';
import { settleNotes, type NotePlace } from './notes';
import { Words } from './Words';

/** The sheet, its margins inside, the notes' column, and the outline before it. */
const SHEET = 720;
const INSIDE = { desktop: 72, tablet: 48, phone: 20 } as const;
const NOTES = 300;
const OUTLINE = 156;
/** Under this width of its content the page has no column of notes. */
const WITH_NOTES = 1000;
/** A card's room above and below its words. */
const CARD = { above: 15, below: 14 };

export interface PaperProps {
  /** The document's name. */
  name: string;
  /** How far it has come, in a word or two. On a phone it stands under the name. */
  state?: string;
  /** The same as steps, where a desktop has the room for them. They take the place of `state`. */
  steps?: ReactNode;
  back?: ReactNode;
  /** What is rarely needed, then the one action. On a phone only the first of these belongs here. */
  end?: ReactNode;
  /** The document's parts, 156 wide, where a desktop has the room. */
  outline?: ReactNode;
  /** Over the sheet and under it, without being part of it: a way to its parts, or what may be added. */
  above?: ReactNode;
  below?: ReactNode;
  /** On a phone, what takes the tab bar's place: the one action, and Deputy. */
  foot?: ReactNode;
  /** The parts of the sheet (`Part`). */
  children: ReactNode;
}

interface SheetPlace {
  /** The width of the words. */
  words: number;
  inside: number;
  /** Between the sheet and its notes; nothing where the page has no column of them. */
  gap: number | null;
  put: (note: NotePlace) => void;
  drop: (key: string) => void;
  moved: Record<string, number>;
}

const SheetContext = createContext<SheetPlace | null>(null);

/**
 * A page where a document is the thing. The sheet its reader gets lies on a quiet ground, starting where a brief's
 * large thing starts; what is said about it stands beside it. A phone shows the sheet alone, from edge to edge.
 */
export function Paper({ name, state, steps, back, end, outline, above, below, foot, children }: PaperProps) {
  const { c, columns, dir, layout, lift } = useLook();
  const { page, measure } = usePageWidth();
  const scroller = useScroller();
  const kept = useKeptClear();
  const [bar, setBar] = useState(TOP_BAR);
  const [notes, setNotes] = useState<Record<string, NotePlace>>({});
  const phone = layout === 'phone';
  const inside = INSIDE[layout];
  const beside = !phone && page.width >= WITH_NOTES;
  const outlined = !!outline && layout === 'desktop';
  const gap = outlined ? 32 : 44;
  const taken = (outlined ? OUTLINE + gap : 0) + (beside ? NOTES + gap : 0);
  const sheet = layout === 'desktop' ? Math.min(SHEET, page.width - taken) : page.width + (phone ? columns.start + columns.end : 0);

  const put = useCallback((note: NotePlace) => {
    setNotes((was) => {
      const now = was[note.key];
      return now && now.y === note.y && now.height === note.height ? was : { ...was, [note.key]: note };
    });
  }, []);
  const drop = useCallback((key: string) => setNotes(({ [key]: _gone, ...rest }) => rest), []);
  const place = useMemo<SheetPlace>(
    () => ({ words: sheet - inside * 2, inside, gap: beside ? gap : null, put, drop, moved: settleNotes(Object.values(notes)) }),
    [sheet, inside, beside, gap, put, drop, notes],
  );

  const line = phone ? (
    <TopBar back={back} head={<PaperHead name={name} state={state} />} end={end} height={bar} onHeight={setBar} />
  ) : (
    <Ground of="quiet" style={web({ position: 'sticky', top: -20, zIndex: 12 })}>
      <View style={{ paddingStart: columns.start, paddingEnd: columns.end, direction: dir }}>
        <View style={{ width: '100%', maxWidth: sheet + taken, alignSelf: 'center', minHeight: 76, paddingTop: 32, flexDirection: 'row', alignItems: 'center', columnGap: layout === 'desktop' ? 20 : 12 }}>
          {back}
          <Words as="name" heading={1} landing>
            {name}
          </Words>
          {layout === 'desktop' && steps ? (
            steps
          ) : state ? (
            <Words as="note" tone="mute">
              {state}
            </Words>
          ) : null}
          {end ? <View style={{ marginStart: 'auto', flexDirection: 'row', alignItems: 'center', columnGap: 20 }}>{end}</View> : null}
        </View>
      </View>
    </Ground>
  );
  return (
    <PageArea page={page}>
      <Ground of="quiet" style={{ flex: 1, direction: dir }}>
        {phone ? line : null}
        <ScrollView ref={scroller} stickyHeaderIndices={phone || Platform.OS === 'web' ? undefined : [0]} style={[{ flex: 1 }, kept, phone ? web({ scrollPaddingTop: bar + 16 }) : null]} contentContainerStyle={{ paddingTop: phone ? bar : 0, paddingBottom: phone ? (foot ? 120 : 40) : 96 }}>
          {phone ? null : line}
          <View style={phone ? null : { marginTop: 20, paddingStart: columns.start, paddingEnd: columns.end }}>
            <View onLayout={phone ? undefined : measure}>
              <View style={{ alignSelf: 'center', flexDirection: 'row', columnGap: gap }}>
                {outlined ? <View style={{ width: OUTLINE }}>{outline}</View> : null}
                <View style={{ width: sheet }}>
                  {above ? <View style={phone ? { paddingTop: 4, paddingBottom: 16, paddingHorizontal: inside } : { marginBottom: 20 }}>{above}</View> : null}
                  <Ground
                    of="raised"
                    style={[
                      { paddingTop: phone ? 28 : 56, paddingBottom: phone ? 32 : 64, paddingHorizontal: inside },
                      phone ? { borderTopWidth: above ? 1 : 0, borderBottomWidth: 1, borderColor: c.hair } : { borderRadius: 4, boxShadow: lift },
                    ]}
                  >
                    <SheetContext.Provider value={place}>{children}</SheetContext.Provider>
                  </Ground>
                  {below ? <View style={{ paddingTop: 20, paddingHorizontal: phone ? inside : 0 }}>{below}</View> : null}
                </View>
                {beside ? <View style={{ width: NOTES }} /> : null}
              </View>
            </View>
          </View>
        </ScrollView>
        {/* The sheet passes out of sight before the foot, and none of its words show beside it. */}
        {phone && foot ? (
          <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, start: 0, end: 0 }}>
            <Fade height={124} over={36} />
          </View>
        ) : null}
        {phone && foot ? <View style={{ position: 'absolute', bottom: 18, start: 16, end: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>{foot}</View> : null}
      </Ground>
    </PageArea>
  );
}

/** A paper on a phone is a page of its own, so its name and its state stand where the project's do on another. */
function PaperHead({ name, state }: Pick<PaperProps, 'name' | 'state'>) {
  const { letters } = useLook();
  return (
    <View style={{ minHeight: PIECE, justifyContent: 'center', paddingVertical: 4, paddingHorizontal: 18 }}>
      <Words weight="600" heading={1} landing balance={false} style={{ lineHeight: letters('body').fontSize * 1.3125 }}>
        {name}
      </Words>
      {state ? (
        <Words as="small" tone="mute">
          {state}
        </Words>
      ) : null}
    </View>
  );
}

export interface PartNote {
  words: ReactNode;
  /** It asks for an answer, so it is a raised card. A note that is only worth knowing is plain words. */
  asks?: boolean;
  /** What it is level with: the part's first line, in this style, or a line whose middle is this far down the part. */
  at?: StyleName | number;
}

/** A part of the sheet, 40 under the one before. Its note stands beside it, or under it as a strip where the page has no column. */
export function Part({ note, first = false, children }: { note?: PartNote; first?: boolean; children: ReactNode }) {
  const sheet = useContext(SheetContext);
  if (!sheet) throw new Error('Part outside Paper');
  const { layout } = useLook();
  const [top, setTop] = useState<number | null>(null);
  return (
    <View onLayout={(e) => setTop(e.nativeEvent.layout.y)} style={{ marginTop: first ? 0 : layout === 'phone' ? 32 : 40 }}>
      {children}
      {note ? sheet.gap === null ? <Strip>{note.words}</Strip> : top === null ? null : <Beside sheet={sheet} note={note} part={top} /> : null}
    </View>
  );
}

function Strip({ children }: { children: ReactNode }) {
  const { c, layout } = useLook();
  const { inside } = useContext(SheetContext)!;
  return (
    <Ground of="quiet" style={{ marginTop: 18, marginHorizontal: -inside, paddingHorizontal: inside, paddingVertical: layout === 'tablet' ? 8 : 14, borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.hair }}>
      {children}
    </Ground>
  );
}

/** A note in the column, joined to its words by a line. Where it had to go lower, the line bends back to them. */
function Beside({ sheet, note, part }: { sheet: SheetPlace; note: PartNote; part: number }) {
  const { c, lift, letters } = useLook();
  const key = useId();
  const [height, setHeight] = useState(0);
  const { put, drop, moved } = sheet;
  const gap = sheet.gap ?? 0;
  const at = note.at ?? 'name';
  // The middle of the note's first line stands level with the middle of the line it is about.
  const first = letters('note').lineHeight / 2 + (note.asks ? CARD.above : 0);
  const start = (typeof at === 'number' ? at : letters(at).lineHeight / 2) - first;
  const y = part + start;
  useEffect(() => {
    if (height > 0) put({ key, y, height: height + (note.asks ? CARD.above + CARD.below : 0) });
  }, [put, key, y, height, note.asks]);
  useEffect(() => () => drop(key), [drop, key]);
  const off = moved[key] ?? 0;
  // The line ends at a card's edge, or 10 before plain words.
  const clear = note.asks ? 0 : 10;
  const line = { position: 'absolute', backgroundColor: c.control } as const;
  const from = -gap + 8;
  const words = <View onLayout={(e) => setHeight(Math.ceil(e.nativeEvent.layout.height))}>{note.words}</View>;
  return (
    <View style={{ position: 'absolute', top: start + off, start: sheet.words + sheet.inside + gap, width: NOTES }}>
      {off === 0 ? (
        <View style={[line, { top: first - 0.75, start: from, width: gap - 8 - clear, height: 1.5 }]} />
      ) : (
        <>
          <View style={[line, { top: first - 0.75 - off, start: from, width: gap - 24, height: 1.5 }]} />
          <View style={[line, { top: first - 0.75 - off, start: from + gap - 25.5, width: 1.5, height: off + 1.5 }]} />
          <View style={[line, { top: first - 0.75, start: from + gap - 24, width: 16 - clear, height: 1.5 }]} />
        </>
      )}
      {note.asks ? (
        <Ground of="raised" style={{ paddingTop: CARD.above, paddingHorizontal: 16, paddingBottom: CARD.below, borderRadius: 16, boxShadow: lift }}>
          {words}
        </Ground>
      ) : (
        words
      )}
    </View>
  );
}
