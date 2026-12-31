/**
 * The sprints a project keeps, as the list has them: one that ran is a row that opens as its record, and the ones that never
 * started, with nothing in them to open, are one row for as long as they follow each other and ended the same way.
 */
export interface KeptRow<S> {
  sprints: readonly [S, ...S[]];
  /** Whether it opens: only what ran has a record. */
  opens: boolean;
}

export function keptRows<S extends { started: boolean; goal: string | null }>(sprints: readonly S[], ended: (sprint: S) => string): KeptRow<S>[] {
  const rows: { sprints: [S, ...S[]]; opens: boolean }[] = [];
  for (const sprint of sprints) {
    const last = rows.at(-1);
    // A goal somebody wrote is read with its own sprint.
    if (last && !sprint.started && !last.opens && !sprint.goal && !last.sprints[0].goal && ended(last.sprints[0]) === ended(sprint)) last.sprints.push(sprint);
    else rows.push({ sprints: [sprint], opens: sprint.started });
  }
  return rows;
}
