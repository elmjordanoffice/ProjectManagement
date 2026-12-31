import { useCallback, type ReactNode } from 'react';
import { budgetCuts, budgetFrame, type BudgetCut, type BudgetPiece } from '@almodeer/charts';
import { budgetEnds, budgetPageWords, budgetSaid, isolate, pluralise, type BudgetMoney } from '@almodeer/i18n';
import { useLook } from '../../kit/look';
import { Target } from '../../kit/Target';
import { Words } from '../../kit/Words';
import { Measured } from '../../ui/Measured';
import { Drawing } from '../Drawing';
import { Shapes } from '../Shapes';
import { useLaid, type Pen, type PenRoom } from '../slip/pen';

/** A line of the budget, in whole minor units. */
export interface MoneyLine {
  id: string;
  name: string;
  plannedMinor: string;
  spentMinor: string;
}

export interface MoneyEnds {
  /** What the work would cost if the rest is on budget, and if costs carry on: nothing while it is too early to say. */
  planMinor: bigint | null;
  paceMinor: bigint | null;
}

export const cutOf = ({ id, plannedMinor, spentMinor }: MoneyLine): BudgetCut => ({ id, planned: Number(plannedMinor), spent: Math.max(0, Number(spentMinor)) });

export interface BudgetBarProps extends MoneyEnds {
  lines: readonly MoneyLine[];
  plannedMinor: string;
  money: BudgetMoney;
  /** A line's name opens it. */
  onLine?: (id: string) => void;
  /** The way to all of them, where the last part of the bar holds several. */
  onRest?: () => void;
}

/** The whole budget as one bar cut by its lines, and past its edge what the work would cost more. */
export function BudgetBar({ lines, plannedMinor, planMinor, paceMinor, money, onLine, onRest }: BudgetBarProps) {
  const { locale } = useLook();
  const { currency, digits } = money;
  const rest = budgetCuts(lines.map(cutOf)).rest?.count ?? 0;
  const key = JSON.stringify([lines, plannedMinor, String(planMinor), String(paceMinor), currency, digits]);
  const lay = useCallback(
    (room: PenRoom, pen: Pen<BudgetPiece>) => budgetFrame(lines.map(cutOf), { plan: planMinor === null ? null : Number(planMinor), pace: paceMinor === null ? null : Number(paceMinor) }, room, pen),
    [lines, planMinor, paceMinor],
  );
  const write = useCallback(
    (piece: BudgetPiece) => <PieceWords piece={piece} ends={budgetEnds(locale, { plannedMinor, planMinor }, { currency, digits })} name={(id) => lines.find((line) => line.id === id)?.name ?? ''} rest={rest} />,
    [locale, plannedMinor, planMinor, currency, digits, lines, rest],
  );
  const { onSize, laid, unseen } = useLaid(lay, write, key);
  return (
    <Measured onSize={onSize}>
      <Drawing
        said={budgetSaid(locale, { plannedMinor, planMinor, paceMinor }, money)}
        draw={() => ({
          height: laid?.height ?? 0,
          under: laid ? <Shapes of={laid.under} /> : null,
          over: laid ? <Shapes of={laid.over} /> : null,
          labels: (laid?.labels ?? []).map(({ piece, ...label }) => ({
            ...label,
            // The ends are in the drawing's own sentence; a line's name is a way to it.
            silent: piece.is !== 'line' && piece.is !== 'rest',
            words: <Pressed to={piece.is === 'line' && onLine ? () => onLine(piece.id) : piece.is === 'rest' ? onRest : undefined}>{write(piece)}</Pressed>,
          })),
        })}
      />
      {unseen}
    </Measured>
  );
}

/** The same lines stand in the table under the drawing, each a row of its own, so a finger isn't asked to hit a name here. */
function Pressed({ to, children }: { to: (() => void) | undefined; children: ReactNode }) {
  if (!to) return children;
  return (
    <Target to={{ onPress: to }} style={{ minHeight: 24, marginVertical: -2, justifyContent: 'center', maxWidth: '100%' }}>
      {children}
    </Target>
  );
}

function PieceWords({ piece, ends, name, rest }: { piece: BudgetPiece; ends: ReturnType<typeof budgetEnds>; name: (id: string) => string; rest: number }) {
  const { locale } = useLook();
  const { drawing: w } = budgetPageWords(locale);
  switch (piece.is) {
    case 'budget':
      return (
        <Words as="note" weight="600" piece>
          {`${w.budget} `}
          <Words weight="400" tone="mute">
            {ends.budget}
          </Words>
        </Words>
      );
    case 'plan':
      return (
        <Words as="note" weight="600" piece>
          {`${ends.plan ?? ''} `}
          <Words weight="400">{w.plan}</Words>
        </Words>
      );
    case 'pace':
      return (
        <Words as="note" weight="600" tone="lateInk" piece>
          {`${w.over} `}
          <Words weight="400" tone="ink">
            {w.pace}
          </Words>
        </Words>
      );
    case 'rest':
      return (
        <Words as="note" weight="500">
          {pluralise(locale, w.rest, rest)}
        </Words>
      );
    case 'line':
      return (
        <Words as="note" weight="500">
          {isolate(name(piece.id))}
        </Words>
      );
  }
}
