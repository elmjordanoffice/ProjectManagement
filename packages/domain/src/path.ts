/** The stages of a project's path, in order. Monitoring and controlling is not a stage: it runs alongside planning and executing. */
export const STAGES = ['initiating', 'planning', 'executing', 'closing'] as const;
export type Stage = (typeof STAGES)[number];

export const DELIVERY_APPROACHES = ['predictive', 'agile', 'hybrid'] as const;
export type DeliveryApproach = (typeof DELIVERY_APPROACHES)[number];

/** Stages during which the continuous monitoring band is active. */
export const MONITORING_STAGES: readonly Stage[] = ['planning', 'executing'];

export type StageState = 'done' | 'current' | 'upcoming';

export function stageState(stage: Stage, current: Stage): StageState {
  const a = STAGES.indexOf(stage);
  const b = STAGES.indexOf(current);
  if (a < b) return 'done';
  if (a === b) return 'current';
  return 'upcoming';
}

export function monitoringActive(current: Stage): boolean {
  return MONITORING_STAGES.includes(current);
}

/**
 * What a strong PM has ready at each stage, as stable keys. The words live in @almodeer/i18n.
 * In Phase 1b each key is checked against the project's own evidence.
 */
export const READINESS: Record<Stage | 'monitoring', readonly string[]> = {
  initiating: ['contractUnderstood', 'objectiveStated', 'sponsorNamed', 'partiesKnown', 'gapsRaised'],
  planning: ['acceptanceCriteria', 'scheduleBuffer', 'responsibilities', 'topRisks', 'communication', 'changeControl'],
  executing: ['commitmentsTracked', 'decisionsLogged', 'reportsOnTime', 'changesHandled'],
  monitoring: ['earlyWarning', 'scopeChecked', 'risksReviewed'],
  closing: ['acceptanceEvidence', 'finalPayments', 'handover', 'lessons'],
};

/**
 * The keys readiness gains on a project with sprints or continuous flow (docs/delivery-and-agile.md
 * section 17.7), each checked from the records; a Step by step project's readiness is unchanged.
 */
export const READINESS_AGILE: Readonly<Partial<Record<Stage, readonly string[]>>> = {
  initiating: ['productOwnerNamed'],
  planning: ['doneDefined', 'firstReleaseEstimated'],
  executing: ['sprintsReviewed'],
};
