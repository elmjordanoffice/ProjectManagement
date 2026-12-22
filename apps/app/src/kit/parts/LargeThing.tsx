import { createContext, useContext, useState, type ReactNode } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { leadAir } from '@almodeer/tokens';
import { Stone } from '../../drawings/marks';
import { useLook } from '../look';
import { Words } from '../Words';
import type { Headline, HeadingProps, LargeThingProps } from './contract';
import { Acts } from './Buttons';
import { Gauge, useWidths } from './Gauge';
import { fitLead } from './lead';

/** The size a deck gives the large things of all its cards. */
export const LeadSize = createContext<number | null>(null);

/** Times a stone's usual size, beside words this large. It stands on their line. */
const STONE = { phone: 1.7, other: 2.7 };

const plain = (line: string) => line.replaceAll('\u00a0', ' ');
/** The form's words in one string, for a name or a screen reader. */
export const spoken = ({ lines }: Headline) => plain(lines.join(' '));

/** The words of a form as they stand, a status's stone before its line. */
function useLines({ lines, stone, stoneLine = lines.length - 1 }: Headline): ReactNode[] {
  const { layout } = useLook();
  return lines.map((line, i) =>
    stone && i === stoneLine ? [<Stone key="stone" state={stone} size={layout === 'phone' ? STONE.phone : STONE.other} fixed />, `\u00a0${line}`] : line,
  );
}

/** How a form stands in a width, and what measures it. The first drawing goes by the letters it holds, so nothing moves once it is measured. */
export function useFit(says: Headline, room: number | null) {
  const look = useLook();
  const { layout, window, scale } = look;
  const lines = useLines(says);
  const letters = look.letters('lead');
  const words = says.lines.flatMap((line) => line.split(' '));
  const longest = words.reduce((a, b) => (b.length > a.length ? b : a));
  const { widths, measure } = useWidths(lines.length + 1);
  const guess = [...says.lines, longest].map((line) => line.length * letters.fontSize * 0.5);
  const fit = fitLead({
    lines: (widths ?? guess).slice(0, -1),
    word: (widths ?? guess).at(-1)!,
    characters: plain(says.lines.join(' ')).length,
    space: letters.fontSize * 0.25,
    room: room ?? Infinity,
    phone: layout === 'phone',
    window: window.width,
    scale,
  });
  const gauge = <Gauge measure={measure} of={[...lines, longest].map((line, i) => <Words key={i} as="lead" piece>{line}</Words>)} />;
  return { fit, lines, gauge };
}

/**
 * The one large thing of a page: a fixed form that code filled. Off a phone two short lines stand on one; on a phone
 * they stay two at every width and text size that can hold them. A forecast has its basis in the line under it, red
 * only where it is late.
 */
export function LargeThing({ says, level = 1, end }: LargeThingProps) {
  const look = useLook();
  const [room, setRoom] = useState<number | null>(null);
  const { fit, lines, gauge } = useFit(says, room);
  const size = useContext(LeadSize) ?? fit.size;
  const letters = look.letters('lead');
  const { basis } = says;
  return (
    <View onLayout={(e: LayoutChangeEvent) => setRoom(e.nativeEvent.layout.width)} style={{ alignSelf: 'stretch' }}>
      {gauge}
      <Words
        as="lead"
        heading={level}
        landing
        balance={fit.stands === 'flow'}
        style={{ marginVertical: -leadAir(look.locale, look.layout), fontSize: letters.fontSize * size, lineHeight: letters.lineHeight * size, letterSpacing: letters.letterSpacing * size }}
      >
        {lines.flatMap((line, i) => (i ? [fit.stands === 'set' ? '\n' : ' ', line] : [line]))}
      </Words>
      {basis || end ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'space-between', columnGap: 24, ...(look.layout === 'phone' ? { marginTop: 6 } : { minHeight: 44 }) }}>
          {basis ? (
            <Words tone="mute" style={{ flexShrink: 1 }}>
              {basis.words}
              {basis.against ? '. ' : null}
              {basis.against ? (
                <Words weight={basis.against.late ? '600' : '500'} tone={basis.against.late ? 'lateInk' : 'ink'}>
                  {basis.against.words}
                </Words>
              ) : null}
            </Words>
          ) : null}
          {end ? <Acts>{end}</Acts> : null}
        </View>
      ) : null}
    </View>
  );
}

/** The name of a part, and the ways on from it: at the end of its line, or under it on a phone. One height, so two that stand side by side share a line. */
export function Heading({ children, size = 'title', end, id }: HeadingProps) {
  const { layout } = useLook();
  const phone = layout === 'phone';
  return (
    <View style={phone ? { alignItems: 'flex-start' } : { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'space-between', columnGap: 24, minHeight: size === 'title' ? 48 : undefined }}>
      <Words as={size} heading={2} landing id={id} style={{ flexShrink: 1 }}>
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
