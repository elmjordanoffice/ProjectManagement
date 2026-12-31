import { useCallback, useState, type ReactNode } from 'react';
import { View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import Svg from 'react-native-svg';
import { layoutWeb, webLines } from '@almodeer/charts';
import { corners, marks } from '@almodeer/tokens';
import { heardAs } from '../../kit/Heard';
import type { Person } from '../../kit/hand';
import { useLook } from '../../kit/look';
import { Target } from '../../kit/Target';
import { HEARD, Words } from '../../kit/Words';
import { web } from '../../ui/web';
import { Face, Stone } from '../marks';
import { Shapes } from '../Shapes';

/** One piece of work in the web: what it is called, who has it, and how it stands in a line of words. */
export interface WebPiece {
  id: string;
  name: string;
  people: readonly (Person & { id: string })[];
  state: ReactNode;
  late: boolean;
  /** It is delivered and what is waited for is the answer to it: nobody's face stands there, only its stone. */
  answer?: boolean;
  open: () => void;
}

export interface WaitsWebProps {
  /** What this person has promised, in the order of the dates. */
  promises: readonly (WebPiece & { before: readonly string[]; after: readonly string[] })[];
  /** Whatever stands at the sides, by its id. */
  pieces: ReadonlyMap<string, WebPiece>;
  /** The person in the middle, with what they do. */
  head: ReactNode;
  words: {
    before: string;
    after: string;
    /** "After Client review of the design". */
    afterOf: (name: string) => string;
    /** The way to someone at the side: "Tariq's promises". */
    person: (name: string) => string;
    /** "Needed first: Client review of the design. Waits for this: Build appointment booking." */
    links: (before: readonly string[], after: readonly string[]) => string;
  };
  onPerson: (id: string) => void;
}

/** Where the line stands from one promise down to the next, from the block's start. */
const DOWN = 34;

/**
 * Who waits on whom (docs/ui/pages/workbench.md section 5). In the middle what a person has promised; at the start side
 * what each promise waits for, at the end side what waits for it, and a line for every link, red where what it carries
 * is late. Pointing at a piece keeps its lines and lets the rest stand back.
 */
export function WaitsWeb({ promises, pieces, head, words, onPerson }: WaitsWebProps) {
  const { layout, scale, rtl, c } = useLook();
  const tablet = layout === 'tablet';
  const [width, setWidth] = useState(0);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const [lit, setLit] = useState<string | null>(null);
  const measure = useCallback((key: string, height: number) => setHeights((was) => (Math.abs((was[key] ?? 0) - height) < 0.5 ? was : { ...was, [key]: Math.ceil(height) })), []);
  const own = new Set(promises.map((p) => p.id));
  const known = (id: string) => own.has(id) || pieces.has(id);
  const least = { mine: (tablet ? 96 : 88) * scale, side: (tablet ? 84 : 60) * scale };
  const laid = layoutWeb(
    promises.map((p) => ({ id: p.id, height: Math.max(least.mine, (heights[p.id] ?? 0) + 20), before: p.before.filter(known), after: p.after.filter(known) })),
    (side, id) => Math.max(least.side, (heights[`${side}:${id}`] ?? 0) + 8),
    { gap: 26 },
  );
  const gap = tablet ? 34 : 76;
  const side = Math.max(0, (width - gap * 2) / 3.16);
  const middle = side * 1.16;
  const ready = width > 0 && promises.every((p) => heights[p.id]) && [...laid.before.map((p) => `before:${p.id}`), ...laid.after.map((p) => `after:${p.id}`)].every((key) => heights[key]);
  const late = (id: string) => (promises.find((p) => p.id === id) ?? pieces.get(id))?.late ?? false;
  const nameOf = (id: string) => (promises.find((p) => p.id === id) ?? pieces.get(id))?.name ?? '';
  const light = (id: string) => ({ onHoverIn: () => setLit(id), onHoverOut: () => setLit(null), onFocus: () => setLit(id), onBlur: () => setLit(null) });
  const strings = (of: 'before' | 'after') => (
    <View aria-hidden pointerEvents="none" style={{ width: gap, height: laid.height, transform: rtl ? [{ scaleX: -1 }] : undefined }}>
      <Svg width={gap} height={laid.height} viewBox={`0 0 ${gap} ${laid.height}`} style={{ overflow: 'visible' }}>
        <Shapes of={webLines(laid.lines.filter((line) => line.side === of), gap, { late, lit })} />
      </Svg>
    </View>
  );
  const column = { width: side, height: laid.height } as const;
  const heading = (text: string, align: 'start' | 'end') => (
    <View style={{ width: side, paddingStart: align === 'start' ? 10 : 0, paddingEnd: align === 'end' ? 10 : 0, paddingBottom: 4 }}>
      <Words as="note" tone="mute" align={align} heading={3} balance={false}>
        {text}
      </Words>
    </View>
  );
  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(Math.floor(e.nativeEvent.layout.width))} style={{ alignSelf: 'stretch', paddingTop: 18, opacity: ready || promises.length === 0 ? 1 : 0 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginBottom: 18 }}>
        {heading(laid.before.length ? words.before : '', 'end')}
        <View style={{ width: middle, marginHorizontal: gap }}>{head}</View>
        {heading(laid.after.length ? words.after : '', 'start')}
      </View>
      <View style={{ flexDirection: 'row' }}>
        <View role="group" aria-label={words.before} style={column}>
          {laid.before.map(({ id, y, height }) => (
            <Beside key={id} piece={pieces.get(id)!} side="before" stacked={tablet} place={{ top: y, height }} onHeight={(h) => measure(`before:${id}`, h)} light={light(id)} words={words} onPerson={onPerson} />
          ))}
        </View>
        {strings('before')}
        <View style={{ width: middle, height: laid.height }}>
          {laid.promises.map(({ id, y, height, follows }, i) => {
            const p = promises[i]!;
            const above = laid.promises[i - 1];
            const first = p.before.find(known);
            return (
              <View key={id} style={{ position: 'absolute', top: y, height, start: 0, end: 0 }}>
                {follows && above ? <View aria-hidden style={{ position: 'absolute', start: DOWN, top: above.y + above.height - y, height: y - above.y - above.height, width: late(above.id) ? 2.5 : 1.5, backgroundColor: late(above.id) ? c.late : c.planned }} /> : null}
                <Target
                  to={{ onPress: p.open }}
                  {...light(id)}
                  style={({ hovered }) => ({ flex: 1, justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 8, borderRadius: corners.field, backgroundColor: hovered ? c.fill : c.quiet })}
                >
                  <View onLayout={(e) => measure(id, e.nativeEvent.layout.height)} style={{ gap: 3 }}>
                    <Words weight="600" record tight>
                      {p.name}
                    </Words>
                    <Words as="note" balance>
                      {p.state}
                      {first && !follows && own.has(first) ? <Words tone="mute">{words.afterOf(nameOf(first))}</Words> : null}
                    </Words>
                    <Words as="small" style={HEARD}>
                      {words.links(p.before.filter(known).map(nameOf), p.after.filter(known).map(nameOf))}
                    </Words>
                  </View>
                </Target>
              </View>
            );
          })}
        </View>
        {strings('after')}
        <View role="group" aria-label={words.after} style={column}>
          {laid.after.map(({ id, y, height }) => (
            <Beside key={id} piece={pieces.get(id)!} side="after" stacked={tablet} place={{ top: y, height }} onHeight={(h) => measure(`after:${id}`, h)} light={light(id)} words={words} onPerson={onPerson} />
          ))}
        </View>
      </View>
    </View>
  );
}

/** A piece at the side: the faces are the way to the people, the rest opens the piece. */
function Beside({ piece, side, stacked, place, onHeight, light, words, onPerson }: { piece: WebPiece; side: 'before' | 'after'; stacked: boolean; place: ViewStyle; onHeight: (height: number) => void; light: object; words: WaitsWebProps['words']; onPerson: (id: string) => void }) {
  const before = side === 'before';
  const people = piece.answer ? [] : piece.people.slice(0, 2);
  return (
    <View style={[{ position: 'absolute', start: 0, end: 0, justifyContent: 'center' }, place]}>
      <View onLayout={(e) => onHeight(e.nativeEvent.layout.height)} style={{ flexDirection: before ? 'row-reverse' : 'row', alignItems: 'center', gap: 8, paddingEnd: before ? 8 : 0, paddingStart: before ? 0 : 8 }}>
        <View style={{ flexDirection: stacked ? 'column' : 'row' }}>
          {piece.answer ? <Answer /> : people.length === 0 ? <Face size="small" side="none" /> : null}
          {people.map((p) => {
            const name = heardAs(words.person(p.name));
            return (
              <Target key={p.id} to={{ onPress: () => onPerson(p.id) }} aria-label={name.label} ring="inside" {...light} style={{ minWidth: stacked ? 44 : 36, minHeight: stacked ? 36 : 44, borderRadius: corners.full, alignItems: 'center', justifyContent: 'center' }}>
                {name.words}
                <Face initials={p.initials} side={p.side} size="small" {...(p.photo ? { photo: p.photo } : null)} />
              </Target>
            );
          })}
        </View>
        <Target to={{ onPress: piece.open }} {...light} style={{ flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'center', paddingVertical: 4 }}>
          {({ hovered }) => (
            <>
              <Words as="note" weight="500" record="longer" align={before ? 'end' : 'start'} style={hovered ? web({ textDecorationLine: 'underline', textUnderlineOffset: '4px' }) : undefined}>
                {piece.name}
              </Words>
              <Words as="small" align={before ? 'end' : 'start'}>
                {piece.state}
              </Words>
            </>
          )}
        </Target>
      </View>
    </View>
  );
}

/** What was delivered and waits for its party, in the place of a face. */
const Answer = () => (
  <View style={{ width: marks.face.small, height: marks.face.small, alignItems: 'center', justifyContent: 'center' }}>
    <Stone state="open" fixed />
  </View>
);

/** Where a branch leaves the block, how far it reaches, and where the words after it start. */
const BRANCH = { at: 14, reach: 16, words: 34 } as const;

/** The same on a phone: each promise with what it needs first above it and what waits for it below, each on a branch of its own. */
export function WaitsRuns({ promises, pieces, words }: Omit<WaitsWebProps, 'head' | 'onPerson' | 'words'> & { words: Pick<WaitsWebProps['words'], 'afterOf'> & { neededFirst: string; waitsForThis: string } }) {
  const { c } = useLook();
  const own = new Map(promises.map((p) => [p.id, p]));
  return promises.map((p) => {
    const before = p.before.flatMap((id) => (own.has(id) ? [] : (pieces.get(id) ?? [])));
    const after = p.after.flatMap((id) => (own.has(id) ? [] : (pieces.get(id) ?? [])));
    const follows = p.before.map((id) => own.get(id)).find((o) => !!o);
    return (
      <View key={p.id} role="group" aria-label={p.name} style={{ marginTop: 16, paddingVertical: 4 }}>
        {before.length ? <Branches label={words.neededFirst} pieces={before} into late={(piece) => piece.late} /> : null}
        <Target to={{ onPress: p.open }} style={({ hovered }) => ({ backgroundColor: hovered ? c.fill : c.quiet, borderRadius: corners.field, paddingVertical: 12, paddingHorizontal: 14, gap: 3 })}>
          <Words weight="600" record tight>
            {p.name}
          </Words>
          <Words as="note">{p.state}</Words>
          {follows ? (
            <Words as="note" tone="mute">
              {words.afterOf(follows.name)}
            </Words>
          ) : null}
        </Target>
        {after.length ? <Branches label={words.waitsForThis} pieces={after} late={() => p.late} /> : null}
      </View>
    );
  });
}

function Branches({ label, pieces, into = false, late }: { label: string; pieces: readonly WebPiece[]; /** They come in from above. */ into?: boolean; late: (piece: WebPiece) => boolean }) {
  const { c, locale } = useLook();
  const line = (on: boolean) => ({ width: on ? 2.5 : 1.5, colour: on ? c.late : c.planned });
  // The late ones stand last on the way in, so their line meets the block with nothing of another's over it.
  const order = into ? [...pieces].sort((a, b) => Number(late(a)) - Number(late(b))) : pieces;
  return (
    <View>
      <View style={{ paddingStart: BRANCH.words, paddingVertical: 4 }}>
        {into ? null : <Rail {...line(late(order[0]!))} style={{ top: 0, bottom: 0 }} />}
        <Words as="small" tone="mute" heading={3} balance={false}>
          {label}
        </Words>
      </View>
      <View role="list" aria-label={label}>
        {order.map((piece, i) => {
          const last = i === order.length - 1;
          const { width, colour } = line(late(piece));
          // Down from this one to the block, or on from the block to the next one.
          const along = into ? order.slice(0, i).some(late) || late(piece) : late(piece);
          const rail = line(along);
          const goesOn = into || !last;
          return (
            <View key={piece.id} role="listitem">
              {goesOn && !(into && i === 0) ? <Rail {...rail} style={{ top: 0, bottom: 0 }} /> : null}
              {into && i === 0 ? <Rail {...rail} style={{ top: '50%', marginTop: 9, bottom: 0 }} /> : null}
              <View
                aria-hidden
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  start: BRANCH.at,
                  width: BRANCH.reach,
                  borderColor: colour,
                  borderStartWidth: width,
                  ...(into ? { top: '50%', height: 12, borderTopWidth: width, borderTopStartRadius: 10 } : { top: 0, height: '50%', borderBottomWidth: width, borderBottomStartRadius: 10 }),
                }}
              />
              <Target to={{ onPress: piece.open }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 8, paddingStart: BRANCH.words }}>
                {piece.answer ? <Answer /> : <Face size="small" side={piece.people[0]?.side ?? 'none'} {...(piece.people[0] ? { initials: piece.people[0].initials } : null)} />}
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Words as="note" weight="500" record>
                    {piece.name}
                  </Words>
                  <Words as="note">{piece.state}</Words>
                  <Words as="small" style={HEARD}>
                    {piece.answer ? '' : piece.people.map((p) => p.name).join(locale === 'ar' ? '، ' : ', ')}
                  </Words>
                </View>
              </Target>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function Rail({ width, colour, style }: { width: number; colour: string; style: ViewStyle }) {
  return <View aria-hidden pointerEvents="none" style={[{ position: 'absolute', start: BRANCH.at, width, backgroundColor: colour }, style]} />;
}
