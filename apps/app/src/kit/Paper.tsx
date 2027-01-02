import { createContext, Fragment, useCallback, useContext, useEffect, useId, useMemo, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Platform, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent, type ViewProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { interpolate, type Locale } from '@almodeer/i18n';
import { BAR_GROWS, bandPad, corners, WIDE, type StyleName } from '@almodeer/tokens';
import { Icon } from '../ui/Icon';
import { CaretLeftIcon } from '../ui/icons';
import { domProps, isWeb, web } from '../ui/web';
import { BESIDE_TOOLS } from './besideTools';
import { PageArea, type Page } from './Page';
import { slides } from './frame/useAside';
import { useScroller } from './frame/FrameTop';
import { BehindGlass, OverThePage } from './frame/Glass';
import { PIECE, TOP_BAR, TopBar, useHeadGrowth } from './frame/TopBar';
import { PageInFrameContext, useKeptClear } from './frame/room';
import { Fade } from './Fade';
import { Ground } from './Ground';
import type { Way } from './hand';
import { Speaks, useLook, type Look } from './look';
import { GroundBehind, PageGround } from './PageGround';
import { AsPage, useTiled } from './tiles/look';
import { useHeadRoom } from './tiles/TilePage';
import { useEdges } from './tiles/useEdges';
import { useRealWidth } from './tiles/useRealWidth';
import { APART, settleNotes, type NotePlace } from './notes';
import { BackTo } from './parts/BackTo';
import { Target } from './Target';
import { Words } from './Words';

/** The sheet, its margins inside, the notes' column, and the outline before it. */
const SHEET = 720;
const INSIDE = { desktop: 72, tablet: 48, phone: 20 } as const;
const NOTES = 300;
/** What stands beside the sheet as cards has the room that the sheet leaves, as far as this. */
const CARDS = 480;
const OUTLINE = 156;
/** Sheets that lie beside each other are as wide together as this. */
const ACROSS = 1120;
/** Printed, the page is this sheet and nothing beside it (`theme/onPaper.web.ts`). */
const ITSELF = isWeb ? { dataSet: { sheet: '' } } : {};
/** Under this width of its content the page has no column of notes. */
const WITH_NOTES = 1000;
/** Under this width of the sheet its outline gives up its room, and the page shows it as a list that opens. */
const LEAST = 600;
/** With this much of its row to spare a paper stands in the middle of it. With less it starts at the edge its page's name starts at. */
const SPARE = 200;
/** The line at the head of the page, and what is left of it once the page has scrolled. */
const HEAD = { height: 73, under: 13 } as const;
/** A name longer than this has the next size, so that its line has room for what stands beside it. */
const LONG = { desktop: 32, other: 16 };
/** A card's room above and below its words. */
const CARD = { above: 15, below: 14 };

export interface PaperProps {
  /** The document's name. */
  name: string;
  /** How far it has come, in a word or two. On a phone it stands under the name. */
  state?: string;
  /** The same as steps, where a desktop's window has the room for them beside the name and what can be done. They take the place of `state`. */
  steps?: ReactNode;
  /** Which version of it this is, and the way to the others: beside its name, in the place of `state`. A phone says `state`. */
  version?: ReactNode;
  back?: Way;
  /** What is rarely needed, then the one action. On a phone only the first of these belongs here. */
  end?: ReactNode;
  /** The document's parts, 156 wide, where a desktop has the room. */
  outline?: ReactNode;
  /** The document's own language, which its sheet is set in. What stands beside it speaks the reader's. */
  language?: Locale;
  /** What the sheet itself is called, for someone who can't see it, where the page has another name. */
  label?: string;
  /** Over the sheet and under it, without being part of it: a way to its parts, or what may be added. `outlined` says that the outline has its own room. */
  above?: ReactNode | ((outlined: boolean) => ReactNode);
  /** `beside`: whether the page has a column of notes. */
  below?: ReactNode | ((beside: boolean) => ReactNode);
  /** What the column of notes says of the whole document: giving it to someone, who has it, what was asked about it. Notes stand clear of it. With no column it stands over the sheet. */
  aside?: ReactNode | ((beside: boolean, width: number) => ReactNode);
  /** With no column, `aside` stands under the sheet: what is known of a file comes after the file. */
  after?: boolean;
  /** `aside` is `BesideCards`: the column takes the room that the sheet leaves, up to 480. */
  cards?: boolean;
  /** The sheet is the pages of a file as they were stored, each with its own margins. */
  stored?: boolean;
  /** Not one sheet but several beside each other, as slides are. Each brings its own ground, and they have the notes' room too, so `aside` stands over them. */
  across?: boolean;
  /** Nothing else stands in the column, so it follows whoever reads down the sheet. */
  follows?: boolean;
  /** On a phone, what takes the tab bar's place: the one action, and Deputy. */
  foot?: ReactNode;
  /** The foot stands alone for now, as a field to find words in does, and Deputy waits. */
  footAlone?: boolean;
  /** For whoever has only this: no name over the sheet but its own title, and no notes. `end` stands over it, and goes with the page. What it has to say to them is its `aside`. */
  alone?: boolean;
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
  onScroll?: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  /** The parts of the sheet (`Part`), or its clauses. */
  children: ReactNode;
}

/** From this wide a window on, the head has room for the steps of a paper between its name and what can be done. */
const STEPPED = 1280;

/** The stretch of the column that an open card stands over, from the sheet's top. */
interface Covered {
  key: string;
  y: number;
  height: number;
}

export interface SheetPlace {
  /** The width of the words. */
  words: number;
  inside: number;
  /** Between the sheet and its notes; nothing where the page has no column of them. */
  gap: number | null;
  /** How wide that column is. */
  notes: number;
  /** The reader's language, which the notes are in. */
  reader: Locale;
  /** How far down the page's headings the sheet's own title is: under the page's name, or that name itself. */
  title: 1 | 2;
  put: (note: NotePlace) => void;
  drop: (key: string) => void;
  moved: Record<string, number>;
  covered: Covered | null;
  cover: (by: Covered | string) => void;
}

export const SheetContext = createContext<SheetPlace | null>(null);

/** What stands in a sheet needs to know of it. */
export function useSheet(): SheetPlace {
  const sheet = useContext(SheetContext);
  if (!sheet) throw new Error('A part of a sheet outside Paper');
  return sheet;
}

/**
 * A page where a document is the thing. The sheet its reader gets lies on the ground every page has, under the head every
 * page has, and starts at the same edge, or stands in the middle of a wide window; what is said about it stands beside it. A phone
 * shows the sheet alone, from edge to edge.
 */
export function Paper(props: PaperProps) {
  const look = useLook();
  return (
    <PageGround>
      <OnGround {...props} page={look} />
    </PageGround>
  );
}

function OnGround({ name, state, steps, version, back, end, outline, language, label, above, below, aside: says, after = false, cards = false, stored = false, across = false, follows = false, foot, footAlone = false, alone = false, scrollRef, onScroll, page: own, children }: PaperProps & { /** The look of a page of its own, which the sheet and what stands beside it keep. */ page: Look }) {
  const { dir, layout, locale, paper, scale, window } = useLook();
  const { c, columns, lift } = own;
  // With larger letters the page's one line takes two, and nothing in it is cut.
  const large = scale > 1.4;
  /** A desktop's narrow window has the state under the name, and never the steps. */
  const narrow = layout === 'desktop' && !large && window.width < STEPPED * scale;
  const stepped = !!steps && layout === 'desktop' && !narrow;
  const between = layout === 'desktop' ? 20 : 12;
  const phone = layout === 'phone';
  const { sides } = useHeadRoom();
  // With more contrast asked for the sheet has a line round it, as a tile has: outside it, since what lies across it would cover one.
  const { line: round } = useTiled();
  // Its edge is the tiles' own, but for a page that somebody has without the app round it.
  const edges = useEdges();
  const [start, far] = alone ? [columns.end, columns.end] : phone ? [columns.start, columns.end] : [edges.start, edges.end];
  const { width, ...measured } = useRealWidth(window.width - start - far);
  const page = useMemo<Page>(() => ({ width, wide: width / scale >= WIDE, pad: bandPad[layout] }), [width, scale, layout]);
  const scroller = useScroller(scrollRef);
  const frame = useContext(PageInFrameContext);
  const dock = footAlone ? null : frame.dock;
  const kept = useKeptClear();
  const { top } = useSafeAreaInsets();
  const [bar, setBar] = useState(TOP_BAR);
  const [notes, setNotes] = useState<Record<string, NotePlace>>({});
  const [covered, setCovered] = useState<Covered | null>(null);
  /** The sheet passes under the line at the head now, which gets its veil then. */
  const [passes, setPasses] = useState(false);
  const inside = INSIDE[layout];
  const beside = layout === 'desktop' && !across && (!alone || !!says) && page.width >= WITH_NOTES;
  /** Where the sheet starts in its column, under whatever stands over it. */
  const [from, setFrom] = useState(0);
  const outlined = !!outline && layout === 'desktop' && !large && page.width - (OUTLINE + 32) - (beside ? NOTES + 32 : 0) >= LEAST;
  const gap = outlined ? 32 : 44;
  const taken = (outlined ? OUTLINE + gap : 0) + (beside ? NOTES + gap : 0);
  const sheet = layout === 'desktop' ? Math.min(across ? ACROSS : SHEET, page.width - taken) : page.width + (phone ? columns.start + columns.end : 0);
  /** What lies on the ground without a sheet of the page's own keeps only a phone's edges. */
  const margin = stored || (across && !phone) ? 0 : inside;

  const put = useCallback((note: NotePlace) => {
    setNotes((was) => {
      const now = was[note.key];
      return now && now.y === note.y && now.height === note.height ? was : { ...was, [note.key]: note };
    });
  }, []);
  const drop = useCallback((key: string) => setNotes(({ [key]: _gone, ...rest }) => rest), []);
  const cover = useCallback(
    (by: Covered | string) =>
      setCovered((was) => {
        if (typeof by === 'string') return was?.key === by ? null : was;
        return was && was.key === by.key && was.y === by.y && was.height === by.height ? was : by;
      }),
    [],
  );
  const column = cards ? Math.max(NOTES, Math.min(CARDS, page.width - sheet - (taken - NOTES))) : NOTES;
  const spare = page.width - sheet - taken - (beside ? column - NOTES : 0);
  const aside = typeof says === 'function' ? says(beside, beside ? column : phone ? sheet - inside * 2 : sheet) : says;
  const under = typeof below === 'function' ? below(beside) : below;
  const place = useMemo<SheetPlace>(
    () => ({ words: sheet - margin * 2, inside: margin, gap: beside ? gap : null, notes: column, reader: locale, title: alone ? 1 : 2, put, drop, moved: settleNotes(Object.values(notes)), covered, cover }),
    [sheet, margin, beside, gap, column, locale, alone, put, drop, notes, covered, cover],
  );
  const speaks = language ?? locale;
  const over = typeof above === 'function' ? above(outlined) : above;

  const line = alone ? (
    <View {...slides} style={{ width: phone ? '100%' : sheet + taken, alignSelf: 'center', minHeight: phone ? 56 : HEAD.height, paddingTop: phone ? 0 : HEAD.under, paddingHorizontal: phone ? inside : 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'flex-end', columnGap: 24, direction: dir }}>{end}</View>
  ) : phone ? (
    <TopBar back={back ? <PhoneBack {...back} /> : null} head={<PaperHead name={name} state={state} />} end={end} height={bar} onHeight={setBar} within />
  ) : (
    <View style={web({ position: 'sticky', top: -HEAD.under, zIndex: 12 })}>
      {passes ? <GroundBehind above={HEAD.under} /> : null}
      <View {...slides} style={{ paddingStart: start + sides, paddingEnd: far + sides, direction: dir }}>
        <View style={{ width: '100%', minHeight: HEAD.height, paddingTop: 17, flexDirection: 'row', alignItems: 'center', alignContent: 'center', flexWrap: 'wrap', columnGap: between, rowGap: 4, ...(large ? { paddingBottom: 8 } : null) }}>
          {back ? <BackTo {...back} /> : null}
          <View style={[narrow ? { flexShrink: 1 } : { flexShrink: 1, flexDirection: 'row', flexWrap: large ? 'wrap' : 'nowrap', alignItems: 'center', columnGap: between }, large ? null : BESIDE_TOOLS]}>
            <Words as={name.length > LONG[layout === 'desktop' ? 'desktop' : 'other'] ? 'title' : 'lead'} heading={1} landing record="longer" style={{ flexShrink: 1 }}>
              {name}
            </Words>
            {state && !version && !stepped ? (
              <Words as="note" tone="mute">
                {state}
              </Words>
            ) : null}
          </View>
          {version}
          {stepped ? steps : null}
          {end ? <View style={{ marginStart: 'auto', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', columnGap: 20, ...(large ? { flexWrap: 'wrap', rowGap: 8 } : null) }}>{end}</View> : null}
        </View>
      </View>
    </View>
  );
  return (
    <PageArea page={page}>
      <OverThePage>
        {/* In the app the frame's main region holds the page; a page that somebody has alone is all there is. */}
        <View role={alone ? 'main' : undefined} style={{ flex: 1, direction: dir }}>
          {phone && !alone ? <AsPage look={own}>{line}</AsPage> : null}
          <BehindGlass>
            <ScrollView ref={scroller} onScroll={(e) => { setPasses(e.nativeEvent.contentOffset.y > HEAD.under); onScroll?.(e); }} scrollEventThrottle={60} stickyHeaderIndices={phone || alone || Platform.OS === 'web' ? undefined : [0]} style={[{ flex: 1 }, kept, phone && !alone ? web({ scrollPaddingTop: bar + 16 }) : null]} contentContainerStyle={{ paddingTop: alone ? top : phone ? bar : 0, paddingBottom: phone ? (foot || dock ? 120 : 40) : 96 }}>
              {phone && !alone ? null : line}
              <AsPage look={own}>
                <View {...slides} style={phone ? null : { marginTop: 12, paddingStart: start, paddingEnd: far }}>
                  <View {...(phone ? null : measured)}>
                    <View style={{ alignSelf: alone || phone || spare >= SPARE ? 'center' : 'flex-start', flexDirection: 'row', columnGap: gap }}>
                      {outlined ? (
                        <View style={[{ width: OUTLINE, alignSelf: 'flex-start' }, web({ position: 'sticky', top: HEAD.height, maxHeight: `calc(100vh - ${HEAD.height + 24}px)`, overflowY: 'auto', scrollbarWidth: 'none' })]}>{outline}</View>
                      ) : null}
                      {/* Its notes stand over the column's own room, so whatever is under them takes no press. */}
                      <View style={{ width: sheet, zIndex: 1 }}>
                        {over ? <View style={phone ? { paddingTop: 4, paddingBottom: 16, paddingHorizontal: inside } : { marginBottom: 20 }}>{over}</View> : null}
                        {aside && !beside && !after ? <View style={phone ? { paddingTop: 12, paddingBottom: 28, paddingHorizontal: inside } : { marginBottom: 28 }}>{aside}</View> : null}
                        <Sheet
                          none={stored || across}
                          onLayout={(e) => setFrom(e.nativeEvent.layout.y)}
                          {...ITSELF}
                          role="article"
                          aria-label={label ?? name}
                          {...domProps({ lang: speaks, dir: speaks === 'ar' ? 'rtl' : 'ltr' })}
                          style={[
                            { direction: speaks === 'ar' ? 'rtl' : 'ltr' },
                            { paddingHorizontal: margin },
                            stored || across || paper ? null : { paddingTop: phone ? 28 : 56, paddingBottom: phone ? 32 : 64 },
                            across || paper ? null : phone ? { borderTopWidth: over || (aside && !after) || alone ? 1 : 0, borderBottomWidth: 1, borderColor: c.hair } : stored ? null : { borderRadius: 4, boxShadow: round ? `0px 0px 0px 1.5px ${round}` : lift },
                          ]}
                        >
                          <SheetContext.Provider value={place}>
                            <Speaks language={speaks}>{children}</Speaks>
                          </SheetContext.Provider>
                        </Sheet>
                        {under ? <View style={{ paddingTop: 20, paddingHorizontal: phone ? inside : 0 }}>{under}</View> : null}
                        {aside && !beside && after ? <View style={{ paddingTop: phone ? 28 : 32, paddingHorizontal: phone ? inside : 0 }}>{aside}</View> : null}
                      </View>
                      {beside ? <View style={{ width: column, paddingTop: aside && !cards ? 4 : 0 }}>{!aside ? null : follows ? <View style={web({ position: 'sticky', top: alone ? 24 : HEAD.height + 4 })}>{aside}</View> : <Head from={(cards ? 0 : 4) - from} put={put} drop={drop}>{aside}</Head>}</View> : null}
                    </View>
                  </View>
                </View>
              </AsPage>
            </ScrollView>
          </BehindGlass>
          {/* The sheet passes out of sight before the foot, and none of its words show beside it. */}
          {phone && (foot || dock) ? (
            <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, start: 0, end: 0 }}>
              <Fade height={124} over={36} />
            </View>
          ) : null}
          {phone && (foot || dock) ? (
            <View pointerEvents="box-none" style={{ position: 'absolute', bottom: 18, start: 16, end: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 10 }}>
              {foot ? <View style={{ flex: 1, minWidth: 0 }}>{foot}</View> : null}
              {dock}
            </View>
          ) : null}
        </View>
      </OverThePage>
    </PageArea>
  );
}

/** The sheet's own white. The pages of a stored file, and sheets beside each other, bring theirs. */
function Sheet({ none, ...rest }: ViewProps & { none: boolean }) {
  return none ? <View {...rest} /> : <Ground of="raised" {...rest} />;
}

/** What stands at the head of the column keeps its room there, as a note does. */
function Head({ from, put, drop, children }: Pick<SheetPlace, 'put' | 'drop'> & { from: number; children: ReactNode }) {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (height > 0) put({ key: 'head', y: from, height });
  }, [put, from, height]);
  useEffect(() => () => drop('head'), [drop]);
  return <View onLayout={(e) => setHeight(Math.ceil(e.nativeEvent.layout.height))}>{children}</View>;
}

function PhoneBack({ words, ...to }: Way) {
  const { c, m } = useLook();
  return (
    <Target to={to} aria-label={interpolate(m.nav.back, { page: words })} style={{ width: 44, height: 44, marginStart: -8, alignItems: 'center', justifyContent: 'center' }}>
      <Icon icon={CaretLeftIcon} weight="bold" directional color={c.ink} />
    </Target>
  );
}

/** A paper on a phone is a page of its own, so its name and its state stand where the project's do on another. */
function PaperHead({ name, state }: Pick<PaperProps, 'name' | 'state'>) {
  const { scale } = useLook();
  const air = scale > BAR_GROWS ? 12 : 18;
  const grows = useHeadGrowth([{ words: name, as: 'body', weight: '600' }, ...(state ? [{ words: state, as: 'small' as const }] : [])], air * 2);
  return (
    <View style={{ minHeight: PIECE, justifyContent: 'center', paddingVertical: 4, paddingHorizontal: air }}>
      <Words tight weight="600" heading={1} landing balance={false} record grows={grows}>
        {name}
      </Words>
      {state ? (
        <Words as="small" tone="mute" balance grows={grows}>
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
  /** One of many that stand as close as the clauses do: its line back to its words shows only while it is `lit`. */
  line?: { lit: boolean };
  /** What opened from it: a card on its own line, over the column. It moves no neighbour, and those it would cut through step back. */
  over?: ReactNode;
}

/** How far down the sheet the words round it start, for a note about a line inside a part. */
const Down = createContext(0);

/** One of the notes about a line. `spot` is what a way to it leads to: its line where it stands beside it, itself where it stands under it. */
export interface LineNote extends PartNote {
  key: string;
  spot?: Ref<ComponentRef<typeof View>> | undefined;
}

/**
 * Words somewhere in a part of the sheet, as wide as the sheet's own, with what is said about them level with their first
 * line. With no column it stands under them. What holds several of these is one itself, with no note, so each knows its place.
 */
export function Noted({ notes = [], ref, role, listed = false, style, children }: { notes?: readonly LineNote[] | undefined; ref?: Ref<ComponentRef<typeof View>> | undefined; role?: 'list' | 'listitem' | 'table' | 'row' | undefined; /** Several items of a list laid beside each other: what is said of them is an item after them. */ listed?: boolean; style?: ViewStyle | undefined; children: ReactNode }) {
  const sheet = useSheet();
  const from = useContext(Down);
  const [top, setTop] = useState<number | null>(null);
  const beside = sheet.gap !== null;
  const row = role === 'row';
  // A list, a table and a row hold their own lines and cells and nothing else, so what is said of the whole of one stands
  // outside it: under it, or, beside a row, as one more cell of that row.
  const holds = role === 'list' || role === 'table' || row;
  const lines = <Down.Provider value={from + (top ?? 0)}>{children}</Down.Provider>;
  const as = row ? 'cell' : listed ? 'listitem' : undefined;
  const said = notes.map(({ key, spot, ...note }) =>
    !beside ? (
      <View key={key} ref={spot} role={row ? 'row' : undefined}>
        <View role={as}>
          <Strip>{note.words}</Strip>
        </View>
      </View>
    ) : (
      <Fragment key={key}>
        <View ref={spot} style={{ position: 'absolute', top: 0 }} />
        {top === null ? null : <Beside note={{ at: 'body', ...note }} part={from + top} as={as} />}
      </Fragment>
    ),
  );
  return (
    <View ref={ref} role={holds ? undefined : role} onLayout={(e) => setTop(e.nativeEvent.layout.y)} style={holds ? undefined : style}>
      {holds ? (
        <View role={role} style={style}>
          {lines}
          {row && beside ? said : null}
        </View>
      ) : (
        lines
      )}
      {row && beside ? null : said}
    </View>
  );
}

/** A part of the sheet, 40 under the one before. Its note stands beside it, or under it as a strip where the page has no column. */
export function Part({ note, first = false, ref, children }: { note?: PartNote; first?: boolean; /** What a way through the paper leads to. */ ref?: Ref<ComponentRef<typeof View>> | undefined; children: ReactNode }) {
  const sheet = useSheet();
  const { layout } = useLook();
  const [top, setTop] = useState<number | null>(null);
  return (
    <View ref={ref} onLayout={(e) => setTop(e.nativeEvent.layout.y)} style={{ marginTop: first ? 0 : layout === 'phone' ? 32 : 40 }}>
      <Down.Provider value={top ?? 0}>{children}</Down.Provider>
      {note ? sheet.gap === null ? <Strip>{note.words}</Strip> : top === null ? null : <Beside note={note} part={top} /> : null}
    </View>
  );
}

/** What is said about words, under them, where the page has no column for it: across the sheet, in the reader's own language. */
export function Strip({ children }: { children: ReactNode }) {
  const { c, layout } = useLook();
  const { inside, reader } = useSheet();
  const dir = reader === 'ar' ? 'rtl' : 'ltr';
  return (
    <Speaks language={reader}>
      <Ground
        of="quiet"
        role="note"
        {...domProps({ lang: reader, dir })}
        style={{ direction: dir, marginTop: 18, marginHorizontal: -inside, paddingHorizontal: inside, paddingVertical: layout === 'tablet' ? 8 : 14, borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.hair }}
      >
        {children}
      </Ground>
    </Speaks>
  );
}

/** A note in the column, joined to its words by a line. Where it had to go lower, the line bends back to them. */
export function Beside({ note, part, as }: { note: PartNote; part: number; /** Within a table's row, which holds cells alone, or a list, which holds items alone. */ as?: 'cell' | 'listitem' | undefined }) {
  const { c, lift, float, letters } = useLook();
  const sheet = useSheet();
  const key = useId();
  const [height, setHeight] = useState(0);
  const [tall, setTall] = useState(0);
  const { put, drop, moved, covered, cover, reader } = sheet;
  const gap = sheet.gap ?? 0;
  const at = note.at ?? 'name';
  // The middle of the note's first line stands level with the middle of the line it is about.
  const first = letters('note', { script: reader }).lineHeight / 2 + (note.asks ? CARD.above : 0);
  const start = (typeof at === 'number' ? at : letters(at).lineHeight / 2) - first;
  const y = part + start;
  const apart = note.line ? APART.lines : undefined;
  useEffect(() => {
    if (height > 0) put({ key, y, height: height + (note.asks ? CARD.above + CARD.below : 0), apart });
  }, [put, key, y, height, note.asks, apart]);
  useEffect(() => () => drop(key), [drop, key]);
  const off = moved[key] ?? 0;
  const open = !!note.over;
  const top = y + off - CARD.above;
  useEffect(() => {
    if (open && tall > 0) cover({ key, y: top, height: tall });
    else cover(key);
  }, [cover, key, open, top, tall]);
  useEffect(() => () => cover(key), [cover, key]);
  const under = !!covered && covered.key !== key && y + off + height > covered.y && y + off < covered.y + covered.height;
  // The line ends at a card's edge, or 10 before plain words.
  const clear = note.asks || open ? 0 : 10;
  // A note a few points lower than its line is still beside it: a step so small in the line would only look like a slip.
  const bent = off > 7;
  const joined = !note.line || note.line.lit || open;
  const line = { position: 'absolute', backgroundColor: c.control } as const;
  const from = -gap + (note.line ? 2 : 8);
  const dir = reader === 'ar' ? 'rtl' : 'ltr';
  return (
    <Speaks language={reader}>
      <View pointerEvents="box-none" role={as} {...domProps({ lang: reader, dir })} style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, direction: dir }}>
        <View role="note" style={[{ position: 'absolute', top: start + off, start: sheet.words + sheet.inside + gap, width: sheet.notes }, under ? { opacity: 0, pointerEvents: 'none' } : null, under ? web({ visibility: 'hidden' }) : null]}>
          {!joined ? null : !bent ? (
            <View style={[line, { top: first - 0.75 - off, start: from, width: -from - clear, height: 1.5 }]} />
          ) : (
            <>
              <View style={[line, { top: first - 0.75 - off, start: from, width: -from - 16, height: 1.5 }]} />
              <View style={[line, { top: first - 0.75 - off, start: -17.5, width: 1.5, height: off + 1.5 }]} />
              <View style={[line, { top: first - 0.75, start: -16, width: 16 - clear, height: 1.5 }]} />
            </>
          )}
          {/* Each has a key of its own: once a card is answered, what stands in its place is measured anew. */}
          {note.asks ? (
            <Ground key="card" of="raised" style={{ paddingTop: CARD.above, paddingHorizontal: 16, paddingBottom: CARD.below, borderRadius: corners.choice, boxShadow: lift }}>
              <View onLayout={(e) => setHeight(Math.ceil(e.nativeEvent.layout.height))}>{note.words}</View>
            </Ground>
          ) : (
            <View key="note" onLayout={(e) => setHeight(Math.ceil(e.nativeEvent.layout.height))} style={open ? [{ opacity: 0 }, web({ visibility: 'hidden' })] : null}>
              {note.words}
            </View>
          )}
          {note.over ? (
            <Ground
              of="raised"
              onLayout={(e) => setTall(Math.ceil(e.nativeEvent.layout.height))}
              style={{ position: 'absolute', top: -CARD.above, start: 0, width: sheet.notes, paddingTop: CARD.above, paddingHorizontal: 16, paddingBottom: CARD.below, borderRadius: corners.choice, boxShadow: `0 0 0 1px ${c.hair}, ${float}` }}
            >
              {note.over}
            </Ground>
          ) : null}
        </View>
      </View>
    </Speaks>
  );
}
