import type { AppRouterOutputs } from '@almodeer/server/router';
import type { BudgetSummary, ForecastView, Health, HealthRing } from '../status/data';
import type { TaskPart } from '../task/useTask';

export type { BudgetSummary, ForecastView, HealthRing };
export type HealthCheck = HealthRing['checks'][number];
export type HealthItem = HealthCheck['items'][number];
export type Outside = NonNullable<Health['outside']>;
export type Load = AppRouterOutputs['tasks']['workload'];
export type ReleaseCard = Health['releases'][number];

/** What Project health shows, as it was read. */
export interface HealthSeen {
  today: string;
  /** False once the project is closing or closed: it has nothing more to set, so nothing asks for a date or says "yet". */
  running: boolean;
  /** An archived project can be read and not changed. */
  archived: boolean;
  money: Health['money'];
  rings: readonly HealthRing[];
  forecast: ForecastView;
  /** The organisation's finished projects run the same way; null where there are none to compare with at all. */
  outside: Outside | null;
  budget: BudgetSummary | null;
  /** The releases with a milestone, where the work runs in sprints or in a flow. */
  releases: readonly ReleaseCard[];
  /** The weeks of whoever has more work than days; `unread` while it couldn't be read, null until it is. */
  load: Pick<Load, 'weeks' | 'people'> | 'unread' | null;
}

export interface HealthActs {
  /** Opens a task beside the page, at its top or at a part of it. */
  task: (id: string, part?: TaskPart) => void;
  /** Asks again for who holds what. */
  retry: () => void;
}
