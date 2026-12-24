import { dayNumber, lateDays } from '@almodeer/charts';
import type { Day } from '../../kit/hand';
import { useLook } from '../../kit/look';
import { Words } from '../../kit/Words';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';

export interface LateDaysProps {
  due: Day;
  done: Day;
  accepted: Day | null;
  /** The days between, counted: "28 days late". */
  words: string;
  /** The whole of it in one sentence. */
  said: string;
}

/** The days from the one a thing was due by to the ones it was delivered and accepted. What each mark is stands under it, in words. */
export function LateDays({ due, done, accepted, words, said }: LateDaysProps) {
  const { scale } = useLook();
  const facts = { due: dayNumber(due), done: dayNumber(done), accepted: accepted ? dayNumber(accepted) : null };
  const late = done > due;
  return (
    <Drawing
      said={said}
      draw={({ width, sizeOf }) => {
        const top = (sizeOf('counted')?.height ?? 20 * scale) + 2;
        const drawn = lateDays(facts, width, top);
        return {
          height: drawn.height,
          over: <Shapes of={drawn.shapes} />,
          labels: [
            {
              key: 'counted', s: Math.max(0, Math.min(late ? drawn.counted : 0, width - (sizeOf('counted')?.width ?? 0))), y: 0, w: width, silent: true, bare: true,
              words: (
                <Words as="note" weight="600" tone={late ? 'lateInk' : 'ink'}>
                  {words}
                </Words>
              ),
            },
          ],
        };
      }}
    />
  );
}
