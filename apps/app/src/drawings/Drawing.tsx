import { useCallback, useState, type ReactNode } from 'react';
import { View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg from 'react-native-svg';
import { wordsAt } from '@almodeer/charts';
import { useGround } from '../kit/Ground';
import { useLook } from '../kit/look';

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
  /** An axis's words, which the drawing's sentence already covers for a screen reader. */
  silent?: boolean;
  /** Words that give a landing. They go out while the marks travel, and come in again at their new places. */
  lands?: boolean;
  words: ReactNode;
}

export interface LabelSize {
  width: number;
  height: number;
}

export interface Drawn {
  height: number;
  /** What a label may cover: months, strands, connectors. `Path`s, or `Shapes` of a layout. */
  under?: ReactNode;
  /** What nothing may cover: the lines and marks that carry the reading. */
  over?: ReactNode;
  labels: readonly Label[];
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
  /** The one sentence a screen reader hears for the picture. */
  said: string;
  draw: (room: Room) => Drawn;
  /** The clock of a movement from one plan to another, 0 to 1. Landings' words follow it (`wordsAt`). */
  clock?: SharedValue<number>;
}

/**
 * The frame every drawing stands in. It measures its own width, sets the labels between two layers of marks, each on a
 * patch of the page's ground, and turns the marks over for Arabic; the words stay as they are. It shows itself once
 * its words have been measured, so no row is ever seen at the wrong height.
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
  const drawn = width > 0 ? draw({ width, scale, sizeOf: (key) => sizes[key] }) : null;
  const ready = !!drawn && drawn.labels.every((label) => sizes[label.key]);
  const turned = rtl ? { transform: [{ scaleX: -1 }] } : undefined;
  // A part of a pixel at the foot of a picture is cut in the apps, so the height is always whole.
  const height = Math.ceil(drawn?.height ?? 0);
  const layer = (marks: ReactNode) => (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ overflow: 'visible' }}>
      {marks}
    </Svg>
  );
  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(Math.floor(e.nativeEvent.layout.width))} style={{ alignSelf: 'stretch', height, opacity: ready ? 1 : 0, direction: dir }}>
      <View role="img" aria-label={said} accessible pointerEvents="none" style={[{ position: 'absolute', top: 0, start: 0, width, height }, turned]}>
        {drawn?.under ? layer(drawn.under) : null}
      </View>
      {drawn?.labels.map((label) => <Placed key={label.key} label={label} measure={measure} clock={label.lands ? clock : undefined} />)}
      {drawn?.over ? (
        <View aria-hidden pointerEvents="none" style={[{ position: 'absolute', top: 0, start: 0, width, height }, turned]}>
          {layer(drawn.over)}
        </View>
      ) : null}
    </View>
  );
}

const SIDE = { start: 'flex-start', mid: 'center', end: 'flex-end' } as const;
/** How far a label's patch of ground reaches past its words on each side, so no line touches a letter. */
const PATCH = 4;

function Placed({ label, measure, clock }: { label: Label; measure: (key: string, size: LabelSize) => void; clock: SharedValue<number> | undefined }) {
  const ground = useGround();
  const { key, s, y, w, a = 'start', mid, silent, words } = label;
  const start = a === 'mid' ? s - w / 2 : a === 'end' ? s - w : s;
  const patch = (
    <View
      onLayout={(e) => measure(key, { width: e.nativeEvent.layout.width - PATCH * 2, height: e.nativeEvent.layout.height })}
      style={{ backgroundColor: ground, paddingHorizontal: PATCH, marginHorizontal: -PATCH, maxWidth: w + PATCH * 2 }}
    >
      {words}
    </View>
  );
  const place: ViewStyle = { position: 'absolute', start, top: y, width: w, alignItems: SIDE[a], ...(mid ? { height: 0, justifyContent: 'center' } : {}) };
  if (!clock) {
    return (
      <View aria-hidden={silent || undefined} style={place}>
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
    <Animated.View aria-hidden={silent || undefined} style={[style, shown]}>
      {children}
    </Animated.View>
  );
}
