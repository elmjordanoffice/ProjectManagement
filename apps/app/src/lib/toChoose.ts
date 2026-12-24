type Named = { id: string; onProject: boolean };

/**
 * Those there are to choose from (docs/delivery-and-agile.md section 4.7): nothing more is given to somebody who was removed from
 * the project, and whoever holds it already stays among them. Where something said or done is written down, they can still be named.
 */
export const toChoose = <P extends Named>(people: readonly P[], held: readonly (string | null | undefined)[] = []): P[] => people.filter((p) => p.onProject || held.includes(p.id));
