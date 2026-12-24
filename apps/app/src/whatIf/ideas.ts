/**
 * What to try first where nothing is kept yet: a few questions from this project's own plan, each worked out from the plan
 * the page has read already, so nobody waits for them and the server is asked for nothing.
 */
import { changeDates, workOutPlanAsIs, workOutScenario, type ChangeDates, type WhatIfChange, type WhatIfChangeKind, type WhatIfPlan } from '@almodeer/domain';
import type { Locale, WhatIfPageWords } from '@almodeer/i18n';
import { newChange, partsOf } from './changes';

const ASKED = ['dependency', 'overlap', 'duration', 'assumption', 'defer', 'daysOff'] as const satisfies readonly WhatIfChangeKind[];
const QUESTIONS = 4;

export interface Idea {
  kind: (typeof ASKED)[number];
  change: WhatIfChange;
  /** "What if the build starts before the design is done?" */
  words: string;
  dates: ChangeDates;
}

/** `asIs`: the plan with nothing changed, which each of them is read against. */
export function ideasOf(locale: Locale, w: WhatIfPageWords, plan: WhatIfPlan): { asIs: ChangeDates; ideas: Idea[] } {
  const base = workOutPlanAsIs(plan);
  const datesOf = (changes: readonly WhatIfChange[]) => changeDates(plan, changes, workOutScenario(plan, changes, 'plan', base, { chances: false }));
  const asked = ASKED.flatMap((kind) => {
    const change = newChange(kind, plan);
    const parts = change && partsOf(locale, w, change, plan);
    if (!change || !parts) return [];
    const name = (part: 'entry' | 'task') => parts[part]?.words ?? '';
    const words = {
      dependency: () => w.named(w.start.dependency, name('entry')),
      overlap: () => w.fill(w.start.overlap, { task: w.name1(name('task')), from: w.name1(parts.from?.words ?? '') }),
      duration: () => w.named(w.start.duration, name('task')),
      assumption: () => w.named(w.start.assumption, name('entry')),
      defer: () => w.named(w.start.defer, name('task')),
      daysOff: () => w.start.daysOff,
    }[kind]();
    return [{ kind, change, words }];
  }).slice(0, QUESTIONS);
  return { asIs: datesOf([]), ideas: asked.map((idea) => ({ ...idea, dates: datesOf([idea.change]) })) };
}
