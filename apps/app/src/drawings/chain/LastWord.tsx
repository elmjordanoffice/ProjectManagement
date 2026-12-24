import { layLastWord } from '@almodeer/charts';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import type { LastWordProps } from './contract';

/** The days since somebody's last word. They are ink: nobody is late by not writing. */
export function LastWord({ days, said, own = false }: LastWordProps) {
  return (
    <Drawing
      said={said}
      draw={({ width }) => {
        const { height, shapes } = layLastWord(width, days, own);
        return { height, over: <Shapes of={shapes} />, labels: [] };
      }}
    />
  );
}
