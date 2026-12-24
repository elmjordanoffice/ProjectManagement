import type { PlanSnapshot } from '../../plan/data';
import { initialsOf } from '../../ui/initials';
import type { Pickable } from './WhoPick';
import type { LogPage } from './useLog';
import { sideOf } from './who';

type Parties = LogPage['parties'];

/** Who can answer for an entry: people of ours, and the sponsor. */
export const ownersOf = (parties: Parties): Pickable[] => peopleOf(parties.filter((p) => p.kind === 'internal' || p.kind === 'sponsor'));
/** Who can say whether an assumption holds: anyone the project names, and whether they are on it still. */
export const peopleOf = (parties: Parties): Pickable[] => parties.flatMap((p) => p.people.map((x) => ({ id: x.id, name: x.name, initials: initialsOf(x.name), side: sideOf(p.kind), onProject: x.onProject })));

/** The work that isn't done, under its phase, for one of it to be chosen. What is chosen already stays. */
export function workOf(plan: PlanSnapshot, chosen: string | null): { id: string; words: string; record: true; under: boolean }[][] {
  const left = plan.tasks.filter((t) => t.status !== 'done' || t.id === chosen).sort((a, b) => a.row - b.row);
  const groups: (typeof left)[] = [];
  for (const t of left) {
    const top = t.wbs.split('.')[0];
    const last = groups.at(-1);
    if (last && last[0]!.wbs.split('.')[0] === top) last.push(t);
    else groups.push([t]);
  }
  return groups.map((g) => g.map((t) => ({ id: t.id, words: t.name, record: true as const, under: t.level > 1 })));
}
