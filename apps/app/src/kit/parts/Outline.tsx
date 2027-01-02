import type { ReactNode } from 'react';
import { View, type DimensionValue, type ViewStyle } from 'react-native';
import { useLook } from '../look';
import { Words } from '../Words';
import type { OutlineOf } from './contract';

/** Under this a phone is so low that the drawing keeps to one row of less, and the button under it stays in sight. */
const LOW = 600;
/** Two of a row's bars, as wide as words of different lengths are. */
const WIDTHS: readonly (readonly [DimensionValue, DimensionValue])[] = [['62%', '40%'], ['48%', '62%'], ['68%', '33%'], ['52%', '58%'], ['66%', '30%'], ['45%', '55%']];

/**
 * What will stand on a page that has nothing yet, drawn pale: dashed, as what is still to come is, with the names of its parts
 * and no value of any. It is for the eye alone: what the page is for is said in the sentence under it. `width` is the room it has.
 */
export function Outline({ of, width }: { of: OutlineOf; width: number }) {
  if (of.as === 'boxes') return <Boxes names={of.names} width={width} />;
  if (of.as === 'dates') return <Dates names={of.names} width={width} />;
  if (of.as === 'board') return <Board names={of.names} width={width} />;
  if (of.as === 'choice') return <Choice {...of} width={width} />;
  if (of.as === 'table') return <Table {...of} width={width} />;
  if (of.as === 'sheets') return <Sheets names={of.names} width={width} />;
  return <Talk names={of.names} width={width} />;
}

function useSizes() {
  const { layout, scale, window } = useLook();
  const phone = layout === 'phone';
  const low = phone && window.height < LOW;
  return phone ? { phone, scale, low, gap: 10, pad: 14, round: 14, box: low ? 64 : 84 } : { phone, scale, low: false, gap: 20, pad: 22, round: 20, box: 128 };
}

/** How many stand beside each other, each at least `least` wide for the letters it has. */
const across = (width: number, scale: number, least: number, gap: number, most: number) => Math.max(1, Math.min(most, Math.floor((width + gap) / (least * Math.max(1, scale) + gap))));

const inRows = <T,>(all: readonly T[], of: number): T[][] => Array.from({ length: Math.ceil(all.length / of) }, (_, i) => all.slice(i * of, (i + 1) * of));

const Row = ({ gap, style, children }: { gap: number; style?: ViewStyle; children: ReactNode }) => <View style={[{ flexDirection: 'row', gap }, style]}>{children}</View>;

/** A line of words that nobody has written yet. */
function Bar({ width, thick = false }: { width: DimensionValue; thick?: boolean }) {
  const { c } = useLook();
  const height = thick ? 12 : 10;
  return <View style={{ width, height, borderRadius: height / 2, backgroundColor: c.fill }} />;
}

function Bars({ of }: { of: number }) {
  const { low } = useSizes();
  const [first, second] = WIDTHS[of % WIDTHS.length]!;
  return (
    <View style={{ gap: 9 }}>
      <Bar width={first} thick />
      {low ? null : <Bar width={second} />}
    </View>
  );
}

const Name = ({ align, children }: { align?: 'center' | 'end'; children: string }) => (
  <Words as="note" weight="500" tone="mute" align={align}>
    {children}
  </Words>
);

/** The line what is to come is drawn with. In light it is half as strong as an edge that can be pressed, so the eye goes to the words and the button first. */
function useLine(): string {
  const { appearance, c } = useLook();
  return appearance === 'light' ? `${c.control}80` : c.control;
}

const useDashes = (): ViewStyle => ({ borderWidth: 1.5, borderStyle: 'dashed', borderColor: useLine() });

/** A place where one thing will stand: the shape of its words, and the name of what it will say. */
function Box({ name, at, least, fills = true, style }: { name?: string; at: number; least: number; /** It shares the row it stands in, and isn't only as tall as what is in it. */ fills?: boolean; style?: ViewStyle }) {
  const { pad, round } = useSizes();
  return (
    <View style={[{ flex: fills ? 1 : undefined, minWidth: 0, minHeight: least, padding: pad, borderRadius: round, justifyContent: 'space-between', gap: 14 }, useDashes(), style]}>
      <Bars of={at} />
      {name ? <Name>{name}</Name> : null}
    </View>
  );
}

function Boxes({ names, width }: { names: readonly string[]; width: number }) {
  const { scale, phone, low, gap, box } = useSizes();
  const columns = across(width, scale, phone ? 130 : 190, gap, 3);
  const shown = names.slice(0, phone ? columns * (low || scale > 1.5 ? 1 : 2) : names.length);
  return (
    <View style={{ gap }}>
      {inRows(shown, columns).map((row, i) => (
        <Row key={row[0]} gap={gap}>
          {row.map((name, j) => (
            <Box key={name} name={name} at={i * columns + j} least={box} />
          ))}
        </Row>
      ))}
    </View>
  );
}

const DIAMOND = 13;

/** The line the dates will stand on, each under a flag with what it says; on a low phone the line and the names alone. */
function Dates({ names, width }: { names: readonly string[]; width: number }) {
  const { c } = useLook();
  const line = useLine();
  const { scale, phone, low, gap, pad, box } = useSizes();
  const shown = names.slice(0, across(width, scale, phone ? 130 : 170, gap, names.length));
  const inset = low ? DIAMOND / 2 : pad;
  return (
    <View>
      {low ? null : (
        <Row gap={gap}>
          {shown.map((name, i) => (
            <View key={name} style={{ flex: 1, minWidth: 0 }}>
              <Box name={name} at={i} least={box} />
              <View style={{ width: 1.5, height: phone ? 16 : 30, marginStart: pad, backgroundColor: c.hair }} />
            </View>
          ))}
        </Row>
      )}
      <View style={{ height: DIAMOND + 8, justifyContent: 'center' }}>
        <View style={{ height: 0, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: line }} />
        <Row gap={gap} style={{ position: 'absolute', start: 0, end: 0 }}>
          {shown.map((name) => (
            <View key={name} style={{ flex: 1 }}>
              <View style={{ width: DIAMOND, height: DIAMOND, marginStart: inset - DIAMOND / 2 + 0.75, borderRadius: 2, borderWidth: 1.5, borderColor: line, backgroundColor: c.paper, transform: [{ rotate: '45deg' }] }} />
            </View>
          ))}
        </Row>
      </View>
      {low ? (
        <Row gap={gap}>
          {shown.map((name) => (
            <View key={name} style={{ flex: 1, minWidth: 0 }}>
              <Name>{name}</Name>
            </View>
          ))}
        </Row>
      ) : null}
    </View>
  );
}

/** How many cards each column of a board has in the drawing. */
const CARDS = [3, 2, 1, 2] as const;

function Board({ names, width }: { names: readonly string[]; width: number }) {
  const { c } = useLook();
  const { scale, phone, low, gap, round } = useSizes();
  const columns = across(width, scale, phone ? 92 : 150, gap, names.length);
  return (
    <Row gap={gap}>
      {names.slice(0, columns).map((name, i) => (
        <View key={name} style={{ flex: 1, minWidth: 0, gap: phone ? 8 : 12 }}>
          <View style={{ paddingBottom: 6, borderBottomWidth: 1, borderColor: c.hair }}>
            <Name>{name}</Name>
          </View>
          {Array.from({ length: Math.min(CARDS[i % CARDS.length]!, low ? 1 : phone ? 2 : 3) }, (_, j) => (
            <Box key={j} at={i + j} least={0} fills={false} style={{ padding: phone ? 11 : 16, borderRadius: round * 0.8 }} />
          ))}
        </View>
      ))}
    </Row>
  );
}

/** A question, the ways there are to answer it, and the reason that stays with the one that was chosen. */
function Choice({ question, ways, why, width }: Extract<OutlineOf, { as: 'choice' }> & { width: number }) {
  const line = useLine();
  const { scale, phone, low, gap, box } = useSizes();
  const beside = width / scale >= 620;
  const way = (name: string, i: number) => <Box key={name} name={name} at={i + 1} least={beside ? box : 72} />;
  if (!beside)
    return (
      <View style={{ gap }}>
        {phone && low ? null : <Box name={question} at={0} least={72} fills={false} />}
        <Row gap={gap}>{ways.map(way)}</Row>
      </View>
    );
  const leads = <View style={{ width: gap * 2, height: 0, alignSelf: 'center', borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: line }} />;
  return (
    <Row gap={0}>
      <Box name={question} at={0} least={box} style={{ alignSelf: 'center' }} />
      {leads}
      <View style={{ flex: 1, gap }}>{ways.map(way)}</View>
      {leads}
      <Box name={why} at={5} least={box} style={{ alignSelf: 'center' }} />
    </Row>
  );
}

/** A list under the names of its columns. `faces`: each column after the first is a person. */
function Table({ names, faces = false, width }: Extract<OutlineOf, { as: 'table' }> & { width: number }) {
  const { c } = useLook();
  const { scale, phone, low, gap } = useSizes();
  const columns = 1 + across(width * 0.62, scale, phone ? 84 : 104, gap, names.length - 1);
  const cells = (each: (i: number) => ReactNode) =>
    names.slice(0, columns).map((name, i) => (
      <View key={name} style={{ flexGrow: i ? 1 : 1.6, flexShrink: 1, flexBasis: 0, minWidth: 0 }}>
        {each(i)}
      </View>
    ));
  return (
    <View>
      <Row gap={gap} style={{ alignItems: 'flex-end', paddingBottom: 10, borderBottomWidth: 1, borderColor: c.hair }}>
        {cells((i) => (
          <Name>{names[i]!}</Name>
        ))}
      </Row>
      {Array.from({ length: low ? 2 : phone ? 3 : 4 }, (_, row) => (
        <Row key={row} gap={gap} style={{ alignItems: 'center', minHeight: phone ? 46 : 56, borderBottomWidth: 1.5, borderStyle: 'dashed', borderColor: c.hair }}>
          {cells((i) => (i && faces ? <Seat /> : <Bar width={i ? WIDTHS[(row + i) % WIDTHS.length]![1] : WIDTHS[row]![0]} thick={!i} />))}
        </Row>
      ))}
    </View>
  );
}

/** Where a person's face will be. */
const Seat = () => <View style={[{ width: 30, height: 30, borderRadius: 15 }, useDashes()]} />;

/** Papers beside each other, each under its name. */
function Sheets({ names, width }: { names: readonly string[]; width: number }) {
  const { scale, phone, low, gap, pad } = useSizes();
  const dashes = useDashes();
  const columns = across(width, scale, phone ? 92 : 112, gap, names.length);
  return (
    <Row gap={gap}>
      {names.slice(0, columns).map((name, i) => (
        <View key={name} style={{ flex: 1, minWidth: 0, maxWidth: 210, gap: 10 }}>
          <View style={[{ aspectRatio: low ? 1.25 : phone ? 0.95 : 0.78, maxHeight: 210, padding: phone ? 12 : pad, borderRadius: 6, gap: 9 }, dashes]}>
            <Bar width={WIDTHS[i % WIDTHS.length]![0]} thick />
            <Bar width="92%" />
            <Bar width="84%" />
            {phone ? null : <Bar width={WIDTHS[(i + 2) % WIDTHS.length]![1]} />}
          </View>
          <Name>{name}</Name>
        </View>
      ))}
    </Row>
  );
}

/** What somebody says, what is answered, and what comes of it. */
function Talk({ names: [said, answered, kept], width }: { names: readonly [string, string, string]; width: number }) {
  const { scale, phone, low, gap } = useSizes();
  const beside = width / scale >= 620;
  const bubble = (name: string, at: number, mine: boolean) => (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, alignSelf: mine ? 'flex-end' : 'flex-start', width: phone ? '88%' : '78%' }}>
      {mine ? null : <Seat />}
      <Box name={name} at={at} least={phone ? 70 : 92} style={mine ? { borderBottomEndRadius: 4 } : { borderBottomStartRadius: 4 }} />
    </View>
  );
  const talk = (
    <View style={{ gap, flex: beside ? 1.7 : undefined }}>
      {bubble(said, 0, false)}
      {low ? null : bubble(answered, 1, true)}
    </View>
  );
  if (!beside) return talk;
  return (
    <Row gap={gap * 2} style={{ alignItems: 'stretch' }}>
      {talk}
      <Box name={kept} at={2} least={0} />
    </Row>
  );
}
