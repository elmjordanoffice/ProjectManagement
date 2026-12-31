import { assessReadiness, NO_REGISTER_EVIDENCE, STAGES, type PlanSummary, type ReadinessEvidence, type ReadinessItem } from '@almodeer/domain';
import type { Checks, Mark, Pack, Packs, StagesSeen } from '../contract';

/** The patient portal in its first weeks, judged as the server judges it: for the tests, and to look at the page. */

export const TODAY = '2027-03-10';
export const ME = 'Layla Haddad';
const QAMAR = { id: 'qamar', name: 'Qamar Health Cluster' };

const plan = (of: Partial<PlanSummary> = {}): PlanSummary => ({ sections: 8, filled: 8, rows: 12, purposeStated: true, deliverablesWithoutAcceptance: 0, changesDescribed: true, milestonesLate: 0, bufferDescribed: true, rowsWithoutOneAccountable: 0, highRisksWithoutOwnerOrResponse: 0, ...of });

export const START: ReadinessEvidence = {
  reading: { finished: true, proposed: 0, confirmed: 33 },
  findings: { open: 1, total: 4 },
  questions: { open: 3, total: 5 },
  sponsorNamed: true,
  clientEmailSent: false,
  approved: {},
  draftScope: plan({ deliverablesWithoutAcceptance: 5 }),
  acceptances: { recorded: 0, waiting: 0 },
  payments: { due: 0, sent: 0 },
  registers: { ...NO_REGISTER_EVIDENCE, deliverables: 5, risks: 7, openRisksWithoutReviewDate: 2, decisionsDecided: 1 },
  reports: { rules: 0, due: 0, unsent: 0, latestLate: false },
  handover: { owed: 1, prepared: 0, answered: [] },
};

/** Every plan approved and everything it asks for there. */
export const DONE: ReadinessEvidence = {
  ...START,
  findings: { open: 0, total: 4 },
  questions: { open: 0, total: 5 },
  clientEmailSent: true,
  approved: Object.fromEntries((['charter', 'scope', 'schedule', 'stakeholders', 'responsibilities', 'risks', 'communication'] as const).map((kind) => [kind, plan()])),
  registers: { ...START.registers, openRisksWithoutReviewDate: 0 },
};

export const markBy = (key: string, status: Mark['status'], note: string, markedOn = TODAY, markedBy: string | null = ME): Mark => ({ key, status, note, markedOn, markedBy });

export function checksOf(evidence: ReadinessEvidence = START, { marks = [], more = {}, ...over }: Partial<Omit<Checks, 'lists'>> & { more?: Partial<Record<Checks['lists'][number]['stage'], ReadinessItem[]>> } = {}): Checks {
  return { canMark: true, canMove: true, begun: 9, marks, stagesLeft: [], lists: [...STAGES, 'monitoring' as const].map((stage) => ({ stage, items: [...assessReadiness(stage, evidence, marks), ...(more[stage] ?? [])] })), ...over };
}

const PACK: Pack = {
  id: 'pack-1',
  number: 1,
  partyId: QAMAR.id,
  party: QAMAR.name,
  state: 'draft',
  sentOn: null,
  answerBy: '2027-03-24',
  approvedOn: null,
  outcomeOn: null,
  outcomeBy: null,
  reason: null,
  signedCopy: false,
  items: 9,
  milestones: 5,
  done: 5,
  flags: 1,
};
export const pack = (of: Partial<Pack> = {}): Pack => ({ ...PACK, ...of });
export const packsOf = (packs: Pack[] = [], more: Partial<Packs> = {}): Packs => ({ visible: true, parties: [QAMAR], packs, canPrepare: true, ...more });

export const seenOf = (more: Partial<StagesSeen> = {}): StagesSeen => ({ today: TODAY, stage: 'initiating', archivedOn: null, me: ME, checks: checksOf(), packs: packsOf(), ...more });
