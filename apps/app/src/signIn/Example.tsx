import { diamond, spanBar } from '@almodeer/charts/draw/marks';
import { across, dashes, dayScale, down, type Shape } from '@almodeer/charts/draw/shapes';
import { dayNumber } from '@almodeer/charts/time';
import { EXAMPLE, exampleSaid, signInWords } from '@almodeer/i18n';
import { Drawing } from '../drawings/Drawing';
import { Shapes } from '../drawings/Shapes';
import { useLook } from '../kit/look';
import { Words } from '../kit/Words';

/** The marks are as much larger than a page's own as the drawing is: it is the only one there. */
const MARK = { wide: 13, narrow: 11 };
const heavier = (shapes: readonly Shape[], width: number) => shapes.map((shape) => (shape.line ? { ...shape, width } : shape));

/** What the app keeps in view, for somebody who hasn't been in it: the contract's date, today, and where the project is heading. */
export function Example() {
  const { locale } = useLook();
  const w = signInWords(locale).example;
  const { due, inContract, lands, how, said } = exampleSaid(locale);
  const date = (words: string, basis: string, late = false) => (
    <>
      <Words as="title" align={late ? 'end' : 'center'} tone={late ? 'lateInk' : undefined} piece>
        {words}
      </Words>
      <Words as="note" tone="mute" align={late ? 'end' : 'center'} balance>
        {basis}
      </Words>
    </>
  );
  return (
    <Drawing
      said={said}
      draw={({ width, scale, sizeOf }) => {
        const r = width >= 480 * scale ? MARK.wide : MARK.narrow;
        const { at } = dayScale(dayNumber(EXAMPLE.start), dayNumber(EXAMPLE.lands), 1, width - r - 1);
        const [today, promised, landing] = [EXAMPLE.today, EXAMPLE.due, EXAMPLE.lands].map((day) => at(dayNumber(day))) as [number, number, number];
        const over = sizeOf('due')?.height ?? 0;
        const y = Math.max(over + 20 + r, 46);
        const under = y + 46;
        // Beside today's word where the date has room there, or else under it.
        const beside = width - today - 44 * scale;
        const low = beside < 130 * scale;
        const heading = low ? under + (sizeOf('today')?.height ?? 0) + 14 : y + r + 16;
        return {
          height: Math.max(heading + (sizeOf('lands')?.height ?? 0), under + 6 + (sizeOf('today')?.height ?? 0)),
          over: (
            <Shapes
              of={[
                { d: across(today, promised - r - 3, y), line: 'planned', width: 2.5 },
                ...dashes(promised + r + 4, landing - r - 4, y, [9, 7], { line: 'late', width: 4 }),
                spanBar(1, today, y, { height: 12 }),
                { d: down(today, y - 44, y + 44), line: 'today', width: 3, round: true },
                ...heavier(diamond('promised', promised, y, { r }), 2.5),
                ...heavier(diamond('forecast', landing, y, { r, tone: 'late' }), 2.75),
              ]}
            />
          ),
          labels: [
            { key: 'due', s: promised, y: 0, w: 200 * scale, a: 'mid', silent: true, words: date(due, inContract) },
            {
              key: 'today',
              s: today,
              y: under,
              w: 100 * scale,
              a: 'mid',
              silent: true,
              words: (
                <Words weight="600" tone="today">
                  {w.today}
                </Words>
              ),
            },
            { key: 'lands', s: width, y: heading, w: Math.min(280 * scale, low ? width : beside), a: 'end', silent: true, words: date(lands, how, true) },
          ],
        };
      }}
    />
  );
}
