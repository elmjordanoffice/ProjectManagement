/**
 * A journey that stops halfway leaves the plan as it had changed it, and the journeys after it then fail on dates that are only
 * off because of it, so that one fault looks like ten. Where this is called, the plan is noted before the file's first journey,
 * and put back after each one that fails.
 */
import { test, type APIRequestContext } from '@playwright/test';
import { DEMO, signedIn, trpc, USERS } from './helpers';

interface Link {
  predecessorId: string;
  successorId: string;
  type: string;
  lag: number;
  lagUnit: string;
}

interface Task {
  id: string;
  version: number;
  summary: boolean;
  name: string;
  notes: string | null;
  deadline: string | null;
  deadlineSource: string | null;
  altDeadline: { date: string; source: string | null } | null;
  constraint: { type: string; date: string | null };
  manualStart: string | null;
  duration: number;
  status: string;
  percentComplete: number;
  recorded: unknown;
  assignees: { personId: string; allocation: number }[];
}

interface Plan {
  tasks: Task[];
  links: Link[];
}

const read = (request: APIRequestContext) => trpc<Plan>(request, 'plan.get', { projectId: DEMO.project }, 'query');
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const into = (plan: Plan, id: string) => plan.links.flatMap(({ successorId, predecessorId, type, lag, lagUnit }) => (successorId === id ? [{ predecessorId, type, lag, lagUnit }] : [])).sort((a, b) => (a.predecessorId < b.predecessorId ? -1 : 1));
const does = (task: Task) => task.assignees.map(({ personId, allocation }) => ({ personId, allocation })).sort((a, b) => (a.personId < b.personId ? -1 : 1));
const placed = ({ constraint, manualStart, duration }: Task) => ({ constraintType: constraint.type, constraintDate: constraint.date, manualStart, duration });
const said = ({ name, notes, deadline, deadlineSource, altDeadline }: Task) => ({ name, notes, deadline, ...(deadline && { deadlineSource, altDeadline }) });
const done = ({ status, percentComplete }: Task) => ({ status, percent: percentComplete });

async function putBack(request: APIRequestContext, was: Plan): Promise<void> {
  const change = <T = { version: number }>(name: string, input: object) => trpc<T>(request, `plan.${name}`, input, 'mutation');
  const projectId = DEMO.project;
  const added = (await read(request)).tasks.filter(({ id }) => !was.tasks.some((task) => task.id === id));
  if (added.length) await change('deleteTasks', { projectId, tasks: added.map(({ id, version }) => ({ taskId: id, version })) });

  const now = await read(request);
  const pairs = was.tasks.flatMap((before) => {
    const task = now.tasks.find(({ id }) => id === before.id);
    return task ? [{ before, task }] : [];
  });
  const moved = pairs.filter(({ before, task }) => !task.summary && !same(placed(before), placed(task)));
  if (moved.length) await change('restoreMovedWork', { projectId, tasks: moved.map(({ before, task }) => ({ taskId: task.id, version: task.version, ...placed(before) })) });
  for (const { before, task } of pairs) {
    const taskId = task.id;
    const [links, people] = [into(now, taskId), does(task)];
    if (!same(into(was, taskId), links)) await change('setPredecessors', { taskId, links: into(was, taskId), expected: links });
    if (!same(does(before), people)) await change('assign', { taskId, assignees: does(before), expected: people });
    let version = task.version + (moved.some((one) => one.task === task) ? 1 : 0);
    if (!same(said(before), said(task))) ({ version } = await change('updateTask', { taskId, version, ...said(before) }));
    if (!task.summary && !before.recorded && !same(done(before), done(task))) await trpc(request, 'tasks.updateProgress', { taskId, version, ...done(before) }, 'mutation');
  }
}

export function planGoesBack(): void {
  let was: Plan | undefined;
  const asManager = async <T>(request: { newContext: (at: { baseURL?: string }) => Promise<APIRequestContext> }, act: (manager: APIRequestContext) => Promise<T>): Promise<T> => {
    const context = await request.newContext({ baseURL: test.info().project.use.baseURL });
    try {
      return await act(await signedIn(context, USERS.layla.email));
    } finally {
      await context.dispose();
    }
  };
  test.beforeAll(async ({ playwright }) => {
    was = await asManager(playwright.request, read);
  });
  test.afterEach(async ({ playwright }, { status, expectedStatus }) => {
    if (was && status !== expectedStatus) await asManager(playwright.request, (manager) => putBack(manager, was!));
  });
}
