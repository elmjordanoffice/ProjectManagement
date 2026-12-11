/**
 * The HAND-WRITTEN answers the end-to-end server serves with AI_PROVIDER=fixture (playwright.config.ts):
 * Deputy's reading of the demo documents (demo-reading.ts), its plan-set tasks (demo-plans.ts), its
 * daily-use tasks (demo-daily.ts), its drafting of the registers (demo-registers.ts), its decision
 * tasks: checking client requests and options for a decision (demo-decisions.ts), and the words of
 * its reports and its questions in words for custom reports (demo-reports.ts).
 * None is model output; every run they answer records its model as "hand-written-e2e-fixture".
 */
import type { FixtureSet } from '@almodeer/ai';
import { DEMO_DAILY } from './demo-daily';
import { DEMO_DECISIONS } from './demo-decisions';
import { DEMO_PLANS } from './demo-plans';
import { DEMO_READING } from './demo-reading';
import { DEMO_REGISTERS } from './demo-registers';
import { DEMO_CUSTOM_REPORTS, DEMO_REPORTS } from './demo-reports';

export const fixtures: FixtureSet = {
  extract_contract: (r) => DEMO_READING.extract_contract(r.documents),
  find_issues: (r) => DEMO_READING.find_issues(r.documents),
  ask_questions: (r) => DEMO_READING.ask_questions(r.documents),
  ...DEMO_PLANS,
  ...DEMO_DAILY,
  ...DEMO_REGISTERS,
  ...DEMO_DECISIONS,
  ...DEMO_CUSTOM_REPORTS,
  ...DEMO_REPORTS,
};
