/**
 * What to try first where nothing is kept yet: a few questions from this project's own plan, each worked out from the plan
 * the page has read already, so nobody waits for them and the server is asked for nothing.
 */
import { changeDates, workOutPlanAsIs, workOutScenario, type ChangeDates, type WhatIfChange, type WhatIfChangeKind, type WhatIfPlan } from '@almodeer/domain';
import type { Locale, WhatIfPageWords } from '@almodeer/i18n';
import { dated, later, newChange, partsOf } from './changes';

const ASKED = ['dependency', 'overlap', 'duration', 'assumption', 'defer', 'daysOff'] as const satisfies readonly WhatIfChangeKind[];
const QUESTIONS = 4;

export interface Idea {
  kind: (typeof ASKED)[number];
  change: WhatIfChange;
  /** "What if the build starts before the design is done?" */
  words: string;
  dates: ChangeDates;
}

/** Asked of the work that go-live waits for with no day to spare, where there is a record about it: a change there says the most. */
function closest(change: WhatIfChange | null, plan: WhatIfPlan, critical: ReadonlySet<string>): WhatIfChange | null {
  if (change?.kind === 'duration') {
    const task = dated(plan).find((t) => t.duration > 0 && critical.has(t.id));
    return task ? { ...change, taskId: task.id, days: task.duration + 5 } : change;
  }
  if (change?.kind === 'dependency') {
    const entry = plan.dependencies.find((x) => x.taskId && critical.has(x.taskId));
    return entry ? { ...change, entryId: entry.id, on: later(entry.neededBy, plan.today, 14) } : change;
  }
  if (change?.kind === 'assumption') {
    const entry = plan.assumptions.find((x) => x.taskId && critical.has(x.taskId));
    return entry ? { ...change, entryId: entry.id } : change;
  }
  return change;
}

/** `asIs`: the plan with nothing changed, which each of them is read against. */
export function ideasOf(locale: Locale, w: WhatIfPageWords, plan: WhatIfPlan): { asIs: ChangeDates; ideas: Idea[] } {
  const base = workOutPlanAsIs(plan);
  const datesOf = (changes: readonly WhatIfChange[]) => changeDates(plan, changes, workOutScenario(plan, changes, 'plan', base, { chances: false }));
  const critical = new Set(base.critical);
  const ideas: Idea[] = [];
  for (const kind of ASKED) {
    if (ideas.length === QUESTIONS) break;
    // A go-live that no work leads to has no day that anything could come after.
    if (kind === 'defer' && base.unlinked) continue;
    const change = closest(newChange(kind, plan), plan, critical);
    const parts = change && partsOf(locale, w, change, plan);
    if (!change || !parts) continue;
    const dates = datesOf([change]);
    // Nor is a change worth asking about that would leave it so.
    if (dates.key.unlinked && !base.unlinked) continue;
    const name = (part: 'entry' | 'task') => parts[part]?.words ?? '';
    const words = {
      dependency: () => w.named(w.start.dependency, name('entry')),
      overlap: () => w.fill(w.start.overlap, { task: w.name1(name('task')), from: w.name1(parts.from?.words ?? '') }),
      duration: () => w.named(w.start.duration, name('task')),
      assumption: () => w.named(w.start.assumption, name('entry')),
      defer: () => w.named(w.start.defer, name('task')),
      daysOff: () => w.start.daysOff,
    }[kind]();
    ideas.push({ kind, change, words, dates });
  }
  return { asIs: datesOf([]), ideas };
}
