import { round } from '../../geometry';
import { stone } from '../marks';
import { across, down, type Shape } from '../shapes';

/** A place on the square: likelihood runs up, impact runs across, 1 to 5 each. */
export interface RatingPlace {
  likelihood: number;
  impact: number;
}

export interface RatingLaid {
  side: number;
  shapes: Shape[];
  /** Each place a pointer or a finger may press, from the reading side and from the top. */
  places: (RatingPlace & { s: number; y: number })[];
}

/** A place is as large as a finger. */
export const RATING_PLACE = 44;
const GRADES = [1, 2, 3, 4, 5] as const;

/**
 * The rating square (docs/ui/house-style.md 6.3): a dot is a place it could stand, the stone where it stands, and a
 * stepped line goes round what needs attention, by the project's own rule (`needs`). No score and no filled area. What nobody
 * has rated yet has no stone.
 */
export function layRating(value: RatingPlace | null, needs: (place: RatingPlace) => boolean): RatingLaid {
  const C = RATING_PLACE;
  const side = C * 5;
  const x = (impact: number) => (impact - 0.5) * C;
  const y = (likelihood: number) => side - (likelihood - 0.5) * C;
  const shapes: Shape[] = [];

  // From the top, down each column to the least likelihood that needs attention there.
  let line = '';
  let foot: number | null = null;
  for (const impact of GRADES) {
    const least = GRADES.find((likelihood) => needs({ likelihood, impact }));
    if (least === undefined) continue;
    const to = side - (least - 1) * C;
    if (foot === null) line = `M${(impact - 1) * C} 1V${to}`;
    else if (to !== foot) line += `H${(impact - 1) * C}V${to}`;
    foot = to;
  }
  if (line) shapes.push({ d: `${line}H${side - 1}`, line: 'control', width: 1.25, dash: '3 3' });
  shapes.push({ d: down(0, 0, side) + across(0, side, side).replace('M', 'L'), line: 'planned', width: 1.5 });

  const places = GRADES.flatMap((likelihood) => GRADES.map((impact) => ({ likelihood, impact })));
  for (const p of places) {
    if (value && p.likelihood === value.likelihood && p.impact === value.impact) shapes.push(stone(needs(p) ? 'risk' : 'open', x(p.impact), y(p.likelihood) + 9, 1.35));
    else shapes.push({ d: `M${round(x(p.impact))} ${round(y(p.likelihood))}h.01`, line: 'planned', width: 4.5, round: true });
  }
  return { side, shapes, places: places.map((p) => ({ ...p, s: (p.impact - 1) * C, y: (5 - p.likelihood) * C })) };
}
