/**
 * The projects that count towards All my projects (docs/one-today.md section 3; decision E132): those
 * the person holds a role on that are not archived. It is offered with two or more.
 */
export function heldProjects<P extends { myRole: string | null; archivedOn: string | null }>(projects: readonly P[]): { projects: P[]; offered: boolean } {
  const held = projects.filter((p) => p.myRole !== null && !p.archivedOn);
  return { projects: held, offered: held.length >= 2 };
}
