/** The pages a new customer opens before there is much in them. */
import { changeDates, workOutScenario, type WhatIfPlan } from '@almodeer/domain';
import ContractPage from '@/contract/ContractPage';
import DocumentsPage from '@/documents/DocumentsPage';
import { composeScope } from '@/registers/scope/compose';
import { ScopeView } from '@/registers/scope/ScopeView';
import { deliverables, reads } from '@/registers/scope/test/qamar';
import WhatIfScreen from '@/whatIf/WhatIfScreen';
import Today from '../../../app/app/(app)/today/index';
import Conversation from '../../../app/app/(app)/run/conversation';
import day from '../answers/p1-today.json';
import talk from '../answers/p1-conversation.json';
import { closed, noDeputy, noneRead, said, view } from '../answers/contract';
import { portal } from '../answers/documents';
import project from '../answers/schedule.json';
import captured from '../answers/whatif.json';
import { served, type Answers } from '../served';
import type { Stories } from '../story';
import { manager as manages, whole } from './frame';
import { ACTS } from './p5-scope';

const plan = captured as unknown as WhatIfPlan;
const bare: WhatIfPlan = { ...plan, agile: null, schedule: { ...plan.schedule, tasks: [], links: [] } };
const asIs = workOutScenario(bare, [], 'plan');
const answers: Answers = {
  ...(project as unknown as Answers),
  'whatIf.dates': { today: plan.today, paced: false, planAsIs: changeDates(bare, [], asIs), kept: [], applied: [], limit: 10, finished: false },
  'whatIf.get': { plan: bare, scenario: null, result: asIs, kept: 0, limit: 10, applied: null },
};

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
  'commitments.list': { ...manager['commitments.list'], commitments: [], chains: [], links: [], mine: [] },
  'plan.get': { ...manager['plan.get'], tasks: [], links: [], agile: null },
  'status.read': { ...manager['status.read'], forecast },
  'budget.forecast': { money: { currency: 'SAR', digits: 2 }, forecast: { case: 'no_lines', plannedMinor: 0n, spentMinor: 0n, atRateMinor: null } },
  'ask.offered': { offered: false },
};

const stories: Stories = {
  /** Today, once the contract is here and before anything is planned from it. */
  today: served({ at: '/today', answers: unplanned }, Today),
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
  /** What if…, on a project whose Schedule has no task yet. */
  whatIf: served({ at: '/plan/what-if', answers }, () => <WhatIfScreen />),
};

export default stories;
