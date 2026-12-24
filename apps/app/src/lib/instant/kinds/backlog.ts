/** An item's place in the backlog, its sprint and its estimate, on the backlog's own page and on the one shared with the client. */
import { backlogGroups } from '@almodeer/domain';
import type { AppRouterOutputs } from '@almodeer/server/router';
import { refreshFromPlan } from '../../../plan/refresh';
import type { Drawn, Kind } from '../types';
import type { ChosenInput, EstimateInput } from './planning';

type Page = Drawn['backlog.page'];
type Item = Page['groups']['notInSprint'][number];

const listsOf = ({ groups: g }: Page): Item[][] => [g.current?.items ?? [], g.next?.items ?? [], g.notInSprint, g.done];
const itemOf = (page: Page, id: string): Item | undefined => listsOf(page).flat().find((i) => i.id === id);

/** The page with these items in the groups the server would put them in. */
function regrouped(page: Page, items: Item[]): Page {
  const { groups, epics } = page;
  const by = new Map(items.map((i) => [i.id, i]));
  const now = backlogGroups(
    items.map((i) => ({ id: i.id, rank: i.rank, kind: i.kind, sprintId: i.sprint?.id ?? null, category: i.status })),
    { current: groups.current?.sprint.id ?? null, next: groups.next?.sprint.id ?? null },
  );
  const listed = (rows: readonly { id: string }[]) => rows.map(({ id }) => by.get(id)!);
  return {
    ...page,
    groups: {
      current: groups.current && { ...groups.current, items: listed(now.current) },
      next: groups.next && { ...groups.next, items: listed(now.next) },
      notInSprint: listed(now.notInSprint),
      done: listed(now.done),
    },
    epics: epics.map((e) => ({ ...e, items: e.items.map((i) => by.get(i.id) ?? i) })),
  };
}

export interface PlaceInput {
  projectId: string;
  taskId: string;
  /** Its place in the group it stands in, from 0. */
  to: number;
}

/** A list with one of its items somewhere else in it. */
function placed<T extends { id: string }>(list: readonly T[], id: string, to: number): T[] {
  const item = list.find((i) => i.id === id);
  if (!item) return [...list];
  const others = list.filter((i) => i !== item);
  others.splice(to, 0, item);
  return others;
}

export const placeOf: Kind<PlaceInput, AppRouterOutputs['backlog']['move'], 'backlog.page'> = {
  record: ({ taskId }) => `place:${taskId}`,
  home: 'backlog.page',
  draw: (page, { taskId, to }) => {
    const group = listsOf(page).find((list) => list.some((i) => i.id === taskId));
    if (!group) return page;
    // The items of the group take the places it holds already, as on the server, so nothing outside it moves.
    const ranks = new Map(placed(group, taskId, to).map((item, i) => [item.id, group[i]!.rank]));
    return regrouped(page, listsOf(page).flat().map((i) => (ranks.has(i.id) ? { ...i, rank: ranks.get(i.id)! } : i)));
  },
  // An order has no version of its own: a page read once the move was kept has it.
  see: (page, { taskId }) => {
    const at = listsOf(page).map((list) => list.findIndex((i) => i.id === taskId)).find((i) => i >= 0);
    return at === undefined ? null : { version: page.readAt, set: at };
  },
  send: (client, input) => client.backlog.move.mutate(input),
  reached: ({ at }) => at,
  back: (page, input) => {
    const at = listsOf(page).map((list) => list.findIndex((i) => i.id === input.taskId)).find((i) => i >= 0);
    return at === undefined ? null : { ...input, to: at };
  },
  reread: refreshFromPlan,
  refusals: (m) => m.sprints.errors,
};

export const sprintOf: Kind<ChosenInput, AppRouterOutputs['backlog']['plan'], 'backlog.page'> = {
  record: ({ taskId }) => taskId,
  home: 'backlog.page',
  draw: (page, { taskId, sprintId }) => {
    const sprint = page.sprints.find((s) => s.id === sprintId) ?? null;
    return regrouped(page, listsOf(page).flat().map((i) => (i.id === taskId ? { ...i, sprint } : i)));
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

export const sizeOf: Kind<EstimateInput, AppRouterOutputs['backlog']['estimate'], 'backlog.page'> = {
  record: ({ taskId }) => taskId,
  home: 'backlog.page',
  draw: (page, { taskId, estimate }) => regrouped(page, listsOf(page).flat().map((i) => (i.id === taskId ? { ...i, estimate } : i))),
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

type Shared = Drawn['backlog.shared'];
const beside = (page: Shared, id: string): Shared['items'] => {
  const done = page.items.find((i) => i.id === id)?.status === 'done';
  return page.items.filter((i) => (i.status === 'done') === done);
};

/** The client's product owner puts a shared item somewhere else among those shared with them. */
export const placeOfShared: Kind<PlaceInput, AppRouterOutputs['backlog']['moveShared'], 'backlog.shared'> = {
  record: ({ taskId }) => `place:${taskId}`,
  home: 'backlog.shared',
  draw: (page, { taskId, to }) => {
    const group = beside(page, taskId);
    const now = placed(group, taskId, to);
    let at = 0;
    return { ...page, items: page.items.map((i) => (group.includes(i) ? now[at++]! : i)) };
  },
  see: (page, { taskId }) => {
    const at = beside(page, taskId).findIndex((i) => i.id === taskId);
    return at < 0 ? null : { version: page.readAt, set: at };
  },
  send: (client, input) => client.backlog.moveShared.mutate(input),
  reached: ({ at }) => at,
  back: (page, input) => {
    const at = beside(page, input.taskId).findIndex((i) => i.id === input.taskId);
    return at < 0 ? null : { ...input, to: at };
  },
  reread: refreshFromPlan,
  refusals: (m) => m.sprints.errors,
};
