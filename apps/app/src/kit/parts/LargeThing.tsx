import { createContext, Fragment, useContext, useId, useLayoutEffect, useState, type ReactNode } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { leadAir } from '@almodeer/tokens';
import { Stone } from '../../drawings/marks';
import { HeadContext, type Head } from '../head';
import { useLook } from '../look';
import { scriptOf, Words, type TextNode } from '../Words';
import type { Headline, HeadingProps, LargeThingProps } from './contract';
import { Acts } from './Buttons';
import { Gauge, useWidths } from './Gauge';
import { usePlace } from './landing';
import { useInTile } from '../tiles/look';
import { HeadRow } from '../tiles/TilePage';
import { fitLead, ONE } from './lead';

/** Large things that stand as one, such as those over a deck's cards: each tells what it needs, and all of them take the smallest. */
export const Together = createContext<{ size: number; /** Never larger than this, times their style's size. */ most: number; needs: (id: string, size: number | null) => void } | null>(null);

/** Times a stone's usual size, beside words this large. It stands on their line. */
const STONE = { phone: 1.7, other: 2.7, tiles: 1.8 };

const plain = (line: string) => line.replaceAll('\u00a0', ' ');
/** The form's words in one string, for a name or a screen reader. */
export const spoken = ({ lines }: Headline) => plain(lines.join(' '));

/** The words of a form as they stand, a status's stone before its line. */
function useLines({ lines, stone, stoneLine = lines.length - 1 }: Headline): ReactNode[] {
  const { layout } = useLook();
  const tiled = !!useInTile();
  const size = STONE[layout === 'phone' ? 'phone' : tiled ? 'tiles' : 'other'];
  return lines.map((line, i) =>
    stone && i === stoneLine ? [<Stone key="stone" state={stone} size={size} fixed />, `\u00a0${line}`] : line,
  );
}

/** How a form stands in a width, and what measures it. The first drawing goes by the letters it holds, so nothing moves once it is measured. */
export function useFit(says: Headline, room: number | null, record = false) {
  const look = useLook();
  const { layout, window, scale } = look;
  const tiled = !!useInTile();
  const most = useContext(Together)?.most ?? 1;
  const lines = useLines(says);
  const letters = look.letters('lead', { script: record ? scriptOf(spoken(says), look) : look.locale });
  const words = says.lines.flatMap((line) => line.split(' '));
  const longest = words.reduce((a, b) => (b.length > a.length ? b : a));
  const { widths, measure } = useWidths(lines.length + 1);
  const wide = (widths ?? [...says.lines, longest].map((line) => line.length * letters.fontSize * 0.5)).map((width) => width * most);
  const fit = fitLead({
    lines: wide.slice(0, -1),
    word: wide.at(-1)!,
    characters: plain(says.lines.join(' ')).length,
    one: tiled ? ONE.tiles : ONE.large,
    space: letters.fontSize * 0.25 * most,
    room: room ?? Infinity,
    phone: layout === 'phone',
    window: window.width,
    scale,
  });
  const gauge = <Gauge measure={measure} of={[...lines, longest].map((line, i) => <Words key={i} as="lead" piece {...(record ? { record: 'whole' as const } : null)}>{line}</Words>)} />;
  return { fit: { ...fit, size: fit.size * most }, lines, gauge };
}

/**
 * The one large thing of a page: a fixed form that code filled. At the head of a brief it is the page's title, with its
 * basis after the page's name in the quiet line under it. Elsewhere it is as large as its form and its width let it be.
 * A forecast's basis is crimson only where it is late.
 */
export function LargeThing(props: LargeThingProps) {
  const head = useContext(HeadContext);
  return head && props.level !== 2 ? <Title head={head} {...props} /> : <Large {...props} />;
}

function Title({ head: { name, beside, back, end, heads }, says, record, line, live, landing }: LargeThingProps & { head: Head }) {
  useLayoutEffect(heads, [heads]);
  const lines = useLines(says);
  // A title that is the name itself doesn't say it twice.
  const under = [name && name !== says.lines[0] ? <Words>{name}</Words> : null, beside, says.basis ? restsOn(says.basis) : null, line].filter(Boolean);
  return (
    <HeadRow
      title={says.stone ? lines.flatMap((one, i) => (i ? [' ', one] : [one])) : says.lines.join(' ')}
      record={record}
      landing={landing}
      live={live}
      line={
        under.length
          ? under.map((part, i) => (
              <Fragment key={i}>
                {i ? '. ' : null}
                {part}
              </Fragment>
            ))
          : null
      }
      back={back}
      end={end}
    />
  );
}

/**
 * Off a phone two short lines stand on one; on a phone they stay two at every width and text size that can hold them. A
 * forecast has its basis in the line under it.
 */
function Large({ says, level = 1, record = false, end, landing }: LargeThingProps) {
  const look = useLook();
  const node = usePlace<TextNode>(landing);
  const [room, setRoom] = useState<number | null>(null);
  const { fit, lines, gauge } = useFit(says, room, record);
  const all = useContext(Together);
  const id = useId();
  const needs = all?.needs;
  useLayoutEffect(() => {
    needs?.(id, fit.size);
    return () => needs?.(id, null);
  }, [needs, id, fit.size]);
  const size = all?.size ?? fit.size;
  const script = record ? scriptOf(spoken(says), look) : look.locale;
  const letters = look.letters('lead', { script });
  // Over tiles the letters are small enough to keep the air of their line.
  const air = useInTile() ? 0 : leadAir(script, look.layout);
  return (
    <View onLayout={(e: LayoutChangeEvent) => setRoom(e.nativeEvent.layout.width)} style={{ alignSelf: 'stretch' }}>
      {gauge}
      <Words
        as="lead"
        heading={level}
        landing
        ref={node}
        balance={fit.stands === 'flow'}
        {...(record ? { record: 'whole' as const } : null)}
        style={{ marginVertical: -air, fontSize: letters.fontSize * size, lineHeight: letters.lineHeight * size, letterSpacing: letters.letterSpacing * size }}
      >
        {lines.flatMap((line, i) => (i ? [fit.stands === 'set' ? '\n' : ' ', line] : [line]))}
      </Words>
      {says.basis || end ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'space-between', columnGap: 24, ...(look.layout === 'phone' ? { marginTop: 6 } : { minHeight: 44 }) }}>
          {says.basis ? (
            <Words tone="mute" style={{ flexShrink: 1 }}>
              {restsOn(says.basis)}
            </Words>
          ) : null}
          {end ? <Acts>{end}</Acts> : null}
        </View>
      ) : null}
    </View>
  );
}

/** What a large date or sum rests on, and how it stands against the contract: crimson only where it is late. */
const restsOn = ({ words, against }: NonNullable<Headline['basis']>): ReactNode => (
  <>
    {words}
    {against ? '. ' : null}
    {against ? (
      <Words weight={against.late ? '600' : '500'} tone={against.late ? 'lateInk' : 'ink'}>
        {against.words}
      </Words>
    ) : null}
  </>
);

/** The name of a part, and the ways on from it: at the end of its line, or under it on a phone. One height, so two that stand side by side share a line. What names a tile looks as `Tile`'s own name does. */
export function Heading({ children, size = 'title', end, id, landing }: HeadingProps) {
  const { layout } = useLook();
  const node = usePlace<TextNode>(landing);
  const phone = layout === 'phone';
  // A tile starts with its name, so there the line's own room goes into the tile's.
  const tiled = !!useInTile();
  const line = size !== 'title' ? null : tiled ? { minHeight: 44, marginTop: -8, marginBottom: -4 } : { minHeight: 48 };
  return (
    <View style={phone ? { alignItems: 'flex-start' } : { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'space-between', columnGap: 24, ...line }}>
      <Words ref={node} as={tiled ? 'name' : size} heading={2} landing id={id} style={{ flexShrink: 1 }}>
        {children}
      </Words>
      {end ? (
        <View style={phone ? { marginTop: 2 } : null}>
          <Acts>{end}</Acts>
        </View>
      ) : null}
    </View>
  );
}
