import { useCallback } from 'react';
import { View } from 'react-native';
import { benefitTracks, tracksShown, TRACKS_WIDE, type StoneState, type TrackPiece } from '@almodeer/charts';
import { benefitPageWords, pluralise } from '@almodeer/i18n';
import type { Press } from '../../kit/hand';
import { useLook } from '../../kit/look';
import { Target } from '../../kit/Target';
import { Words } from '../../kit/Words';
import { Measured } from '../../ui/Measured';
import { Drawing } from '../Drawing';
import { Stone } from '../marks';
import { Shapes } from '../Shapes';
import { useLaid, type Pen, type PenRoom } from '../slip/pen';

/** A benefit as its row says it: every word is there, and code worked out every figure. */
export interface TrackRow {
  id: string;
  name: string;
  state: StoneState;
  stands: string;
  /** How much of the way to its target it has come; null where its figures don't say. */
  share: number | null;
  now: { figure: string; rest: string } | null;
  before: string | null;
  goal: { figure: string; when: string | null; late: boolean } | null;
  /** What stands in place of its bar while it has no figure. */
  nothing: string;
  open: Press;
}

const trackOf = ({ id, share, now, before, goal }: TrackRow) => ({ id, share, now: now !== null, before: before !== null, target: goal !== null });

/** Every benefit before and after against its target, on one scale: the share of the way it has come. */
export function Tracks({ rows, said, onRest }: { rows: readonly TrackRow[]; said: string; /** The way to all of them, where the last row counts the ones there is no room for. */ onRest: () => void }) {
  const key = JSON.stringify(rows.map(({ open: _, ...row }) => row));
  const lay = useCallback((room: PenRoom, pen: Pen<TrackPiece>) => ({ ...benefitTracks(rows.map(trackOf), room, pen), rest: tracksShown(rows, room.width, room.scale).rest, wide: room.width / room.scale >= TRACKS_WIDE }), [rows]);
  // The pen measures before the drawing knows how many rows it leaves out, so the count is measured at its longest.
  const write = useCallback((piece: TrackPiece) => <PieceWords piece={piece} rows={rows} rest={rows.length} />, [rows]);
  const { onSize, laid, unseen } = useLaid(lay, write, key);
  return (
    <Measured onSize={onSize}>
      <Drawing
        said={said}
        draw={() => ({
          height: laid?.height ?? 0,
          under: laid ? <Shapes of={laid.under} /> : null,
          over: laid ? <Shapes of={laid.over} /> : null,
          labels: (laid?.labels ?? []).map(({ piece, ...label }) => {
            const to = piece.is === 'rest' ? { onPress: onRest } : piece.is === 'name' ? rows.find(({ id }) => id === piece.id)?.open : undefined;
            const words = <PieceWords piece={piece} rows={rows} rest={laid?.rest ?? 0} beside={laid?.wide} />;
            return {
              ...label,
              silent: !to,
              words: to ? (
                <Target to={to} style={{ minHeight: 24, maxWidth: '100%', justifyContent: 'center' }}>
                  {words}
                </Target>
              ) : (
                words
              ),
            };
          }),
        })}
      />
      {unseen}
    </Measured>
  );
}

function PieceWords({ piece, rows, rest, beside = false }: { piece: TrackPiece; rows: readonly TrackRow[]; rest: number; beside?: boolean | undefined }) {
  const { locale } = useLook();
  const w = benefitPageWords(locale);
  if (piece.is === 'head')
    return (
      <Words as="small" weight="600" piece>
        {w.figure.target}
      </Words>
    );
  if (piece.is === 'rest')
    return (
      <Words as="note" weight="500">
        {pluralise(locale, w.more, rest)}
      </Words>
    );
  const row = rows.find(({ id }) => id === piece.id)!;
  switch (piece.is) {
    case 'name':
      return (
        <View>
          <Words weight="600" record="longer">
            {row.name}
          </Words>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 7, marginTop: 3 }}>
            <StoneAt state={row.state} />
            <Words as="note" weight={row.state === 'risk' || row.state === 'late' ? '500' : '400'} tone={row.state === 'risk' ? 'riskInk' : row.state === 'late' ? 'lateInk' : 'ink'} style={{ flexShrink: 1 }}>
              {row.stands}
            </Words>
          </View>
        </View>
      );
    case 'now':
      return (
        <Words as="name" weight="600" piece>
          {row.now!.figure}
          <Words as="note" weight="400" tone="mute">
            {` ${row.now!.rest}`}
          </Words>
        </Words>
      );
    case 'before':
      return (
        <Words as="note" tone="mute">
          {row.before}
        </Words>
      );
    case 'target':
      return <Goal goal={row.goal!} beside={beside} />;
    case 'none':
      return (
        <Words as="note" tone="mute">
          {row.nothing}
        </Words>
      );
  }
}

/** A stone in a column of its own, on its words' first line. */
function StoneAt({ state }: { state: StoneState }) {
  const { scale } = useLook();
  return (
    <View style={{ width: 16 * scale, height: 20 * scale, alignItems: 'center', justifyContent: 'center' }}>
      <Stone state={state} />
    </View>
  );
}

function Goal({ goal: { figure, when, late }, beside }: { goal: NonNullable<TrackRow['goal']>; beside: boolean }) {
  const { locale } = useLook();
  const w = benefitPageWords(locale).figure;
  const by = when ? (
    <Words as="note" weight={late ? '600' : '400'} tone={late ? 'lateInk' : 'mute'}>
      {when}
    </Words>
  ) : null;
  // Under the head that names the line, its own words are the figure and the day; elsewhere it says what it is.
  if (beside)
    return (
      <View>
        <Words weight="600">{figure}</Words>
        {by}
      </View>
    );
  return (
    <Words as="note">
      {`${w.target} `}
      <Words as="note" weight="600">
        {figure}
      </Words>
      {by ? ' ' : ''}
      {by}
    </Words>
  );
}
