import { useState } from 'react';
import { View } from 'react-native';
import Svg from 'react-native-svg';
import { lineBar, overBar, worthBars, type Shape } from '@almodeer/charts';
import { useLook } from '../../kit/look';
import { Shapes } from '../Shapes';
import { Measured } from '../../ui/Measured';

/** Marks alone, the width of where they stand: what they show is in the words beside them. */
function Marks({ said, draw }: { /** Where the words beside them don't say it. */ said?: string; draw: (width: number) => { height: number; under: readonly Shape[]; over?: readonly Shape[] } }) {
  const { rtl } = useLook();
  const [width, setWidth] = useState(0);
  const { height, under, over = [] } = draw(Math.max(1, width));
  return (
    <Measured
      onSize={(size) => setWidth(Math.floor(size.width))}
      {...(said ? ({ role: 'img', 'aria-label': said, accessible: true } as const) : { 'aria-hidden': true })}
      style={{ alignSelf: 'stretch', height, transform: rtl ? [{ scaleX: -1 }] : undefined }}
    >
      {width ? (
        <Svg width={width} height={height} style={{ overflow: 'visible' }}>
          <Shapes of={[...under, ...over]} />
        </Svg>
      ) : null}
    </Measured>
  );
}

/** A line's own bar: its budget as an outline, what is spent of it solid. `most` is the longest it is read beside. */
export const LineBar = ({ planned, spent, most }: { planned: number; spent: number; most: number }) => <Marks draw={(width) => lineBar(width, { planned, spent }, most)} />;

/** What would be over the budget, hatched, on the lines' own scale. */
export const OverBar = ({ by, most }: { by: number; most: number }) => <Marks draw={(width) => overBar(width, by, most)} />;

/** What a line has cost, over what its work is worth. */
export const WorthBars = ({ spent, worth, most, said }: { spent: number; worth: number; most: number; said: string }) => <Marks said={said} draw={(width) => worthBars(width, { spent, worth }, most)} />;
