/**
 * The steps a project's Today runs when it opens, as the person (docs/one-today.md section 5.5; decision
 * E140): the project manager's people prompts and private reviews, and for the managers the contract's
 * step and the registers' step. All my projects runs them once per project for the app's session; each
 * project's own Today shares these guards, so a step All my projects ran is not run again when that
 * project's Today opens, and one the project's Today ran is not asked of All my projects.
 */
import type { ProjectRole } from '@almodeer/domain';

export type OpeningStep = 'people' | 'reviews' | 'dates' | 'drafting';

const ran = new Set<string>();
const key = (userId: string, projectId: string, step: OpeningStep) => `${userId}:${projectId}:${step}`;

/** Whether a step already ran for this person on this project in this app session. */
export function stepRan(userId: string, projectId: string, step: OpeningStep): boolean {
  return ran.has(key(userId, projectId, step));
}

/** Records that a step ran, so neither All my projects nor the project's Today runs it again in this app session. */
export function markStep(userId: string, projectId: string, step: OpeningStep): void {
  ran.add(key(userId, projectId, step));
}

/** The steps a role's Today runs on opening: the project manager's four, the co-manager's two, and none for anyone else. */
export function stepsFor(role: ProjectRole | null): OpeningStep[] {
  if (role === 'manager') return ['people', 'reviews', 'dates', 'drafting'];
  if (role === 'co_manager') return ['dates', 'drafting'];
  return [];
}

/** Whether a project still has an opening step to run for this person. */
export function needsPreparing(userId: string, projectId: string, role: ProjectRole | null): boolean {
  return stepsFor(role).some((step) => !stepRan(userId, projectId, step));
}
