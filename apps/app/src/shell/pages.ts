/**
 * What each page needs before it can be drawn: its code, which a browser fetches page by page, and the answers it asks for
 * first. `shell/ahead.ts` fetches both as a press on a link comes near. An address that only leads on to another isn't here.
 */
import type { QueryKey } from '@tanstack/react-query';
import type { OrgRole, ProjectRole } from '@almodeer/domain';
import type { Shape } from '../kit';
import { EVERY_LESSON } from '../knowledge/place';
import type { useTRPC } from '../lib/trpc';
import { organisationPages } from '../organisation/pages';
import { managesRegisters } from '../registers/views';
import { readsStatus } from '../status/reads';
import { PLAN_ROLES } from './navOrder';

type Trpc = ReturnType<typeof useTRPC>;

/** The project that is open, and who reads it. */
export interface Reader {
  projectId: string;
  role: ProjectRole | null;
  /** What they are in the organisation. */
  orgRole: OrgRole;
  /** It is archived: nothing in it is waited for any more. */
  archived: boolean;
  /** The projects that count towards All my projects. */
  held: readonly string[];
}

export interface PageNeeds {
  code: () => Promise<unknown>;
  /** The questions the page asks as it opens, each as the page itself asks it. A press waits a moment for their answers, so they are what the page isn't drawn without. */
  asks?: (t: Trpc, reader: Reader) => { queryKey: QueryKey }[];
  /** How it begins, where that isn't with one quiet tile (`PageShape`). */
  shape?: Shape;
}

const manages = ({ role }: Reader) => managesRegisters(role);
/** The plan is read by whoever is in the project's work. */
const plan = (t: Trpc, { projectId, role }: Reader) => (role && PLAN_ROLES.includes(role) ? [t.plan.get.queryOptions({ projectId })] : []);
/** Which late work was asked about already. */
const asked = (t: Trpc, reader: Reader) => (manages(reader) ? [t.notHeard.askedForDate.queryOptions({ projectId: reader.projectId })] : []);
/** The team's commitments, or the two sides' for a client's or a vendor's representative. */
const commitments = (t: Trpc, { projectId, role }: Reader) => {
  if (role && PLAN_ROLES.includes(role)) return [t.commitments.list.queryOptions({ projectId })];
  return role === 'client_rep' || role === 'vendor_rep' ? [t.commitments.party.queryOptions({ projectId })] : [];
};
const conversation = (t: Trpc, { projectId, role }: Reader) => (role === 'manager' || role === 'co_manager' || role === 'team' ? [t.conversation.page.queryOptions({ projectId })] : []);
const log = (t: Trpc, reader: Reader) => (manages(reader) ? [t.registers.entries.queryOptions({ projectId: reader.projectId, view: 'raid' }), t.registerPages.links.queryOptions({ projectId: reader.projectId })] : []);
const room = (t: Trpc, reader: Reader) => (manages(reader) ? [t.rehearsal.get.queryOptions({ projectId: reader.projectId, rehearsalId: null })] : []);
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
/** Plan's home says one thing of each page under it, so it asks what they open with, and waits for all of it. */
const planHome = (t: Trpc, reader: Reader) => {
  const of = { projectId: reader.projectId };
  if (reader.role === 'client_rep' || reader.role === 'vendor_rep') return [t.commitments.party.queryOptions(of)];
  if (!plan(t, reader).length) return [t.projects.people.queryOptions(of), t.projects.get.queryOptions(of)];
  return [
    t.plan.get.queryOptions(of),
    t.status.read.queryOptions(of),
    t.projects.people.queryOptions(of),
    t.projects.documents.queryOptions(of),
    t.plans.list.queryOptions(of),
    t.since.list.queryOptions({ ...of, space: 'plan' }),
    ...log(t, reader),
    ...room(t, reader),
    ...(manages(reader)
      ? [
          t.whatIf.dates.queryOptions(of),
          t.dates.view.queryOptions(of),
          ...read(t, reader.projectId),
          t.contractPage.missing.queryOptions(of),
          t.changes.list.queryOptions(of),
          t.budget.forecast.queryOptions(of),
          t.drafting.state.queryOptions(of),
          t.gaps.list.queryOptions(of),
          t.registers.proposals.queryOptions(of),
        ]
      : []),
  ];
};
/** Everything the managers' Stakeholders waits for before it is drawn. */
const stakes = (t: Trpc, reader: Reader) => {
  const of = { projectId: reader.projectId };
  if (!manages(reader)) return [];
  return [
    t.stakeholders.list.queryOptions(of),
    t.communication.items.queryOptions(of),
    t.projects.people.queryOptions(of),
    t.registerPages.messageDates.queryOptions(of),
    t.gaps.list.queryOptions(of),
    t.reports.rules.queryOptions(of),
    t.notHeard.lastWords.queryOptions(of),
    t.matters.questions.queryOptions(of),
  ];
};
/** Who is on the project, and for whoever runs it the open invitations and the plan that everybody's weeks are read against. */
const team = (t: Trpc, reader: Reader) => {
  const of = { projectId: reader.projectId };
  return [t.projects.people.queryOptions(of), t.projects.get.queryOptions(of), ...(manages(reader) ? [t.invitations.list.queryOptions(of), t.plan.get.queryOptions(of)] : [])];
};
const duties = (t: Trpc, reader: Reader) => {
  const of = { projectId: reader.projectId };
  return [...team(t, reader), ...(manages(reader) ? [t.matrix.letters.queryOptions(of), t.registerPages.deliverables.queryOptions(of), t.gaps.list.queryOptions(of), t.commitments.list.queryOptions(of)] : [])];
};
/** A party's page: its people and what is owed both ways, and for the managers what was last heard from it. */
const party = (t: Trpc, reader: Reader) => {
  if (!reader.role || !PLAN_ROLES.includes(reader.role)) return [];
  const of = { projectId: reader.projectId };
  return [
    t.projects.people.queryOptions(of),
    t.projects.get.queryOptions(of),
    t.plan.get.queryOptions(of),
    t.commitments.list.queryOptions(of),
    ...(manages(reader) ? [t.invitations.list.queryOptions(of), t.notHeard.lastWords.queryOptions(of), t.briefs.forCall.queryOptions(of), t.projects.documents.queryOptions(of)] : []),
  ];
};
/** Run's home says what waits for the reader before all else: the work, what is to be decided, and whoever nothing was heard from. */
const runHome = (t: Trpc, reader: Reader) => {
  if (!plan(t, reader).length) return [];
  return [...commitments(t, reader), ...plan(t, reader), ...decisions(t, reader), ...(manages(reader) && !reader.archived ? [t.notHeard.list.queryOptions({ projectId: reader.projectId })] : [])];
};
/** Report's home: what the managers owe and what its sponsor sees, how the project stands for whoever may read that, or only what was sent. */
const reportHome = (t: Trpc, reader: Reader) => {
  const of = { projectId: reader.projectId };
  const sent = [t.projects.get.queryOptions(of), t.reports.list.queryOptions({ ...of, view: 'sent' })];
  if (!readsStatus(reader.role, reader.orgRole)) return [...sent, t.status.reportHome.queryOptions(of)];
  return [
    ...sent,
    t.status.read.queryOptions(of),
    t.readiness.get.queryOptions(of),
    ...(manages(reader) || reader.role === 'sponsor' ? [t.sponsor.home.queryOptions(of)] : []),
    ...(manages(reader)
      ? [t.status.warning.queryOptions(of), t.status.health.queryOptions(of), t.reports.list.queryOptions({ ...of, view: 'drafts' }), t.communication.items.queryOptions(of), t.matters.questions.queryOptions(of)]
      : []),
  ];
};
/** Today: what needs the reader and, for whoever isn't a manager, what it is read beside. */
const today = (t: Trpc, reader: Reader) => {
  const of = { projectId: reader.projectId };
  const matters = t.matters.list.queryOptions(of);
  if (reader.role === 'sponsor') return [matters, t.sponsor.home.queryOptions(of)];
  return manages(reader) ? [matters] : [matters, ...commitments(t, reader)];
};
/** The project's lessons, and the decisions that say whether they have a page beside them. */
const lessons = (t: Trpc, reader: Reader) => [...decisions(t, reader), ...log(t, reader)];
const decisions = (t: Trpc, { projectId, role }: Reader) => (role && PLAN_ROLES.includes(role) ? [t.decisions.list.queryOptions({ projectId })] : []);

export const PAGES: Readonly<Record<string, PageNeeds>> = {
  '/today': { code: () => import('../../app/(app)/today/index'), asks: today, shape: 'lead' },
  '/today/all': { code: () => import('../../app/(app)/today/all'), asks: (t, { held }) => held.map((projectId) => t.matters.list.queryOptions({ projectId })), shape: 'lead' },
  '/today/brief/[id]': { code: () => import('../../app/(app)/today/brief/[id]') },
  '/today/review': { code: () => import('../../app/(app)/today/review/index') },
  '/today/review/[id]': { code: () => import('../../app/(app)/today/review/[id]') },
  '/sponsor': { code: () => import('../../app/(app)/sponsor'), asks: (t, { projectId }) => [t.sponsor.home.queryOptions({ projectId })], shape: 'lead' },

  '/plan': { code: () => import('../../app/(app)/plan/index'), asks: planHome, shape: 'home' },
  '/plan/contract': { code: () => import('../../app/(app)/plan/contract'), asks: contract },
  '/plan/scope': { code: () => import('../../app/(app)/plan/scope'), asks: (t, reader) => (manages(reader) ? [t.registerPages.deliverables.queryOptions({ projectId: reader.projectId }), t.quality.checks.queryOptions({ projectId: reader.projectId })] : []), shape: 'lead' },
  '/plan/scope/benefits/[id]': { code: () => import('../../app/(app)/plan/scope/benefits/[id]'), shape: 'lead' },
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
  '/plan/budget': { code: () => import('../../app/(app)/plan/budget'), asks: (t, reader) => (manages(reader) ? [t.budget.page.queryOptions({ projectId: reader.projectId })] : []), shape: 'lead' },
  '/plan/stakeholders': { code: () => import('../../app/(app)/plan/stakeholders'), asks: stakes },
  '/plan/stakeholders/table': { code: () => import('../../app/(app)/plan/stakeholders/table'), asks: stakes },
  '/plan/team': { code: () => import('../../app/(app)/plan/team'), asks: team },
  '/plan/team/table': { code: () => import('../../app/(app)/plan/team/table'), asks: duties },
  '/plan/team/[partyId]': { code: () => import('../../app/(app)/plan/team/[partyId]'), asks: party },
  '/plan/risks': { code: () => import('../../app/(app)/plan/risks'), asks: log },
  '/plan/risks/table': { code: () => import('../../app/(app)/plan/risks/table'), asks: log },
  '/plan/rehearsal': { code: () => import('../../app/(app)/plan/rehearsal/index'), asks: room },
  '/plan/rehearsal/[id]': { code: () => import('../../app/(app)/plan/rehearsal/[id]') },
  '/plan/what-if': { code: () => import('../../app/(app)/plan/what-if/index'), asks: (t, reader) => (manages(reader) ? [t.whatIf.dates.queryOptions({ projectId: reader.projectId }), t.whatIf.get.queryOptions({ projectId: reader.projectId, id: null })] : []) },
  '/plan/what-if/compare': { code: () => import('../../app/(app)/plan/what-if/compare') },
  '/plan/what-if/[scenario]': { code: () => import('../../app/(app)/plan/what-if/[scenario]') },

  '/run': { code: () => import('../../app/(app)/run/index'), asks: runHome, shape: 'home' },
  '/run/tasks': { code: () => import('../../app/(app)/run/tasks'), asks: plan },
  '/run/commitments': { code: () => import('../../app/(app)/run/commitments'), asks: (t, reader) => [...commitments(t, reader), ...plan(t, reader), ...asked(t, reader)] },
  '/run/conversation': { code: () => import('../../app/(app)/run/conversation'), asks: conversation },
  '/run/decisions': { code: () => import('../../app/(app)/run/decisions/index'), asks: decisions },
  '/run/decisions/table': { code: () => import('../../app/(app)/run/decisions/table'), asks: decisions },
  '/run/decisions/[id]': { code: () => import('../../app/(app)/run/decisions/[id]') },
  '/run/lessons': { code: () => import('../../app/(app)/run/lessons/index'), asks: lessons },
  '/run/lessons/table': { code: () => import('../../app/(app)/run/lessons/table'), asks: lessons },
  '/run/not-heard': { code: () => import('../../app/(app)/run/not-heard') },
  '/run/flow': { code: () => import('../../app/(app)/run/flow/index') },
  '/run/flow/retrospective/[number]': { code: () => import('../../app/(app)/run/flow/retrospective/[number]') },
  '/run/sprint': { code: () => import('../../app/(app)/run/sprint/index') },
  '/run/sprint/next': { code: () => import('../../app/(app)/run/sprint/next') },
  '/run/sprint/[number]': { code: () => import('../../app/(app)/run/sprint/[number]/index') },
  '/run/sprint/[number]/review': { code: () => import('../../app/(app)/run/sprint/[number]/review') },
  '/run/sprint/[number]/retrospective': { code: () => import('../../app/(app)/run/sprint/[number]/retrospective') },

  '/report': { code: () => import('../../app/(app)/report/index'), asks: reportHome, shape: 'home' },
  '/report/stages': { code: () => import('../../app/(app)/report/stages'), asks: (t, { projectId }) => [t.projects.get.queryOptions({ projectId }), t.readiness.get.queryOptions({ projectId })], shape: 'lead' },
  '/report/stages/archive': { code: () => import('../../app/(app)/report/stages/archive'), asks: (t, reader) => (manages(reader) ? [t.archive.check.queryOptions({ projectId: reader.projectId })] : []) },
  '/report/stages/closure': { code: () => import('../../app/(app)/report/stages/closure/index'), asks: (t, { projectId }) => [t.closurePack.list.queryOptions({ projectId })] },
  '/report/stages/closure/[id]': { code: () => import('../../app/(app)/report/stages/closure/[id]') },
  '/report/reports': { code: () => import('../../app/(app)/report/reports/index'), asks: (t, reader) => [...(manages(reader) ? [t.reports.list.queryOptions({ projectId: reader.projectId, view: 'drafts' })] : []), t.reports.list.queryOptions({ projectId: reader.projectId, view: 'sent' })], shape: 'lead' },
  '/report/reports/custom': { code: () => import('../../app/(app)/report/reports/custom/index') },
  '/report/reports/custom/[id]': { code: () => import('../../app/(app)/report/reports/custom/[id]') },
  '/report/reports/[id]': { code: () => import('../../app/(app)/report/reports/[id]') },
  '/report/health': { code: () => import('../../app/(app)/report/health'), asks: (t, reader) => (manages(reader) ? [t.status.health.queryOptions({ projectId: reader.projectId })] : []), shape: 'lead' },
  '/report/sponsor': { code: () => import('../../app/(app)/report/sponsor'), shape: 'lead' },

  '/knowledge': { code: () => import('../../app/(app)/knowledge/index'), asks: (t, reader) => (manages(reader) ? [t.lessons.organisation.queryOptions(EVERY_LESSON), t.knowledge.library.queryOptions(), t.lessons.offers.queryOptions({ projectId: reader.projectId })] : []) },
  '/knowledge/lessons/[id]': { code: () => import('../../app/(app)/knowledge/lessons/[id]') },
  '/knowledge/library/new': { code: () => import('../../app/(app)/knowledge/library/new') },
  '/knowledge/library/[id]': { code: () => import('../../app/(app)/knowledge/library/[id]') },
  '/organisation': { code: () => import('../../app/(app)/organisation/index') },
  '/organisation/members': { code: () => import('../../app/(app)/organisation/members'), asks: (t, { orgRole }) => (organisationPages(orgRole).includes('members') ? [t.organisation.members.queryOptions()] : []) },
  '/organisation/projects': { code: () => import('../../app/(app)/organisation/projects'), asks: (t, { orgRole }) => (organisationPages(orgRole).includes('projects') ? [t.portfolio.list.queryOptions(undefined)] : []) },
  '/organisation/projects/[id]': { code: () => import('../../app/(app)/organisation/projects/[id]'), shape: 'lead' },
  '/organisation/settings': { code: () => import('../../app/(app)/organisation/settings'), asks: (t, { orgRole }) => (organisationPages(orgRole).includes('settings') ? [t.organisation.general.queryOptions(), t.organisation.settings.queryOptions(), t.retention.settings.queryOptions()] : []) },
  '/organisation/templates': { code: () => import('../../app/(app)/organisation/templates'), asks: (t, { orgRole }) => (organisationPages(orgRole).includes('templates') ? [t.organisation.projectTemplates.queryOptions()] : []) },
  '/projects/new': { code: () => import('../../app/(app)/projects/new'), asks: (t) => [t.newProject.setup.queryOptions()] },
  '/settings': { code: () => import('../../app/(app)/settings/index') },
  '/settings/project': { code: () => import('../../app/(app)/settings/project'), asks: (t, reader) => [...plan(t, reader), ...(plan(t, reader).length ? [t.projects.get.queryOptions({ projectId: reader.projectId }), t.approach.get.queryOptions({ projectId: reader.projectId })] : [])] },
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

/** How the page at an address begins. */
export function shapeAt(href: string): Shape {
  const page = pageAt(href);
  return (page !== null && PAGES[page]!.shape) || 'plain';
}
