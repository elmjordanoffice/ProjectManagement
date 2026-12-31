import { useCallback, useState, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg from 'react-native-svg';
import { wordsAt } from '@almodeer/charts/draw/marks';
import { useGround } from '../kit/Ground';
import { useLook } from '../kit/look';
import { RoomForWords } from '../kit/Words';
import { Measured, type Size } from '../ui/Measured';
import { isWeb } from '../ui/web';

/** Words over a drawing. They are real text, so they shape as Arabic, grow with the reader's size and are read aloud. */
export interface Label {
  key: string;
  /** Where it is held, from the start edge, and from the top. */
  s: number;
  y: number;
  /** The width it may take. */
  w: number;
  /** Where `s` falls in that width. */
  a?: 'start' | 'mid' | 'end';
  /** `y` is the label's middle, however many lines its words take: a name level with its mark. */
  mid?: boolean;
  /** No patch of ground under it, where it shares its place with other words and no mark can be there. */
  bare?: boolean;
  /** An axis's words, which the drawing's sentence already covers for a screen reader. */
  silent?: boolean;
  /** Whoever moves the drawing finds them by their key, in a browser. */
  found?: boolean;
  /** Words that give a landing. They go out while the marks travel, and come in again at their new places. */
  lands?: boolean;
  words: ReactNode;
}

export type LabelSize = Size;

export interface Drawn {
  height: number;
  /** What a label may cover: months, strands, connectors. `Path`s, or `Shapes` of a layout. */
  under?: ReactNode;
  /** What nothing may cover: the lines and marks that carry the reading. */
  over?: ReactNode;
  labels: readonly Label[];
  /**
   * What is pressed in the drawing itself: a row, a place on a square. It stands over the words, so the whole of it is
   * pressed, and is read before them. Words that it says as well are `silent`.
   */
  press?: ReactNode;
  /** How far a line stands outside the drawing's start edge. An app cuts a picture at its own edge, so the picture is made that much wider. */
  reach?: number;
}

export interface Room {
  /** The width the drawing gets. Its form follows this, never the window's (`formOf`). */
  width: number;
  /** The reader's text size. */
  scale: number;
  /** How large a label's words came out, by its key, so a row is as tall as its words. Nothing until they have been set once. */
  sizeOf: (key: string) => LabelSize | undefined;
}

export interface DrawingProps {
  /** The one sentence a screen reader hears for the picture, where it shows less in less room by its width. */
  said: string | ((width: number) => string);
  draw: (room: Room) => Drawn;
  /** The clock of a movement from one plan to another, 0 to 1. Landings' words follow it (`wordsAt`). */
  clock?: SharedValue<number>;
}

/**
 * The frame every drawing stands in. It measures its own width, sets the labels between two layers of marks, each on a
 * patch of the page's ground, and turns the marks over for Arabic; the words stay as they are. It shows itself once
 * its words have been measured, so no row is ever seen at the wrong height; in a browser that is with the page itself.
 */
export function Drawing({ said, draw, clock }: DrawingProps) {
  const { scale, rtl, dir } = useLook();
  const [width, setWidth] = useState(0);
  const [sizes, setSizes] = useState<Record<string, LabelSize>>({});
  const measure = useCallback((key: string, size: LabelSize) => {
    setSizes((was) => {
      const now = was[key];
      if (now && Math.abs(now.width - size.width) < 0.5 && Math.abs(now.height - size.height) < 0.5) return was;
      return { ...was, [key]: size };
    });
  }, []);
  const [shown, setShown] = useState(false);
  const drawn = width > 0 ? draw({ width, scale, sizeOf: (key) => sizes[key] }) : null;
  // Once shown it stays: a word that comes later, such as a day of a ruler that is moved, waits for its own size alone.
  if (!shown && drawn?.labels.every((label) => sizes[label.key])) setShown(true);
  const turned = rtl ? { transform: [{ scaleX: -1 }] } : undefined;
  // A part of a pixel at the foot of a picture is cut in the apps, so the height is always whole.
  const height = Math.ceil(drawn?.height ?? 0);
  const reach = drawn?.reach ?? 0;
  const layer = (marks: ReactNode) => (
    <Svg width={width + reach} height={height} viewBox={`${-reach} 0 ${width + reach} ${height}`} style={{ overflow: 'visible' }}>
      {marks}
    </Svg>
  );
  const picture: ViewStyle = { position: 'absolute', top: 0, start: -reach, width: width + reach, height };
  return (
    <Measured onSize={(size) => setWidth(Math.floor(size.width))} style={{ alignSelf: 'stretch', height, opacity: shown ? 1 : 0, direction: dir }}>
      <View role="img" aria-label={typeof said === 'string' ? said : said(width)} accessible pointerEvents="none" style={[picture, turned]}>
        {drawn?.under ? layer(drawn.under) : null}
      </View>
      {drawn?.press ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, start: 0, width, height, zIndex: 1 }}>
          {drawn.press}
        </View>
      ) : null}
      {drawn?.labels.map((label) => <Placed key={label.key} label={label} across={width} size={sizes[label.key]} measure={measure} clock={label.lands ? clock : undefined} />)}
      {drawn?.over ? (
        <View aria-hidden pointerEvents="none" style={[picture, turned]}>
          {layer(drawn.over)}
        </View>
      ) : null}
    </Measured>
  );
}

/** How far a label's patch of ground reaches past its words on each side, so no line touches a letter. */
const PATCH = 4;

interface PlacedProps {
  label: Label;
  /** The drawing's own width. */
  across: number;
  size: LabelSize | undefined;
  measure: (key: string, size: LabelSize) => void;
  clock: SharedValue<number> | undefined;
}

function Placed({ label, across, size, measure, clock }: PlacedProps) {
  const ground = useGround();
  const { key, s, y, a = 'start', mid, bare, silent, found, words } = label;
  const own = size?.width ?? 0;
  const start = a === 'mid' ? s - own / 2 : a === 'end' ? s - own : s;
  // The room the words are measured in never reaches past the drawing, or the page could be scrolled sideways. The words
  // are then moved to their place, which takes nothing from that room.
  const w = Math.min(label.w, across);
  const room = Math.max(0, Math.min(start, across - w));
  const patch = (
    <Measured
      onSize={({ width, height }) => measure(key, { width: width - PATCH * 2, height })}
      style={{ position: 'relative', start: start - room, backgroundColor: bare ? undefined : ground, paddingHorizontal: PATCH, marginHorizontal: -PATCH, maxWidth: w + PATCH * 2, opacity: size ? 1 : 0 }}
    >
      <RoomForWords.Provider value={w}>{words}</RoomForWords.Provider>
    </Measured>
  );
  const place: ViewStyle = { position: 'absolute', start: room, top: y, width: w, alignItems: 'flex-start', ...(mid ? { height: 0, justifyContent: 'center' } : {}) };
  if (!clock) {
    return (
      <View aria-hidden={silent || undefined} pointerEvents="box-none" {...(found && isWeb ? ({ dataSet: { word: key } } as object) : null)} style={place}>
        {patch}
      </View>
    );
  }
  return (
    <Landing silent={silent} clock={clock} style={place}>
      {patch}
    </Landing>
  );
}

function Landing({ silent, clock, style, children }: { silent: boolean | undefined; clock: SharedValue<number>; style: ViewStyle; children: ReactNode }) {
  const shown = useAnimatedStyle(() => ({ opacity: wordsAt(clock.get()).opacity }));
  return (
    <Animated.View aria-hidden={silent || undefined} pointerEvents="box-none" style={[style, shown]}>
      {children}
    </Animated.View>
  );
}
