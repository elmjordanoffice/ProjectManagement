/** Somebody who joins a project that is already running, and what they can be given from that moment on. */
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { prepareTestDatabase } from '../../../packages/db/test/harness';
import { planId } from '../../../packages/db/seed/plan';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { baseEnv, client as clientFor, signIn as signInTo } from './helpers';

let pools: { app: pg.Pool; auth: pg.Pool };
let app: ReturnType<typeof createApp>['app'];

beforeAll(async () => {
  await prepareTestDatabase();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  app = createApp(loadEnv(baseEnv), pools).app;
}, 60_000);

afterAll(async () => {
  await pools?.app.end();
  await pools?.auth.end();
});

const projectId = DEMO.project;
const as = async (email: string, orgId: string | null = DEMO.org) => clientFor(app, await signInTo(app, email), orgId);

/** Layla invites them, and they open the link. */
async function joins(email: string, role: { projectRole: 'team' | 'client_rep' | 'observer'; orgRole: 'member' | 'guest'; partyId?: string }) {
  const layla = await as(DEMO.users.layla.email);
  const { id } = await layla.invitations.create.mutate({ email, projectId, ...role });
  await (await as(email, null)).invitations.accept.mutate({ id });
  const { parties } = await layla.projects.people.query({ projectId });
  const found = parties.flatMap((p) => p.people.map((person) => ({ ...person, party: p.id }))).filter((person) => person.email === email);
  return { layla, found };
}

describe('somebody invited to a project that is already running', () => {
  it('is one of its people, and can be given a task that they then find', async () => {
    const email = 'sami.odeh@example.test';
    const { layla, found } = await joins(email, { projectRole: 'team', orgRole: 'member' });
    expect(found).toEqual([expect.objectContaining({ name: 'Sami Odeh', hasAccount: true, onProject: true, projectRole: 'team' })]);
    const sami = found[0]!;

    const taskId = planId('results');
    const seen = (await layla.plan.get.query({ projectId })).tasks.find((t) => t.id === taskId)!.assignees.map(({ personId, allocation }) => ({ personId, allocation }));
    await layla.plan.assign.mutate({ taskId, assignees: [{ personId: sami.id, allocation: 100 }], expected: seen });
    const theirs = (await (await as(email)).plan.get.query({ projectId })).tasks.find((t) => t.id === taskId)!;
    expect(theirs.assignees).toEqual([expect.objectContaining({ personId: sami.id, allocation: 100 })]);
  });

  it('joins on the side they were invited from, once', async () => {
    const email = 'rima.zayed@example.test';
    const { found } = await joins(email, { projectRole: 'client_rep', orgRole: 'guest', partyId: DEMO.partyClient });
    expect(found).toEqual([expect.objectContaining({ party: DEMO.partyClient, name: 'Rima Zayed', hasAccount: true })]);
  });
});
