/**
 * What each page needs before it can be drawn: its code, which a browser fetches page by page, and the answers it asks for
 * first. `shell/ahead.ts` fetches both as a press on a link comes near. An address that only leads on to another isn't here.
 */
import type { QueryKey } from '@tanstack/react-query';
import type { ProjectRole } from '@almodeer/domain';
import { EVERY_LESSON } from '../knowledge/place';
import type { useTRPC } from '../lib/trpc';
import { managesRegisters } from '../registers/views';
import { PLAN_ROLES } from './navOrder';

type Trpc = ReturnType<typeof useTRPC>;

/** The project that is open, and who reads it. */
export interface Reader {
  projectId: string;
  role: ProjectRole | null;
}

export interface PageNeeds {
  code: () => Promise<unknown>;
  /** The questions the page asks as it opens, each as the page itself asks it. */
  asks?: (t: Trpc, reader: Reader) => { queryKey: QueryKey }[];
}

const manages = ({ role }: Reader) => managesRegisters(role);
/** The plan is read by whoever is in the project's work. */
const plan = (t: Trpc, { projectId, role }: Reader) => (role && PLAN_ROLES.includes(role) ? [t.plan.get.queryOptions({ projectId })] : []);
const commitments = (t: Trpc, { projectId, role }: Reader) => (role && PLAN_ROLES.includes(role) ? [t.commitments.list.queryOptions({ projectId })] : []);
/** What the project's papers were read for: how far the reading is, and what is still open in it. */
const read = (t: Trpc, projectId: string) => [t.reading.state.queryOptions({ projectId }), t.matters.questions.queryOptions({ projectId })];
/** The contract speaks with its own dates and with the facts that were checked. */
const contract = (t: Trpc, reader: Reader) => {
  if (!manages(reader)) return [];
  const { projectId } = reader;
  return [t.projects.documents.queryOptions({ projectId }), ...read(t, projectId), t.dates.view.queryOptions({ projectId }), t.contractPage.view.queryOptions({ projectId }), t.contract.setup.queryOptions({ projectId }), t.reading.written.queryOptions({ projectId })];
};
/** Each file as its own first page; and for those who add files, what the contract names that isn't here. */
const documents = (t: Trpc, reader: Reader) => {
  const { projectId } = reader;
  return [t.projects.documents.queryOptions({ projectId }), t.archive.items.queryOptions({ projectId }), t.shelf.covers.queryOptions({ projectId }), ...(manages(reader) ? [...read(t, projectId), t.contractPage.missing.queryOptions({ projectId })] : [])];
};
const decisions = (t: Trpc, { projectId, role }: Reader) => (role && PLAN_ROLES.includes(role) ? [t.decisions.list.queryOptions({ projectId })] : []);

export const PAGES: Readonly<Record<string, PageNeeds>> = {
  '/today': { code: () => import('../../app/(app)/today/index'), asks: (t, { projectId }) => [t.matters.list.queryOptions({ projectId })] },
  '/today/all': { code: () => import('../../app/(app)/today/all') },
  '/today/brief/[id]': { code: () => import('../../app/(app)/today/brief/[id]') },
  '/today/review': { code: () => import('../../app/(app)/today/review/index') },
  '/today/review/[id]': { code: () => import('../../app/(app)/today/review/[id]') },
  '/sponsor': { code: () => import('../../app/(app)/sponsor'), asks: (t, { projectId }) => [t.sponsor.home.queryOptions({ projectId })] },

  '/plan': { code: () => import('../../app/(app)/plan/index') },
  '/plan/contract': { code: () => import('../../app/(app)/plan/contract'), asks: contract },
  '/plan/scope': { code: () => import('../../app/(app)/plan/scope') },
  '/plan/scope/benefits/[id]': { code: () => import('../../app/(app)/plan/scope/benefits/[id]') },
  '/plan/scope/benefits/import': { code: () => import('../../app/(app)/plan/scope/benefits/import') },
  '/plan/scope/changes/[id]': { code: () => import('../../app/(app)/plan/scope/changes/[id]') },
  '/plan/plans': { code: () => import('../../app/(app)/plan/plans/index'), asks: (t, { projectId }) => [t.plans.list.queryOptions({ projectId })] },
  '/plan/plans/[kind]': { code: () => import('../../app/(app)/plan/plans/[kind]') },
  '/plan/plans/kickoff': { code: () => import('../../app/(app)/plan/plans/kickoff') },
  '/plan/documents': { code: () => import('../../app/(app)/plan/documents/index'), asks: documents },
  '/plan/documents/all': { code: () => import('../../app/(app)/plan/documents/all'), asks: documents },
  '/plan/documents/review': { code: () => import('../../app/(app)/plan/documents/review') },
  '/plan/documents/[documentId]': { code: () => import('../../app/(app)/plan/documents/[documentId]') },
  '/plan/documents/outgoing/[id]': { code: () => import('../../app/(app)/plan/documents/outgoing/[id]') },
  '/plan/schedule': { code: () => import('../../app/(app)/plan/schedule'), asks: plan },
  '/plan/backlog': { code: () => import('../../app/(app)/plan/backlog') },
  '/plan/backlog/releases/[number]': { code: () => import('../../app/(app)/plan/backlog/releases/[number]') },
  '/plan/budget': { code: () => import('../../app/(app)/plan/budget'), asks: (t, reader) => (manages(reader) ? [t.budget.page.queryOptions({ projectId: reader.projectId })] : []) },
  '/plan/stakeholders': { code: () => import('../../app/(app)/plan/stakeholders'), asks: (t, reader) => (manages(reader) ? [t.stakeholders.list.queryOptions({ projectId: reader.projectId })] : []) },
  '/plan/team': { code: () => import('../../app/(app)/plan/team'), asks: (t, { projectId }) => [t.projects.people.queryOptions({ projectId })] },
  '/plan/team/[partyId]': { code: () => import('../../app/(app)/plan/team/[partyId]') },
  '/plan/risks': { code: () => import('../../app/(app)/plan/risks'), asks: (t, reader) => (manages(reader) ? [t.registers.entries.queryOptions({ projectId: reader.projectId, view: 'risks' })] : []) },
  '/plan/rehearsal': { code: () => import('../../app/(app)/plan/rehearsal/index') },
  '/plan/rehearsal/[id]': { code: () => import('../../app/(app)/plan/rehearsal/[id]') },
  '/plan/decisions': { code: () => import('../../app/(app)/plan/decisions'), asks: decisions },
  '/plan/decisions/[id]': { code: () => import('../../app/(app)/plan/decisions/[id]') },
  '/plan/what-if': { code: () => import('../../app/(app)/plan/what-if/index'), asks: (t, reader) => (manages(reader) ? [t.whatIf.list.queryOptions({ projectId: reader.projectId })] : []) },
  '/plan/what-if/compare': { code: () => import('../../app/(app)/plan/what-if/compare') },
  '/plan/what-if/[scenario]': { code: () => import('../../app/(app)/plan/what-if/[scenario]') },

  '/run': { code: () => import('../../app/(app)/run/index') },
  '/run/tasks': { code: () => import('../../app/(app)/run/tasks'), asks: plan },
  '/run/commitments': { code: () => import('../../app/(app)/run/commitments'), asks: commitments },
  '/run/decisions': { code: () => import('../../app/(app)/run/decisions/index'), asks: decisions },
  '/run/decisions/[id]': { code: () => import('../../app/(app)/run/decisions/[id]') },
  '/run/not-heard': { code: () => import('../../app/(app)/run/not-heard') },
  '/run/flow': { code: () => import('../../app/(app)/run/flow/index') },
  '/run/flow/retrospective/[number]': { code: () => import('../../app/(app)/run/flow/retrospective/[number]') },
  '/run/sprint': { code: () => import('../../app/(app)/run/sprint/index') },
  '/run/sprint/next': { code: () => import('../../app/(app)/run/sprint/next') },
  '/run/sprint/[number]': { code: () => import('../../app/(app)/run/sprint/[number]/index') },
  '/run/sprint/[number]/review': { code: () => import('../../app/(app)/run/sprint/[number]/review') },
  '/run/sprint/[number]/retrospective': { code: () => import('../../app/(app)/run/sprint/[number]/retrospective') },

  '/report': { code: () => import('../../app/(app)/report/index'), asks: (t, { projectId }) => [t.status.reportHome.queryOptions({ projectId })] },
  '/report/stages': { code: () => import('../../app/(app)/report/stages') },
  '/report/stages/archive': { code: () => import('../../app/(app)/report/stages/archive'), asks: (t, reader) => (manages(reader) ? [t.archive.check.queryOptions({ projectId: reader.projectId })] : []) },
  '/report/stages/closure': { code: () => import('../../app/(app)/report/stages/closure/index'), asks: (t, { projectId }) => [t.closurePack.list.queryOptions({ projectId })] },
  '/report/stages/closure/[id]': { code: () => import('../../app/(app)/report/stages/closure/[id]') },
  '/report/reports': { code: () => import('../../app/(app)/report/reports/index'), asks: (t, reader) => [...(manages(reader) ? [t.reports.list.queryOptions({ projectId: reader.projectId, view: 'drafts' })] : []), t.reports.list.queryOptions({ projectId: reader.projectId, view: 'sent' })] },
  '/report/reports/custom': { code: () => import('../../app/(app)/report/reports/custom/index') },
  '/report/reports/custom/[id]': { code: () => import('../../app/(app)/report/reports/custom/[id]') },
  '/report/reports/[id]': { code: () => import('../../app/(app)/report/reports/[id]') },
  '/report/health': { code: () => import('../../app/(app)/report/health'), asks: (t, reader) => (manages(reader) ? [t.status.health.queryOptions({ projectId: reader.projectId })] : []) },
  '/report/sponsor': { code: () => import('../../app/(app)/report/sponsor') },

  '/knowledge': { code: () => import('../../app/(app)/knowledge/index'), asks: (t, reader) => (manages(reader) ? [t.lessons.organisation.queryOptions(EVERY_LESSON), t.knowledge.library.queryOptions(), t.lessons.offers.queryOptions({ projectId: reader.projectId })] : []) },
  '/knowledge/lessons/[id]': { code: () => import('../../app/(app)/knowledge/lessons/[id]') },
  '/knowledge/library/new': { code: () => import('../../app/(app)/knowledge/library/new') },
  '/knowledge/library/[id]': { code: () => import('../../app/(app)/knowledge/library/[id]') },
  '/organisation': { code: () => import('../../app/(app)/organisation/index') },
  '/organisation/members': { code: () => import('../../app/(app)/organisation/members') },
  '/organisation/projects': { code: () => import('../../app/(app)/organisation/projects') },
  '/organisation/projects/[id]': { code: () => import('../../app/(app)/organisation/projects/[id]') },
  '/organisation/settings': { code: () => import('../../app/(app)/organisation/settings') },
  '/organisation/templates': { code: () => import('../../app/(app)/organisation/templates') },
  '/projects/new': { code: () => import('../../app/(app)/projects/new') },
  '/settings': { code: () => import('../../app/(app)/settings/index') },
  '/settings/project': { code: () => import('../../app/(app)/settings/project') },
};

/** The page at an address, with whatever is asked of it left out; none for an address of the browser's own, or one that only leads on. */
export function pageAt(href: string): string | null {
  const path = href.replace(/[?#].*$/, '');
  if (path in PAGES) return path;
  const parts = path.split('/');
  const fits = (page: string) => {
    const its = page.split('/');
    return its.length === parts.length && its.every((part, i) => part === parts[i] || (part.startsWith('[') && parts[i] !== ''));
  };
  // `/plan/what-if/compare` is found above, before the scenario that could have that name.
  return Object.keys(PAGES).find(fits) ?? null;
}
