import { across, down, type Shape } from '../shapes';
import { sizeIn, type WorkPlace, type WorkRoom } from './room';

/** A person's place: how much they can move the project, and how much they care about it, 1 to 3 each. */
export interface StandingPerson {
  id: string;
  influence: number;
  interest: number;
}

export interface StandingLaid {
  height: number;
  shapes: Shape[];
  places: WorkPlace[];
  /** Where each person stands: the middle of their face, and the room they have. */
  people: { id: string; s: number; y: number; w: number }[];
}

/** A face with its name under it. */
const PERSON = { wide: 72, tall: 74, over: 14 } as const;
const GRADES = [3, 2, 1] as const;

/**
 * Everybody by influence and interest (docs/ui/house-style.md 6.3). The two dashed lines are the rule's own: high is the
 * last third of each way, so each of the four parts is one way to deal with someone. The names of the four stand over and
 * under the frame, where no line meets them at any size: `keep_satisfied`, `manage_closely`, `watch`, `keep_informed`;
 * `influence` and `interest` name the two ways.
 */
export function layStanding(room: WorkRoom, people: readonly StandingPerson[]): StandingLaid {
  const { width: w, scale: k, small } = room;
  const size = sizeIn(room);
  const third = w / 3;
  const tall = (...keys: string[]) => Math.max(small, ...keys.map((key) => size(key).height));
  const top = small + 8 + tall('keep_satisfied', 'manage_closely') + 6;
  const per = Math.max(1, Math.floor(third / (PERSON.wide * k)));
  const at = (influence: number, interest: number) => people.filter((p) => p.influence === influence && p.interest === interest);
  const placed: StandingLaid['people'] = [];
  let y = top;
  let high = top;
  for (const influence of GRADES) {
    const rows = Math.max(1, ...[1, 2, 3].map((interest) => Math.ceil(at(influence, interest).length / per)));
    for (const interest of [1, 2, 3]) {
      const here = at(influence, interest);
      here.forEach((p, i) => {
        const row = Math.floor(i / per);
        const beside = Math.min(per, here.length - row * per);
        placed.push({ id: p.id, s: (interest - 1) * third + (third / beside) * ((i % per) + 0.5), y: y + PERSON.over * k + row * PERSON.tall * k, w: third / beside });
      });
    }
    y += (PERSON.over + rows * PERSON.tall) * k;
    if (influence === 3) high = y;
  }
  const wide = third * 2;
  const rule = { line: 'control', width: 1.25, dash: '3 3' } as const;
  const edge = { line: 'planned', width: 1.5 } as const;
  const under = y + 6;
  const foot = under + tall('watch', 'keep_informed') + 6;
  return {
    height: foot + small,
    shapes: [
      { d: down(wide, top, y), ...rule },
      { d: across(0, w, high), ...rule },
      { d: down(0.75, top, y) + across(0.75, w, y), ...edge },
    ],
    places: [
      { key: 'influence', s: 0, y: 0, w, silent: true },
      { key: 'keep_satisfied', s: 0, y: small + 8, w: wide - 8 },
      { key: 'manage_closely', s: wide, y: small + 8, w: third },
      { key: 'watch', s: 0, y: under, w: wide - 8 },
      { key: 'keep_informed', s: wide, y: under, w: third },
      { key: 'interest', s: w, y: foot, w, a: 'end', silent: true },
    ],
    people: placed,
  };
}
