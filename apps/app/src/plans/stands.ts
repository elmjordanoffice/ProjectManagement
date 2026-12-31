/** How the plans of a project stand, as Charter and plans says it at its head and Plan's home on its tile. */
import { planAction } from './nextAction';
import type { PlanItem, VisiblePlanList } from './data';

export type PlansStand = { is: 'readable' | 'unwritten' | 'unapproved' | 'newer'; n: number } | { is: 'none' | 'waits' | 'approved' };

/** Written by nobody yet, and not being written now. */
export const isUnwritten = (plan: PlanItem, of: VisiblePlanList, archived: boolean): boolean => !plan.current && (archived || planAction(plan, of).key !== 'drafting');

export function plansStand(of: VisiblePlanList, archived: boolean): PlansStand {
  const { plans } = of;
  const approved = plans.filter((plan) => plan.approved).length;
  if (!of.canManage) return approved ? { is: 'readable', n: approved } : { is: 'none' };
  if (plans.every((plan) => isUnwritten(plan, of, archived))) return of.factCount ? { is: 'unwritten', n: plans.length } : { is: 'waits' };
  if (approved < plans.length) return { is: 'unapproved', n: plans.length - approved };
  const newer = plans.filter(({ status }) => status === 'changes').length;
  return newer ? { is: 'newer', n: newer } : { is: 'approved' };
}
