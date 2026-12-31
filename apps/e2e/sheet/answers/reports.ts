/**
 * What the demo's server said of the project's reports on 10 March 2027: before any was written, with the ones that wait, and after the client's was given to its two readers.
 */
import type { AppRouterOutputs } from '@almodeer/server/router';
import captured from '../answers/reports.json';
import type { Answers } from '../served';
import { around } from './outgoing';

export type List = AppRouterOutputs['reports']['list'];
export type ListedReport = List['reports'][number];
export type Rule = List['rules'][number];
type Lists = { drafts: List; scheduled: List | null; sent: List };
export type ReportPage = AppRouterOutputs['reports']['get'];
export type Managed = Extract<ReportPage, { view: 'manager' }>;
export type Shared = Extract<ReportPage, { view: 'shared' }>;
export type Both<P> = Record<'en' | 'ar', P>;

const all = captured as unknown as {
  offer: AppRouterOutputs['reports']['offer'];
  items: AppRouterOutputs['communication']['items'];
  rules: AppRouterOutputs['reports']['rules'];
  rulesNone: AppRouterOutputs['reports']['rules'];
  lists: Record<'waiting' | 'approved' | 'sent' | 'scheduled' | 'salma' | 'omar', Lists>;
  pages: Record<'draft' | 'approved' | 'sent' | 'monthly' | 'weekly' | 'steering' | 'sponsor' | 'closure' | 'risk' | 'flagged' | 'edited' | 'hana', Both<Managed>> & Record<'salma' | 'omar', Both<Shared>>;
  live: Both<AppRouterOutputs['reports']['live']>;
  open: AppRouterOutputs['liveLink']['open'];
  links: Record<'none' | 'live', AppRouterOutputs['reportDelivery']['links']>;
  send: AppRouterOutputs['reportDelivery']['sendOptions'];
  export: AppRouterOutputs['reportDelivery']['exportOptions'];
  questions: AppRouterOutputs['matters']['questions'];
};
export const { lists, pages, live, open, links, rules, rulesNone, questions } = all;

/** A report of a list, whose first page is drawn beside it, holds what the one captured of its kind does. */
const CAPTURED: Record<ListedReport['kind'], Both<Managed>> = { client_progress: pages.sent, monthly: pages.monthly, weekly_status: pages.weekly, steering_pack: pages.steering, sponsor_summary: pages.sponsor, milestone_closure: pages.closure };
const firstPage = ({ id, locale }: { id: string; locale: 'en' | 'ar' }) => ({ ...CAPTURED[lists.waiting.drafts.reports.find((r) => r.id === id)?.kind ?? 'client_progress'][locale], id });

export const project: Answers = {
  ...around,
  'reports.get': firstPage,
  'reports.reach': { offered: true, manages: true },
  'reports.offer': all.offer,
  'communication.items': all.items,
  'matters.questions': questions,
  'customReports.saved': { canManage: true, deputy: true, reports: [] },
  /** Nothing has changed since it was approved. */
  'reports.since': null,
  'reportDelivery.sendOptions': all.send,
  'reportDelivery.exportOptions': all.export,
  'reportDelivery.links': links.none,
};
/** A second client on the project. */
export const CLIENTS = [...all.offer.parties, { id: 'p2', name: 'Wahat Hospital' }].sort((a, b) => a.name.localeCompare(b.name));
export const twoClients: Answers = { 'reports.offer': { ...all.offer, parties: CLIENTS } };
/** Someone else on the project. */
export const as = (over: Partial<AppRouterOutputs['projects']['list'][number]>): Answers => ({ 'projects.list': (around['projects.list'] as AppRouterOutputs['projects']['list']).map((p) => ({ ...p, ...over })) });
/** The lists of the page, as each view asks them. */
export const listed = (of: Lists, over: { waiting?: readonly ListedReport[]; sent?: readonly ListedReport[]; rules?: readonly Rule[]; others?: List['others'] } = {}): Answers => ({
  'reports.list': ({ view }: { view: 'drafts' | 'sent' }) => {
    const answer = of[view];
    return view === 'drafts' ? { ...answer, reports: over.waiting ?? answer.reports, rules: over.rules ?? answer.rules } : { ...answer, reports: over.sent ?? answer.reports, others: over.others ?? answer.others };
  },
});
