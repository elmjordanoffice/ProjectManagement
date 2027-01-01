/**
 * Somebody's place, which another person may change while their pages stand open: they are taken off the project or out of the
 * organisation, or their role there becomes another one. Each is said once, in a sentence, and they go where they may be
 * (`usePlace.ts`).
 */
import type { ProjectRole } from '@almodeer/domain/roles';

type Listed = { id: string; name: string; myRole: ProjectRole | null };

/** The project that stood open, in which organisation, and the person's role on it. */
export interface Place {
  org: string;
  project: { id: string; name: string; role: ProjectRole | null } | null;
}

export const placeOf = (org: string, project: Listed | null): Place => ({ org, project: project && { id: project.id, name: project.name, role: project.myRole } });

export type Moved = { kind: 'gone'; id: string; name: string } | { kind: 'role'; id: string; name: string; role: ProjectRole | null };

/** What became of it by the list as it is now, or null where nothing did. */
export function movedFrom(was: Place | null, org: string, projects: readonly Listed[]): Moved | null {
  if (!was?.project || was.org !== org) return null;
  const { id, name, role } = was.project;
  const now = projects.find((p) => p.id === id);
  if (!now) return { kind: 'gone', id, name };
  return now.myRole === role ? null : { kind: 'role', id, name: now.name, role: now.myRole };
}

interface Account {
  user: { id: string };
  organisations: readonly { id: string; name: string }[];
}

/** The name of the organisation that stood open and isn't theirs any more, or null. */
export function leftOrganisation(was: Account | null, now: Account, open: string | null): string | null {
  if (!was || was.user.id !== now.user.id || now.organisations.some((o) => o.id === open)) return null;
  return was.organisations.find((o) => o.id === open)?.name ?? null;
}
