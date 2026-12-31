import { useCallback } from 'react';
import { benefitValues, type ValuePiece, type ValuePlace } from '@almodeer/charts';
import { useLook } from '../../kit/look';
import { Words } from '../../kit/Words';
import { Measured } from '../../ui/Measured';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import { useLaid, type Pen, type PenRoom } from '../slip/pen';

/** One period of a benefit as it stands in its drawing: its name, its figure, or the words in its place. */
export interface PlaceSaid {
  value: number | null;
  /** The figure on its bar. */
  figure: string | null;
  before: boolean;
  /** Its target falls in it. */
  target: boolean;
  name: string;
  /** The name on two lines, where a column is narrow. */
  split: string;
  note: string | null;
}

export interface ValuesProps {
  places: readonly PlaceSaid[];
  target: { value: number; words: string } | null;
  /** What is marked between two periods, and how many stand before it. */
  event: { after: number; words: string } | null;
  said: string;
}

const placeOf = ({ value, before, target, note }: PlaceSaid): ValuePlace => ({ value, before, target, note: note !== null });

/** One benefit period by period from zero, with its target across it. */
export function Values({ places, target, event, said }: ValuesProps) {
  const lay = useCallback((room: PenRoom, pen: Pen<ValuePiece>) => benefitValues({ places: places.map(placeOf), target: target?.value ?? null, event: event?.after ?? null }, room, pen), [places, target, event]);
  const write = useCallback((piece: ValuePiece) => <PieceWords piece={piece} places={places} target={target?.words ?? ''} event={event?.words ?? ''} />, [places, target, event]);
  const { onSize, laid, unseen } = useLaid(lay, write, JSON.stringify([places, target, event]));
  return (
    <Measured onSize={onSize}>
      <Drawing
        said={said}
        draw={() => ({
          height: laid?.height ?? 0,
          under: laid ? <Shapes of={laid.under} /> : null,
          over: laid ? <Shapes of={laid.over} /> : null,
          labels: (laid?.labels ?? []).map(({ piece, ...label }) => ({ ...label, silent: true, words: write(piece) })),
        })}
      />
      {unseen}
    </Measured>
  );
}

function PieceWords({ piece, places, target, event }: { piece: ValuePiece; places: readonly PlaceSaid[]; target: string; event: string }) {
  const { layout } = useLook();
  if (piece.is === 'target')
    return (
      <Words as="note" weight="600" piece>
        {target}
      </Words>
    );
  if (piece.is === 'event')
    return (
      <Words as="small" weight="500" piece>
        {event}
      </Words>
    );
  const place = places[piece.i]!;
  if (piece.is === 'value')
    return (
      <Words as={layout === 'phone' ? 'note' : 'body'} weight="600" figures piece>
        {place.figure}
      </Words>
    );
  const named = piece.is === 'name';
  const bold = named && place.before;
  return (
    <Words as="small" tone={bold ? 'ink' : 'mute'} weight={bold ? '500' : '400'} align="center" piece={named && !piece.split}>
      {named ? (piece.split ? place.split : place.name) : place.note}
    </Words>
  );
}
