import { laySilence } from '@almodeer/charts';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import type { SilenceProps } from './contract';

/** The days since somebody's last word. They are ink: nobody is late by not writing. */
export function Silence({ days, said, own = false }: SilenceProps) {
  return (
    <Drawing
      said={said}
      draw={({ width }) => {
        const { height, shapes } = laySilence(width, days, own);
        return { height, over: <Shapes of={shapes} />, labels: [] };
      }}
    />
  );
}
