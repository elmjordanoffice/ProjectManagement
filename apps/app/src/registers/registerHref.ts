/**
 * Where each register lives (docs/spaces-and-registers.md section 3.3): its sub-page of Plan or, for the
 * lessons, of Run, its view and filter, and an entry opened as a sheet with `entry=`. Every link to a register is built here, so
 * a gap check's fix, a draft count and a search result open the same place.
 */
import type { GapRegister, RegisterKind } from '@almodeer/domain';

export type RegisterPlace = GapRegister | 'raid' | 'lessons';

const PLACES: Record<RegisterPlace, { path: string; query: Record<string, string> }> = {
  risks: { path: '/plan/risks', query: {} },
  raid: { path: '/plan/risks', query: { view: 'raid' } },
  assumptions: { path: '/plan/risks', query: { view: 'raid', filter: 'assumptions' } },
  issues: { path: '/plan/risks', query: { view: 'raid', filter: 'issues' } },
  dependencies: { path: '/plan/risks', query: { view: 'raid', filter: 'dependencies' } },
  lessons: { path: '/run/lessons', query: {} },
  benefits: { path: '/plan/scope', query: { view: 'benefits' } },
  deliverables: { path: '/plan/scope', query: {} },
  responsibilities: { path: '/plan/team', query: { view: 'responsibilities' } },
  communication: { path: '/plan/stakeholders', query: { view: 'communication' } },
  budget: { path: '/plan/budget', query: {} },
};

/** The register an entry of a kind is listed in. */
export const ENTRY_PLACE: Record<RegisterKind, RegisterPlace> = {
  risk: 'risks',
  assumption: 'assumptions',
  issue: 'issues',
  dependency: 'dependencies',
  lesson: 'lessons',
  benefit: 'benefits',
};

/** The address of a register, and of one of its entries when given. */
export function registerHref(place: RegisterPlace | 'stakeholders', entry?: string): string {
  const { path, query } = place === 'stakeholders' ? { path: '/plan/stakeholders', query: {} } : PLACES[place];
  const params = new URLSearchParams({ ...query, ...(entry ? { entry } : {}) }).toString();
  return params ? `${path}?${params}` : path;
}

/** What drafts are counted by, as the drafting state names them: an entry's kind, or the register they wait in. */
export type DraftPlace = 'risk' | 'assumption' | 'issue' | 'dependency' | 'lesson' | 'benefit' | 'stakeholder' | 'letter' | 'message' | 'check';

/** Where each kind of draft is confirmed: Plan's home, Today's row and the register pages open the same place. */
export const DRAFT_HREF: Record<DraftPlace, string> = {
  risk: registerHref(ENTRY_PLACE.risk),
  assumption: registerHref(ENTRY_PLACE.assumption),
  issue: registerHref(ENTRY_PLACE.issue),
  dependency: registerHref(ENTRY_PLACE.dependency),
  lesson: registerHref(ENTRY_PLACE.lesson),
  benefit: registerHref(ENTRY_PLACE.benefit),
  stakeholder: registerHref('stakeholders'),
  letter: registerHref('responsibilities'),
  message: registerHref('communication'),
  check: registerHref('deliverables'),
};

/** The kinds of draft in the order Plan's home and the Deputy panel list them. */
export const DRAFT_PLACES = Object.keys(DRAFT_HREF) as DraftPlace[];

/** The part of Plan's home that lists every register's drafts and every proposed change, and the address that opens it there. */
export const DRAFTS_PART = 'drafts-to-confirm';
export const ALL_DRAFTS_HREF = `/plan?focus=${DRAFTS_PART}`;
