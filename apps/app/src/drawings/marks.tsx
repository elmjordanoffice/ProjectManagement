import type { ReactNode } from 'react';
import { Image, Text, View } from 'react-native';
import Svg from 'react-native-svg';
import { countable, diamond, spanBar, stoneRow, ticks, type DiamondState, type MarkTone, type SpanKind, type StoneState } from '@almodeer/charts/draw/marks';
import type { Shape } from '@almodeer/charts/draw/shapes';
import { marks } from '@almodeer/tokens';
import { edge } from '../kit/edge';
import { useLook } from '../kit/look';
import { Shapes } from './Shapes';

/** Whose side a person stands on. Colour means another company; you are ink; `none` is a place nobody has yet. */
export type Side = 'us' | 'you' | 'client' | 'vendor' | 'none';
/** 64 for the person a part is about, 48 in a drawing (40 in a phone's), 32 in a row. */
export type FaceSize = keyof typeof marks.face;

export interface FaceProps {
  /** Left out where the place is nobody's yet: a question mark stands there. */
  initials?: string;
  side?: Side;
  size?: FaceSize;
  /** A picture's address, where there is one. It fills the circle. */
  photo?: string;
}

/** A person. The name always stands beside it, so a screen reader passes the face over. */
export function Face({ initials = '?', side = 'none', size = 'medium', photo }: FaceProps) {
  const { c, letters } = useLook();
  const across = marks.face[size];
  const look = {
    us: { ground: c.faceUs, words: c.onFaceUs },
    you: { ground: c.ink, words: c.paper },
    client: { ground: c.faceClient, words: c.onFace },
    vendor: { ground: c.faceVendor, words: c.onFace },
    none: { ground: undefined, words: c.mute },
  }[side];
  const type = Math.max(13, across * 0.34);
  return (
    <View
      aria-hidden
      style={{
        width: across,
        height: across,
        borderRadius: across / 2,
        backgroundColor: look.ground,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        flexShrink: 0,
        ...(side === 'none' ? edge(c.planned) : null),
      }}
    >
      {photo ? (
        <Image source={{ uri: photo }} style={{ width: across, height: across }} />
      ) : (
        // The circle keeps its size, so its letters do too; the name beside it grows.
        <Text allowFontScaling={false} style={{ fontFamily: letters('small', { weight: '600', script: 'en' }).fontFamily, fontSize: type, lineHeight: Math.ceil(type * 1.2), letterSpacing: 0, color: look.words }}>
          {initials}
        </Text>
      )}
    </View>
  );
}

/** A small picture of its own, turned over for Arabic. It says nothing to a screen reader unless `said` gives it words. */
export function Picture({ width, height, of = [width, height], said, children }: { width: number; height: number; /** What it was drawn for, where it is shown larger. */ of?: readonly [number, number]; said: string | undefined; children: ReactNode }) {
  const { rtl } = useLook();
  return (
    <View
      role={said ? 'img' : undefined}
      aria-label={said}
      accessible={said ? true : undefined}
      aria-hidden={said ? undefined : true}
      style={{ width, height, flexShrink: 0, transform: rtl ? [{ scaleX: -1 }] : undefined }}
    >
      <Svg width={width} height={height} viewBox={`0 0 ${of[0]} ${of[1]}`}>
        {children}
      </Svg>
    </View>
  );
}

export interface StonesProps {
  of: readonly StoneState[];
  /** Times its usual size, before the reader's own. */
  size?: number;
  /** Kept at its size where the room is fixed. Beside words it grows with them. */
  fixed?: boolean;
  /** What the row says, where no words beside it do. */
  said?: string;
  /** They all lie, beside words that they are in the middle of. A row keeps the room of a standing stone over it otherwise. */
  level?: boolean;
}

/** Stones for things that can be counted, up to twenty, on one ground line. */
export function Stones({ of, size = 1, fixed = false, said, level = false }: StonesProps) {
  const { scale } = useLook();
  const drawn = fixed ? size : size * scale;
  const row = stoneRow(of, drawn);
  const picture = (
    <Picture width={row.width} height={row.height} said={said}>
      <Shapes of={row.shapes} />
    </Picture>
  );
  return level ? <View style={{ marginTop: (marks.stone.flat[1] - marks.stone.upright[1]) * drawn }}>{picture}</View> : picture;
}

/** One stone: how a thing stands. Its word is always beside it. */
export function Stone({ state, ...rest }: { state: StoneState } & Omit<StonesProps, 'of'>) {
  return <Stones {...rest} of={[state]} />;
}

export interface TickProps {
  /** How many days: one tick a day. */
  days: number;
  kind?: SpanKind;
  tone?: MarkTone;
  /** Between one day and the next. Wider than 6 only where the days are the whole drawing. */
  pitch?: number;
  /** The days off, by their place from the start. They stand lowest. */
  off?: (index: number) => boolean;
  said?: string;
}

/** Days, one tick each; past what anyone would count, a bar as long as the most of them. */
export function Tick({ days, pitch = marks.tick.pitch, said, ...rest }: TickProps) {
  const height = rest.kind && rest.kind !== 'past' ? marks.tick.short : marks.tick.tall;
  const drawn = countable(days);
  const width = Math.max(0, ((drawn ? days : marks.tick.most) - 1) * pitch) + marks.tick.width;
  return (
    <Picture width={width} height={height} said={said}>
      <Shapes of={[drawn ? ticks(days, 0, height, { pitch, ...rest }) : spanBar(0, width, height / 2, { kind: rest.kind, tone: rest.tone })]} />
    </Picture>
  );
}

export interface DiamondProps {
  state: DiamondState;
  /** 6; 7 for a landing; 5 where two stand close. */
  r?: number;
  tone?: MarkTone;
  said?: string;
}

/** A milestone. Solid only when it has been met. */
export function Diamond({ state, r = 6, tone, said }: DiamondProps) {
  const side = Math.ceil(r * 2 + 4);
  const shapes: Shape[] = diamond(state, side / 2, side / 2, { r, ...(tone ? { tone } : {}) });
  return (
    <Picture width={side} height={side} said={said}>
      <Shapes of={shapes} />
    </Picture>
  );
}
