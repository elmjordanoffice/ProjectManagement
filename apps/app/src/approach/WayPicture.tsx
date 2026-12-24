import Svg from 'react-native-svg';
import { diamond, spanBar, type Shape } from '@almodeer/charts';
import type { ApproachChoice } from '@almodeer/domain';
import { Shapes } from '../drawings/Shapes';
import { useLook } from '../kit';

const SIZE = { width: 88, height: 44 };

/** How far a turn stops short of closing, from its foot to either end: across and up, for a turn of 1. */
const OPEN = { across: 0.5, up: 0.866 } as const;

/** Turns side by side, each almost closed: the first is the one that runs, the rest are to come. */
const turns = (count: number, from: number, each: number, y: number, r: number): Shape[] =>
  Array.from({ length: count }, (_, i) => ({ d: `M${from + (i + 0.5) * each - r * OPEN.across} ${y + r * OPEN.up}a${r} ${r} 0 1 1 ${r * OPEN.across * 2} 0`, line: i ? 'planned' : 'ink', width: 2, round: true }));

const { width: W, height: H } = SIZE;
const COLUMN = (W - 4) / 3;

/** Each way as it runs: one step after another to a date; short turns; both; and cards that move over a board. */
const DRAWN: Record<ApproachChoice, readonly Shape[]> = {
  step_by_step: [spanBar(2, W * 0.36, 8, { height: 8 }), spanBar(W * 0.28, W * 0.64, 22, { kind: 'plan', height: 10 }), spanBar(W * 0.54, W * 0.84, 36, { kind: 'plan', height: 10 }), ...diamond('promised', W - 7, 36, { r: 5.5 })],
  sprints: turns(4, 0, W / 4, H / 2, 8),
  mixed: [spanBar(2, W - 20, 10, { kind: 'plan', height: 10 }), ...diamond('promised', W - 7, 10, { r: 5.5 }), ...turns(4, 0, (W - 18) / 4, 33, 6.5)],
  flow: [0, 1, 2, 3].flatMap((c): Shape[] => {
    const x = 2 + c * COLUMN;
    const cards = [3, 2, 1][c] ?? 0;
    return [
      { d: `M${x} 4V${H - 4}`, line: 'hair', width: 1.5 },
      ...Array.from({ length: cards }, (_, r) => spanBar(x + 5, x + COLUMN - 5, 10 + r * 12, c === 2 ? { height: 8 } : { kind: 'plan', height: 8 })),
    ];
  }),
};

/** A small drawing of how the work runs. The name beside it says the same. */
export function WayPicture({ of }: { of: ApproachChoice }) {
  const { rtl } = useLook();
  return (
    <Svg {...SIZE} viewBox={`0 0 ${W} ${H}`} aria-hidden style={{ flexShrink: 0, transform: rtl ? [{ scaleX: -1 }] : undefined }}>
      <Shapes of={DRAWN[of]} />
    </Svg>
  );
}
