/**
 * The milestone a deliverable would hang on, offered before a person links the two
 * (docs/ui/pages/roles.md section 18): "Solution design document" and "Solution design accepted". By
 * name alone, as lessons are matched: the milestone that shares the most neighbouring words with the
 * deliverable's title. Where two share as many, or none shares any, nothing is offered: a person links
 * it. It is never a link by itself, and nothing counts it as one.
 */
import { matchWords, titlePairs } from './lessons';

export function suggestedMilestone<M extends { name: string }>(title: string, milestones: readonly M[]): M | null {
  const pairs = titlePairs(title).map((p) => p.join(' '));
  const whole = matchWords(title).join(' ');
  if (whole === '') return null;
  const shared = milestones
    .map((milestone) => {
      const theirs = new Set(titlePairs(milestone.name).map((p) => p.join(' ')));
      // A title of one word is held only by a milestone of the same name.
      const same = matchWords(milestone.name).join(' ') === whole;
      return { milestone, n: same ? pairs.length + 1 : new Set(pairs.filter((p) => theirs.has(p))).size };
    })
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);
  return shared[0] && shared[0].n !== shared[1]?.n ? shared[0].milestone : null;
}
