/**
 * The HAND-WRITTEN answers the end-to-end server serves with AI_PROVIDER=fixture (playwright.config.ts):
 * Deputy's reading of the demo documents (demo-reading.ts), its plan-set tasks (demo-plans.ts), its
 * daily-use tasks (demo-daily.ts), its drafting of the registers (demo-registers.ts), its decision
 * tasks: checking client requests and options for a decision (demo-decisions.ts), the words of
 * its reports and its questions in words for custom reports (demo-reports.ts), and its reading of
 * the Wadi Ghaim contract with its suggestion of how that work will run (wadi-ghaim-reading.ts), the same of the Rimal clinic's fit-out agreement (rimal-reading.ts), its reading of the
 * Qamar lab results app agreement (qamar-lab-reading.ts), its search terms and answers to questions asked (demo-ask.ts), its ways to fail in the rehearsal room (demo-rehearsal.ts), the habit it suggests for Layla Haddad's private review (demo-habit.ts), the covering letter of Qamar lab results app's closure pack (demo-handover.ts), and what it finds in the project conversation (demo-conversation.ts).
 * None is model output; every run they answer records its model as "hand-written-e2e-fixture".
 */
import type { FixtureSet } from '@almodeer/ai';
import { DEMO_ASK } from './demo-ask';
import { DEMO_CONVERSATION } from './demo-conversation';
import { DEMO_DAILY } from './demo-daily';
import { DEMO_DECISIONS } from './demo-decisions';
import { DEMO_HABIT } from './demo-habit';
import { DEMO_HANDOVER } from './demo-handover';
import { DEMO_PLANS } from './demo-plans';
import { DEMO_READING } from './demo-reading';
import { DEMO_REGISTERS } from './demo-registers';
import { DEMO_REHEARSAL } from './demo-rehearsal';
import { DEMO_CUSTOM_REPORTS, DEMO_REPORTS } from './demo-reports';
import { isQamarLab, QAMAR_LAB_READING } from './qamar-lab-reading';
import { isRimal, RIMAL_READING, rimalApproach } from './rimal-reading';
import { isWadiGhaim, WADI_GHAIM_READING, wadiGhaimApproach } from './wadi-ghaim-reading';

/** The reading of whichever contract the documents are: the Wadi Ghaim contract, the Rimal clinic's agreement, the Qamar lab results app agreement, or the demo's. */
const reading = (documents: string) => (isWadiGhaim(documents) ? WADI_GHAIM_READING : isRimal(documents) ? RIMAL_READING : isQamarLab(documents) ? QAMAR_LAB_READING : DEMO_READING);

export const fixtures: FixtureSet = {
  extract_contract: (r) => reading(r.documents).extract_contract(r.documents),
  find_issues: (r) => reading(r.documents).find_issues(r.documents),
  ask_questions: (r) => reading(r.documents).ask_questions(r.documents),
  suggest_approach: (r) => (isRimal(r.documents) ? rimalApproach : wadiGhaimApproach)(r.documents),
  ...DEMO_PLANS,
  ...DEMO_DAILY,
  ...DEMO_REGISTERS,
  ...DEMO_DECISIONS,
  ...DEMO_CUSTOM_REPORTS,
  ...DEMO_REPORTS,
  ...DEMO_ASK,
  ...DEMO_REHEARSAL,
  ...DEMO_HABIT,
  ...DEMO_HANDOVER,
  ...DEMO_CONVERSATION,
};
