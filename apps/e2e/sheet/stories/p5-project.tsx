import type { AppRouterOutputs } from '@almodeer/server/router';
import ProjectRoute from '../../../app/app/(app)/organisation/projects/[id]';
import recorded from '../answers/p5-portfolio.json';
import { Refused, served, type Answers } from '../served';
import type { Stories } from '../story';

/** One project of the portfolio, as the demo organisation's owner reads it on 10 March 2027, and in the states it can be in. */

type Project = AppRouterOutputs['portfolio']['project'];

/** A sum is kept as its digits, since JSON has no whole number that large. */
const revived = (value: unknown): unknown =>
  Array.isArray(value) ? value.map(revived) : value && typeof value === 'object' ? ('bigint' in value ? BigInt(value.bigint as string) : Object.fromEntries(Object.entries(value).map(([key, one]) => [key, revived(one)]))) : value;
const { faris, projects } = recorded as unknown as { faris: Answers; projects: Record<'qpp' | 'wgr' | 'qlr', unknown> };
const [qamar, wadi, lab] = [projects.qpp, projects.wgr, projects.qlr].map((one) => revived(one) as Project) as [Project, Project, Project];

const page = (project: Project | Refused | undefined) => served({ at: `/organisation/projects/${qamar.row.id}`, params: { id: qamar.row.id }, answers: { ...faris, 'portfolio.project': project } }, ProjectRoute);
const over = (from: Project, row: Partial<Project['row']>, more: Partial<Project> = {}): Project => ({ ...from, ...more, row: { ...from.row, ...row } });

const stories: Stories = {
  risk: page(qamar),
  track: page(wadi),
  live: page(lab),
  unmanaged: page(over(wadi, { needsManager: true, status: null, since: null, counts: null, likely: null, workedOut: null, updated: null }, { manager: null, budget: null })),
  unplanned: page(over(wadi, { status: null, since: null, planned: false, contract: '2026-12-16', likely: null, updated: null, counts: { ...wadi.row.counts!, commitmentsOpen: 0, commitmentsDone: 0 } }, { budget: null })),
  failed: page(over(wadi, { figuresFailed: true, counts: null, likely: null, workedOut: null })),
  registers: page(
    over(qamar, {
      status: 'off_track',
      counts: { ...qamar.row.counts!, entriesConfirmed: 14, risksOpen: 5, risksNeedAttention: 2, risksPastReview: 1, issuesOpen: 3, issuesPastReview: 1, assumptionsOpen: 4, assumptionsPastVerify: 2, dependenciesOpen: 2, dependenciesPastNeeded: 0, lessonsConfirmed: 0, decisionsPastDecideBy: 1, packsSent: 2, packsAnswered: 1, packsAccepted: 1 },
    }),
  ),
  missing: page(new Refused('NOT_FOUND', 404)),
  loading: page(undefined),
};
export default stories;
