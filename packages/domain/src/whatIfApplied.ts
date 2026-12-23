/**
 * What an applied scenario shows (docs/foresight.md section 6.7): a record of what was applied,
 * frozen when it was applied. Its result is the one worked out on the plan just before applying, and
 * the names it reads are the records' names then, so a change still reads "UX design and clickable
 * prototype" after its link was rewritten and the page never works it out again against the plan it
 * changed. The server keeps it in the transaction that applies the scenario (migration 0107).
 */
import { workOutScenario, type WhatIfBase, type WhatIfChange, type WhatIfPlan, type WhatIfResult } from './whatIf';

/** The names of the records a scenario's changes name, as `changeLine` reads them. */
export interface WhatIfNames {
  schedule: { tasks: readonly { id: string; name: string }[]; links: readonly { id: string; predecessorId: string; successorId: string }[] };
  dependencies: readonly { id: string; title: string }[];
  assumptions: readonly { id: string; title: string; taskId: string | null }[];
  clientDuties: readonly { id: string; label: string }[];
  lines: readonly { id: string; name: string }[];
}

/** An applied scenario's frozen record: its result then, and what its words read. */
export interface WhatIfApplied {
  result: WhatIfResult;
  names: WhatIfNames;
  money: WhatIfPlan['money'];
  payPeriod: WhatIfPlan['payPeriod'];
}

/** The records the changes name, and the tasks those name in turn, with their names now. */
export function namesFor(plan: WhatIfPlan, changes: readonly WhatIfChange[]): WhatIfNames {
  const taskIds = new Set<string>();
  const linkIds = new Set<string>();
  const entryIds = new Set<string>();
  const dutyIds = new Set<string>();
  const lineIds = new Set<string>();
  for (const c of changes) {
    if ('taskId' in c) taskIds.add(c.taskId);
    if (c.kind === 'dependency' || c.kind === 'assumption') entryIds.add(c.entryId);
    if (c.kind === 'duty') dutyIds.add(c.itemId);
    if (c.kind === 'overlap') {
      linkIds.add(c.linkId);
      taskIds.add(c.fromTaskId);
    }
    if (c.kind === 'cost') lineIds.add(c.lineId);
  }
  const links = plan.schedule.links.filter((l) => linkIds.has(l.id)).map((l) => ({ id: l.id, predecessorId: l.predecessorId, successorId: l.successorId }));
  for (const l of links) taskIds.add(l.successorId).add(l.predecessorId);
  const assumptions = plan.assumptions.filter((a) => entryIds.has(a.id)).map((a) => ({ id: a.id, title: a.title, taskId: a.taskId }));
  for (const a of assumptions) if (a.taskId) taskIds.add(a.taskId);
  return {
    schedule: { tasks: plan.schedule.tasks.filter((t) => taskIds.has(t.id)).map((t) => ({ id: t.id, name: t.name })), links },
    dependencies: plan.dependencies.filter((d) => entryIds.has(d.id)).map((d) => ({ id: d.id, title: d.title })),
    assumptions,
    clientDuties: plan.clientDuties.filter((d) => dutyIds.has(d.id)).map((d) => ({ id: d.id, label: d.label })),
    lines: plan.lines.filter((l) => lineIds.has(l.id)).map((l) => ({ id: l.id, name: l.name })),
  };
}

/** What a scenario shows at the moment it is applied, on the plan just before it is applied. */
export function appliedRecord(plan: WhatIfPlan, changes: readonly WhatIfChange[], base: WhatIfBase): WhatIfApplied {
  return { result: workOutScenario(plan, changes, base), names: namesFor(plan, changes), money: plan.money, payPeriod: plan.payPeriod };
}
