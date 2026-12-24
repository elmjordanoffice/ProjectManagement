/** An item chosen for the next sprint or taken out of it, and an item's estimate, on the page where a sprint is planned. */
import { planningGuide } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { refreshFromPlan } from '../../../plan/refresh';
import type { Drawn, Kind } from '../types';

type Planning = Drawn['sprints.planning'];
type Item = Planning['backlog'][number];

const itemOf = (page: Planning, id: string): Item | undefined => [...page.chosen, ...page.backlog].find((i) => i.id === id);
/** Ranks are written to be read letter by letter, whatever the reader's language. */
const byRank = (a: Item, b: Item) => (a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : 0);

/** The page with these chosen and these left, and what the guide says of them as the server would. */
function withBoth(page: Planning, chosen: Item[], backlog: Item[]): Planning {
  const counted = chosen.map((i) => ({ id: i.id, estimateTenths: i.estimate === null ? null : Math.round(i.estimate * 10), category: i.status }));
  return { ...page, chosen, backlog, guide: planningGuide(counted, page.lastClosed, page.estimates) };
}

export interface ChosenInput {
  projectId: string;
  taskId: string;
  /** The sprint being planned, or none to put it back in the backlog. */
  sprintId: string | null;
}

export const chosenFor: Kind<ChosenInput, AppRouterOutputs['backlog']['plan'], 'sprints.planning'> = {
  record: ({ taskId }) => taskId,
  home: 'sprints.planning',
  draw: (page, { taskId, sprintId }) => {
    const item = itemOf(page, taskId);
    const { sprint } = page;
    if (!item || !sprint || (item.sprint?.id ?? null) === sprintId) return page;
    const { id, number, name, state, startsOn, endsOn } = sprint;
    const without = (list: Item[]) => list.filter((i) => i.id !== taskId);
    if (sprintId === null) return withBoth(page, without(page.chosen), [...without(page.backlog), { ...item, sprint: null }].sort(byRank));
    return withBoth(page, [...without(page.chosen), { ...item, sprint: { id, number, name, state, startsOn, endsOn } }].sort(byRank), without(page.backlog));
  },
  see: (page, { taskId }) => {
    const item = itemOf(page, taskId);
    return item ? { version: item.version, set: item.sprint?.id ?? null } : null;
  },
  send: (client, input, version) => client.backlog.plan.mutate({ ...input, version }),
  reached: ({ version }) => version,
  back: (page, input) => {
    const item = itemOf(page, input.taskId);
    return item ? { ...input, sprintId: item.sprint?.id ?? null } : null;
  },
  reread: refreshFromPlan,
  refusals: (m) => m.sprints.errors,
};

export interface EstimateInput {
  projectId: string;
  taskId: string;
  estimate: number | null;
}

export const estimateOf: Kind<EstimateInput, AppRouterOutputs['backlog']['estimate'], 'sprints.planning'> = {
  record: ({ taskId }) => taskId,
  home: 'sprints.planning',
  draw: (page, { taskId, estimate }) => {
    const put = (list: Item[]) => list.map((i) => (i.id === taskId ? { ...i, estimate } : i));
    return withBoth(page, put(page.chosen), put(page.backlog));
  },
  see: (page, { taskId }) => {
    const item = itemOf(page, taskId);
    return item ? { version: item.version, set: item.estimate } : null;
  },
  send: (client, input, version) => client.backlog.estimate.mutate({ ...input, version }),
  reached: ({ version }) => version,
  back: (page, input) => {
    const item = itemOf(page, input.taskId);
    return item ? { ...input, estimate: item.estimate } : null;
  },
  reread: refreshFromPlan,
  refusals: (m) => m.sprints.errors,
};
