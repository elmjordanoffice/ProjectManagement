/** The pages a new customer opens before there is much in them. */
import { useState } from 'react';
import { changeDates, workOutScenario, type WhatIfPlan } from '@almodeer/domain';
import { partsWords } from '@almodeer/i18n';
import ContractPage from '@/contract/ContractPage';
import DocumentsPage from '@/documents/DocumentsPage';
import { keepBegan } from '@/newProject/began';
import { ReportsPage } from '@/reports/page/ReportsPage';
import { RehearsalPage } from '@/rehearsal/page/RehearsalPage';
import type { StagesActs } from '@/stages/contract';
import { StagesView } from '@/stages/StagesView';
import { checksOf, seenOf, START } from '@/stages/test/portal';
import { composeScope } from '@/registers/scope/compose';
import { ScopeView } from '@/registers/scope/ScopeView';
import { deliverables, reads } from '@/registers/scope/test/qamar';
import WhatIfScreen from '@/whatIf/WhatIfScreen';
import ProjectsRoute from '../../../app/app/(app)/organisation/projects';
import Today from '../../../app/app/(app)/today/index';
import Conversation from '../../../app/app/(app)/run/conversation';
import day from '../answers/p1-today.json';
import talk from '../answers/p1-conversation.json';
import { closed, counts, noDeputy, noneRead, said, view } from '../answers/contract';
import { portal } from '../answers/documents';
import { invitationFor, personOf, reads as team } from '../answers/p3Team';
import portfolio from '../answers/p5-portfolio.json';
import project from '../answers/schedule.json';
import captured from '../answers/whatif.json';
import { base as rehearsal, nothing, room } from '../answers/p3Rehearsal';
import { listed, lists, project as reports, rulesNone } from '../answers/reports';
import { bare, Pressed } from '../pressed';
import { served, type Answers } from '../served';
import type { Stories } from '../story';
import { manager as manages, whole } from './frame';
import { ACTS } from './p5-scope';

const plan = captured as unknown as WhatIfPlan;
const unplannedPlan: WhatIfPlan = { ...plan, agile: null, schedule: { ...plan.schedule, tasks: [], links: [] } };
const asIs = workOutScenario(unplannedPlan, [], 'plan');
const answers: Answers = {
  ...(project as unknown as Answers),
  'whatIf.dates': { today: plan.today, paced: false, planAsIs: changeDates(unplannedPlan, [], asIs), kept: [], applied: [], limit: 10, finished: false },
  'whatIf.get': { plan: unplannedPlan, scenario: null, result: asIs, kept: 0, limit: 10, applied: null },
};

const AS_LIST = [bare(partsWords('en').asList), bare(partsWords('ar').asList)] as const;

const { layla, after } = talk as unknown as Record<'layla' | 'after', Answers & { 'conversation.page': object }>;
const unsaid = { deputy: false, onTop: [], messages: [], pinned: [], lastNumber: 0 };

const byHand = {
  ...portal,
  'contractPage.missing': [],
  'projects.documents': portal['projects.documents'].map((d) => ({ ...d, readOn: null, facts: d.kind === 'contract' ? { total: 1, confirmed: 1 } : { total: 0, confirmed: 0 } })),
  'reading.state': { ...noneRead, ai: noDeputy },
};

const manager = day as unknown as Answers & Record<'matters.list' | 'commitments.list' | 'plan.get', object> & { 'status.read': { forecast: object } };
const forecast = { ...manager['status.read'].forecast, case: 'no_schedule', key: null, contract: null, earliest: null, likely: null };
const unplanned: Answers = {
  ...manager,
  'matters.list': { ...manager['matters.list'], matters: [], comingUp: [], later: [] },
  'commitments.list': { ...manager['commitments.list'], commitments: [], chains: [], mine: [] },
  'plan.get': { ...manager['plan.get'], tasks: [], links: [], agile: null },
  'status.read': { ...manager['status.read'], forecast },
  'budget.forecast': { money: { currency: 'SAR', digits: 2 }, forecast: { case: 'no_lines', plannedMinor: 0n, spentMinor: 0n, atRateMinor: null } },
  'ask.offered': { offered: false },
};

/** The day a project was started: nothing is planned, nobody has chosen how the work runs, and two invitations wait to be sent. */
const people = team();
const begun: Answers = {
  ...said,
  ...unplanned,
  'projects.get': { ...(people['projects.get'] as object), approachChoice: { choice: 'step_by_step', chosen: false } },
  'projects.people': people['projects.people'],
  'invitations.list': ['Dana Yassin', 'Omar Saleh'].map((name, i) => invitationFor(personOf(name), { id: `invitation-${i}` })),
  'invitations.expired': [],
  'reading.state': { ...noneRead, ai: noDeputy },
  'dates.view': { ...said['dates.view'], toSet: 0, groups: Object.fromEntries(Object.keys(said['dates.view'].groups).map((key) => [key, []])) },
  'contractPage.view': { ...view, shares: [], undated: [] },
  ...closed,
};

/** Its dates were gone through by hand and kept, and the Schedule has none of them yet. */
const kept = (...dates: [name: string, date: string, clause: string][]): Answers => ({
  ...begun,
  'projects.get': { ...(people['projects.get'] as object), approachChoice: { choice: 'step_by_step', chosen: true } },
  'reading.state': { ...noneRead, ai: noDeputy, counts: { ...counts, proposed: 0, confirmed: dates.length, corrected: 0, rejected: 0, findingsOpen: 0, questionsOpen: 0 } },
  'reading.written': { days: [], hijri: [], open: [] },
  'reading.findings': [],
  'reading.questions': [],
  'newProject.contractMilestones': { client: { id: 'client', name: 'Qamar Health Cluster' }, offered: dates.map(([name, date, clause], i) => ({ factId: `kept${i}`, name, date, clause, added: false })), needsRule: [] },
});

const { faris } = portfolio as unknown as { faris: Answers & Record<'me.get' | 'portfolio.list', object> };
const { organisations } = faris['me.get'] as { organisations: object[] };
const alone: Answers = {
  ...faris,
  'me.get': { ...faris['me.get'], organisations: [{ ...organisations[0], name: 'Faris Nasser', kind: 'personal' }] },
  'projects.list': [],
  'newProject.access': { canCreate: true, namesManager: true, contractWaits: false, today: '2027-03-10' },
  'portfolio.list': { ...faris['portfolio.list'], rows: [], total: 0, options: { stages: [], clients: [], approaches: [], statuses: [] } },
};

/** Today on the visit that starts a project, which says once how long it runs. */
const Began = ({ late = false }: { /** It was started before its first day. */ late?: boolean }) => {
  const { id } = people['projects.get'] as { id: string };
  useState(() => keepBegan({ id, name: 'Rimal clinic, second floor', start: late ? '2027-04-05' : '2027-03-01', finish: '2027-08-30', between: [{ on: '2027-04-21', name: 'Submission of the design drawings' }, { on: '2027-07-18', name: 'The furniture' }], open: late ? 0 : 3 }));
  return <Today />;
};

const none = async () => {};
const STAGES: StagesActs = { did: (_words, back) => () => void back(), mark: none, clear: none, move: async () => none, prepare: none, retry: () => {} };

const stories: Stories = {
  /** The first page of whoever set the copy up: no project yet, and nobody has said which company it is. */
  projects: served({ at: '/organisation/projects', answers: alone }, ProjectsRoute),
  /** Today, once the contract is here and before anything is planned from it. */
  today: served({ at: '/today', answers: unplanned }, Today),
  /** The same on the visit that started it, and where it was started before its first day. */
  began: served({ at: '/today', answers: { ...unplanned, 'projects.get': begun['projects.get'] } }, () => <Began />),
  'began-ahead': served({ at: '/today', answers: { ...unplanned, 'projects.get': begun['projects.get'] } }, () => <Began late />),
  /** What we deliver, on a copy that has no Deputy to find it in the contract. */
  scope: whole({
    facts: manages(() => ({ here: { space: 'plan', page: 'scope' } })),
    behind: <ScopeView seen={composeScope(reads({ deliverables: { ...deliverables(), deliverables: [] }, items: [] }))} acts={ACTS} views={{ offered: ['deliverables', 'changes', 'benefits'], view: 'deliverables', onView: () => {} }} contract="unread" alone tableHref="/plan/scope" />,
  }),
  /** The files, on a copy that has no Deputy, once the contract's dates were gone through by hand: none waits to be read. */
  documents: served({ at: '/plan/documents', answers: byHand as unknown as Answers }, () => <DocumentsPage list={false} />),
  /** The team's channel before anything is said, on a copy that has no Deputy: nobody is told that it reads. */
  conversation: served({ at: '/run/conversation', answers: { ...(project as unknown as Answers), ...layla, 'conversation.page': { ...layla['conversation.page'], ...unsaid }, 'conversationRecords.waiting': after['conversationRecords.waiting'] } }, Conversation),
  /** A contract whose dates were gone through by hand, and whose fee nobody has looked for: its dates stand without a share. */
  contract: served({ at: '/plan/contract', answers: { ...said, ...closed, 'reading.state': { ...noneRead, ai: noDeputy }, 'contractPage.view': { ...view, shares: [] } } }, ContractPage),
  /** Where a project that was started a moment ago opens: with its contract, and without one. */
  begun: served({ at: '/plan/contract', answers: begun }, ContractPage),
  begunBare: served({ at: '/plan/contract', answers: { ...begun, 'projects.documents': [], 'reading.written': { days: [], hijri: [], open: [] }, 'reading.findings': [], 'reading.questions': [], 'matters.questions': { ...closed['matters.questions'], questions: [] } } }, ContractPage),
  /** The first of its dates was kept, and then all of them. */
  kept: served({ at: '/plan/contract', answers: kept(['Practical completion of the works', '2027-05-31', '2.2']) }, ContractPage),
  keptAll: served({ at: '/plan/contract', answers: kept(['Kick-off', '2027-03-21', '2.1'], ['Design accepted', '2027-04-11', '2.2'], ['First release to the hospitals', '2027-06-06', '2.3'], ['Practical completion of the works', '2027-08-31', '2.4'], ['End of the warranty', '2028-08-31', '9.1']) }, ContractPage),
  keptListed: served({ at: '/plan/contract', answers: kept(['Practical completion of the works', '2027-05-31', '2.2']) }, () => (
    <Pressed each={[AS_LIST]}>
      <ContractPage />
    </Pressed>
  )),
  /** Stages, Reports and the Rehearsal room on a copy that has no Deputy: each says what a person does there. */
  stages: whole({
    facts: manages(() => ({ here: { space: 'report', page: 'stages' } })),
    behind: <StagesView seen={seenOf({ checks: checksOf({ ...START, deputy: false, reading: { finished: false, proposed: 0, confirmed: 0 }, findings: { open: 0, total: 0 }, questions: { open: 0, total: 0 } }), packs: null })} acts={STAGES} />,
  }),
  reports: served({ at: '/report/reports', answers: { ...reports, 'reports.rules': rulesNone, ...listed(lists.waiting, { waiting: [], sent: [] }), 'customReports.saved': { canManage: true, deputy: false, reports: [] } } }, () => <ReportsPage />),
  rehearsal: served({ at: '/plan/rehearsal', answers: { ...rehearsal, 'rehearsal.get': { ...room, deputyOn: false, rehearsal: null, earlier: [], reads: { contract: 'unread', schedule: true } }, ...nothing } }, () => <RehearsalPage rehearsalId={null} />),
  /** What if…, on a project whose Schedule has no task yet. */
  whatIf: served({ at: '/plan/what-if', answers }, () => <WhatIfScreen />),
};

export default stories;
