import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg from 'react-native-svg';
import { heldOf, layHeld, type HeldRow } from '@almodeer/charts';
import { corners, marks } from '@almodeer/tokens';
import type { Person, Press } from '../../kit/hand';
import { useLook } from '../../kit/look';
import { usePage } from '../../kit/Brief';
import { Target } from '../../kit/Target';
import { HEARD, Words } from '../../kit/Words';
import { Face } from '../marks';
import { Shapes } from '../Shapes';

/** One late piece: who has it, what is known of it, and how late it is. */
export interface HeldUpPiece {
  id: string;
  name: string;
  who: Person;
  facts: ReactNode;
  late: string;
  /** What it waits for before it can start. */
  before: readonly string[];
  open: Press;
}

export interface HeldUpProps {
  label: string;
  /** In the order they are read: what holds the rest up first. */
  pieces: readonly HeldUpPiece[];
  words: {
    /** "Waits for Client review of the design". Heard in place of the line that says it. */
    waitsFor: (ids: readonly string[]) => string;
    /** "Also waits for Write the solution design document", where the drawing can't tie it to both. */
    alsoFor: (ids: readonly string[]) => string;
  };
}

/** The least a column takes, the room its lines have, and the widest one gets. */
const CARD = 236;
const GAP = 52;
const WIDEST = 380;
/** How far a step stands in on a tree, where its face stands, and how round its branch turns. */
const STEP = 30;
const FACE = marks.face.small;
const TOP = 12;
const LINE = 2;

/**
 * Late work and what is late behind it as one chain (docs/ui/pages/roles.md section 7): what holds the rest up at the
 * start side, what waits for it beside it, and a red line for every wait. On a phone each stands under what it waits for.
 */
export function HeldUp({ label, pieces, words }: HeldUpProps) {
  const { scale } = useLook();
  const { width } = usePage();
  const held = useMemo(() => heldOf(pieces), [pieces]);
  const of = new Map(pieces.map((p) => [p.id, p]));
  const n = held.columns.length;
  const beside = width >= (CARD * n + GAP * (n - 1)) * Math.min(scale, 1.5);
  return beside ? <Columns {...{ label, words, of, held, width }} /> : <Tree {...{ label, words, of, rows: held.rows }} />;
}

type Known = Pick<HeldUpProps, 'label' | 'words'> & { of: ReadonlyMap<string, HeldUpPiece> };

function Columns({ label, words, of, held, width }: Known & { held: ReturnType<typeof heldOf>; width: number }) {
  const { rtl } = useLook();
  const [tall, setTall] = useState<Record<string, number>>({});
  const measure = useCallback((id: string, height: number) => setTall((was) => (Math.abs((was[id] ?? 0) - height) < 0.5 ? was : { ...was, [id]: Math.ceil(height) })), []);
  const ids = held.columns.flat();
  const ready = ids.every((id) => tall[id]);
  const laid = layHeld(held, { width, tall: Math.max(88, ...ids.map((id) => tall[id] ?? 0)), gap: GAP, apart: 16, widest: WIDEST });
  return (
    <View role="list" aria-label={label} style={{ height: laid.height, opacity: ready ? 1 : 0 }}>
      <View aria-hidden pointerEvents="none" style={{ position: 'absolute', top: 0, start: 0, transform: rtl ? [{ scaleX: -1 }] : undefined }}>
        <Svg width={width} height={laid.height} viewBox={`0 0 ${width} ${laid.height}`}>
          <Shapes of={laid.lines} />
        </Svg>
      </View>
      {laid.cards.map(({ id, x, y, width: wide }) => {
        const piece = of.get(id)!;
        const causes = held.links.filter((link) => link.then === id).map((link) => link.first);
        return (
          <View key={id} role="listitem" style={{ position: 'absolute', top: y, start: x, width: wide, height: Math.max(88, ...ids.map((each) => tall[each] ?? 0)) }}>
            <One piece={piece} waits={causes.length ? words.waitsFor(causes) : null} card onHeight={(h) => measure(id, h)} />
          </View>
        );
      })}
    </View>
  );
}

function Tree({ label, words, of, rows }: Known & { rows: readonly HeldRow[] }) {
  return (
    <View role="list" aria-label={label}>
      {rows.map((row, i) => {
        const above = rows.slice(0, i).reverse().find((r) => r.depth === row.depth - 1)?.id;
        return (
          <View key={row.id} role="listitem" style={{ paddingStart: row.depth * STEP }}>
            <Branches row={row} />
            <One piece={of.get(row.id)!} waits={above ? words.waitsFor([above]) : null} also={row.also.length ? words.alsoFor(row.also) : null} />
          </View>
        );
      })}
    </View>
  );
}

/** The lines of a row: from the face over it to its own, on to what stands further down, and from its own to the next. */
function Branches({ row: { depth, goes, holds } }: { row: HeldRow }) {
  const { c } = useLook();
  const line = { position: 'absolute', backgroundColor: c.late, width: LINE } as const;
  const at = (step: number) => step * STEP + FACE / 2 - LINE / 2;
  const middle = TOP + FACE / 2;
  return (
    <View aria-hidden pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0 }}>
      {goes.map((on, step) => (on ? <View key={step} style={[line, { top: 0, bottom: 0, start: at(step) }]} /> : null))}
      {depth > 0 ? <View style={{ position: 'absolute', top: 0, height: middle + LINE / 2, start: at(depth - 1), width: STEP - FACE / 2 + LINE, borderColor: c.late, borderStartWidth: LINE, borderBottomWidth: LINE, borderBottomStartRadius: 10 }} /> : null}
      {holds ? <View style={[line, { top: TOP + FACE, bottom: 0, start: at(depth) }]} /> : null}
    </View>
  );
}

function One({ piece: { name, who, facts, late, open }, waits, also, card, onHeight }: { piece: HeldUpPiece; waits: string | null; also?: string | null; card?: boolean; onHeight?: (height: number) => void }) {
  const { c } = useLook();
  return (
    <Target
      to={open}
      ring="inside"
      style={({ hovered }) => [
        { flexDirection: 'row', gap: 12, borderRadius: corners.field, minHeight: 44 },
        card ? { flex: 1, alignItems: 'center', paddingHorizontal: 14, backgroundColor: hovered ? c.fill : c.quiet } : { paddingVertical: TOP, alignItems: 'flex-start', backgroundColor: hovered ? c.hover : undefined },
      ]}
    >
      <Face initials={who.initials} side={who.side} size="small" />
      <View onLayout={onHeight ? (e) => onHeight(e.nativeEvent.layout.height + 24) : undefined} style={{ flex: 1, minWidth: 0 }}>
        <Words weight="600" record tight>
          {name}
        </Words>
        {facts}
        {waits ? (
          <Words as="small" style={HEARD}>
            {waits}
          </Words>
        ) : null}
        {also ? (
          <Words as="note" tone="mute">
            {also}
          </Words>
        ) : null}
        <Words as="note" weight="600" tone="lateInk">
          {late}
        </Words>
      </View>
    </Target>
  );
}
