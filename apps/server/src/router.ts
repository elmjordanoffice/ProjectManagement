import type { inferRouterInputs, inferRouterOutputs } from '@trpc/server';
import { router } from './trpc';
import { meRouter } from './routers/me';
import { projectsRouter } from './routers/projects';
import { invitationsRouter } from './routers/invitations';
import { teamRouter } from './routers/team';
import { readingRouter } from './routers/reading';
import { planRouter } from './routers/plan';
import { tasksRouter } from './routers/tasks';
import { plansRouter } from './routers/plans';
import { kickoffRouter } from './routers/kickoff';
import { readinessRouter } from './routers/readiness';
import { commitmentsRouter } from './routers/commitments';
import { briefsRouter } from './routers/briefs';
import { peopleRouter } from './routers/people';
import { contractRouter } from './routers/contract';
import { contractPageRouter } from './routers/contractPage';
import { shelfRouter } from './routers/shelf';
import { datesRouter } from './routers/dates';
import { acceptanceRouter } from './routers/acceptance';
import { outgoingRouter, paymentsRouter } from './routers/outgoing';
import { deputyRouter } from './routers/deputy';
import { transferRouter } from './routers/transfer';
import { searchRouter } from './routers/search';
import { registersRouter } from './routers/registers';
import { stakeholdersRouter } from './routers/stakeholders';
import { matrixRouter } from './routers/matrix';
import { mattersRouter } from './routers/matters';
import { communicationRouter } from './routers/communication';
import { qualityRouter } from './routers/quality';
import { budgetRouter } from './routers/budget';
import { registerPagesRouter } from './routers/registerPages';
import { gapsRouter } from './routers/gaps';
import { draftingRouter } from './routers/drafting';
import { decisionsRouter } from './routers/decisions';
import { changesRouter } from './routers/changes';
import { customReportsRouter } from './routers/customReports';
import { sinceRouter } from './routers/since';
import { reportDeliveryRouter } from './routers/reportDelivery';
import { organisationRouter } from './routers/organisation';
import { liveLinkRouter } from './routers/liveLink';
import { statusRouter } from './routers/status';
import { forecastRouter } from './routers/forecast';
import { sponsorRouter } from './routers/sponsor';
import { commentsRouter } from './routers/comments';
import { reportsRouter } from './routers/reports';
import { newProjectRouter } from './routers/newProject';
import { approachRouter } from './routers/approach';
import { backlogRouter } from './routers/backlog';
import { sprintsRouter } from './routers/sprints';
import { releasesRouter } from './routers/releases';
import { standupRouter } from './routers/standup';
import { flowRouter } from './routers/flow';
import { sprintReviewRouter } from './routers/sprintReview';
import { retrospectiveRouter } from './routers/retrospective';
import { agileChartsRouter } from './routers/agileCharts';
import { sprintMomentsRouter } from './routers/sprintMoments';
import { backlogExportRouter } from './agile/backlogExport';
import { jiraRouter } from './routers/jira';
import { lessonsRouter } from './routers/lessons';
import { knowledgeRouter } from './routers/knowledge';
import { askRouter } from './routers/ask';
import { archiveRouter } from './routers/archive';
import { retentionRouter } from './routers/retention';
import { whatIfRouter } from './routers/whatIf';
import { rehearsalRouter } from './routers/rehearsal';
import { notHeardRouter } from './routers/notHeard';
import { privateReviewRouter } from './routers/privateReview';
import { portfolioRouter } from './routers/portfolio';
import { benefitsRouter } from './routers/benefits';
import { closurePackRouter } from './routers/closurePack';
import { todayRouter } from './routers/today';
import { conversationRouter } from './routers/conversation';
import { conversationRecordsRouter } from './routers/conversationRecords';

export const appRouter = router({
  me: meRouter,
  projects: projectsRouter,
  invitations: invitationsRouter,
  team: teamRouter,
  reading: readingRouter,
  plan: planRouter,
  tasks: tasksRouter,
  plans: plansRouter,
  kickoff: kickoffRouter,
  readiness: readinessRouter,
  commitments: commitmentsRouter,
  briefs: briefsRouter,
  people: peopleRouter,
  contract: contractRouter,
  contractPage: contractPageRouter,
  shelf: shelfRouter,
  dates: datesRouter,
  acceptance: acceptanceRouter,
  outgoing: outgoingRouter,
  payments: paymentsRouter,
  deputy: deputyRouter,
  transfer: transferRouter,
  search: searchRouter,
  ask: askRouter,
  registers: registersRouter,
  stakeholders: stakeholdersRouter,
  matrix: matrixRouter,
  matters: mattersRouter,
  communication: communicationRouter,
  quality: qualityRouter,
  budget: budgetRouter,
  registerPages: registerPagesRouter,
  gaps: gapsRouter,
  drafting: draftingRouter,
  decisions: decisionsRouter,
  changes: changesRouter,
  customReports: customReportsRouter,
  since: sinceRouter,
  reportDelivery: reportDeliveryRouter,
  organisation: organisationRouter,
  liveLink: liveLinkRouter,
  status: statusRouter,
  forecast: forecastRouter,
  sponsor: sponsorRouter,
  comments: commentsRouter,
  reports: reportsRouter,
  newProject: newProjectRouter,
  approach: approachRouter,
  backlog: backlogRouter,
  sprints: sprintsRouter,
  releases: releasesRouter,
  standup: standupRouter,
  flow: flowRouter,
  sprintReview: sprintReviewRouter,
  retrospective: retrospectiveRouter,
  agileCharts: agileChartsRouter,
  sprintMoments: sprintMomentsRouter,
  backlogExport: backlogExportRouter,
  jira: jiraRouter,
  lessons: lessonsRouter,
  knowledge: knowledgeRouter,
  archive: archiveRouter,
  retention: retentionRouter,
  whatIf: whatIfRouter,
  rehearsal: rehearsalRouter,
  notHeard: notHeardRouter,
  privateReview: privateReviewRouter,
  portfolio: portfolioRouter,
  benefits: benefitsRouter,
  closurePack: closurePackRouter,
  today: todayRouter,
  conversation: conversationRouter,
  conversationRecords: conversationRecordsRouter,
});

export type AppRouter = typeof appRouter;

/** What each procedure returns, for the app's types. */
export type AppRouterOutputs = inferRouterOutputs<AppRouter>;

/** What each procedure takes, for the app's types. */
export type AppRouterInputs = inferRouterInputs<AppRouter>;
