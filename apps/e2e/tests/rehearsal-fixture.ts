/**
 * The Qamar patient portal as its rehearsal reads it (docs/foresight.md sections 7 and 14.1): Qamar lab
 * results app played with its knowledge, so its lessons are offered to QPP, and the two register
 * entries the rehearsal's signs need, entered and confirmed through the routes by Layla Haddad with the
 * tasks they rest on linked, as Plan → Risks and issues does. Demo data, fictional and written by us.
 */
import { expect, type APIRequestContext } from '@playwright/test';
import { DEMO, trpc, USERS } from './helpers';
import { ensureKnowledge } from './knowledge-fixture';

export const ASSUMPTION = 'Test environments of the hospital information system are available when integration starts.';
export const DEPENDENCY = 'The client’s written approval of the hosting company.';

type Entry = { id: string; title: string };

/** QPP's records for the rehearsal, made once; the request is left signed in as Layla Haddad. */
export async function ensureRehearsalRecords(request: APIRequestContext): Promise<void> {
  await ensureKnowledge(request);
  const signedIn = await request.post('/api/auth/dev/sign-in', { data: { email: USERS.layla.email } });
  expect(signedIn.ok()).toBe(true);
  const project = { projectId: DEMO.project };
  const raid = (await trpc<{ entries: Entry[] }>(request, 'registers.entries', { ...project, view: 'raid' }, 'query')).entries;
  const tasks = await trpc<{ tasks: { id: string; name: string }[] }>(request, 'plan.get', project, 'query');
  const taskId = (name: string) => tasks.tasks.find((t) => t.name === name)!.id;
  const { parties } = await trpc<{ parties: { id: string; kind: string }[] }>(request, 'projects.people', project, 'query');
  const client = parties.find((p) => p.kind === 'client')!.id;
  const entry = (title: string) => ({ title, description: null, ownerPersonId: null, namedPersonIds: [], reviewOn: null, sharing: 'internal' });
  const made: [string, string][] = [];
  if (!raid.some((e) => e.title === ASSUMPTION)) {
    const { id } = await trpc<{ id: string }>(request, 'registers.create', { ...project, kind: 'assumption', entry: entry(ASSUMPTION), fields: { restsOn: null, whoCanConfirm: null, confirmBy: '2027-03-01' } }, 'mutation');
    made.push([id, 'Integrate with the hospital information system']);
  }
  if (!raid.some((e) => e.title === DEPENDENCY)) {
    const { id } = await trpc<{ id: string }>(
      request,
      'registers.create',
      { ...project, kind: 'dependency', entry: entry(DEPENDENCY), fields: { onPartyId: client, onPersonId: null, needed: null, neededBy: '2027-03-15', direction: 'we_wait' } },
      'mutation',
    );
    made.push([id, 'Production environment ready']);
  }
  for (const [id, name] of made) {
    await trpc(request, 'registers.link', { ...project, from: { type: 'register_entry', id }, to: { type: 'plan_task', id: taskId(name) }, relation: 'depends_on' }, 'mutation');
  }
}

type Room = { rehearsal: { id: string; waysState: string } | null };

/** Rehearses QPP as Layla and waits for Deputy's hand-written ways. Gives the rehearsal's id. */
export async function rehearseQpp(request: APIRequestContext, language: 'en' | 'ar' = 'en'): Promise<string> {
  const { id } = await trpc<{ id: string }>(request, 'rehearsal.start', { projectId: DEMO.project, language }, 'mutation');
  await expect
    .poll(async () => (await trpc<Room>(request, 'rehearsal.get', { projectId: DEMO.project, rehearsalId: id }, 'query')).rehearsal?.waysState, { timeout: 60_000, intervals: [500] })
    .not.toBe('waiting');
  return id;
}

/** The latest rehearsal of QPP, if any. */
export async function latestRehearsal(request: APIRequestContext): Promise<string | null> {
  return (await trpc<Room>(request, 'rehearsal.get', { projectId: DEMO.project, rehearsalId: null }, 'query')).rehearsal?.id ?? null;
}
