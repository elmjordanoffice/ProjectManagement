/**
 * What the server review of 24 December 2026 found, on the demo project read with the HAND-WRITTEN
 * end-to-end answers (apps/e2e/fixtures, never a model): a change request goes by one number everywhere
 * (decision E169), and two people acting in the same moment leave one record that says one thing
 * (docs/architecture.md section 4.2).
 */
import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { roleUrl } from '../../../packages/db/scripts/env';
import { TEST_DB } from '../../../packages/db/test/harness';
import { ORG_HEADER } from '../src/app';
import { baseEnv, message, signIn } from './helpers';
import { P, readAndConfirm, startLiving, stopLiving, TODAY, type Living, type Who } from './living-setup';

let l: Living;
beforeAll(async () => {
  l = await startLiving();
  await readAndConfirm(l);
}, 180_000);
afterAll(() => stopLiving(l));

/**
 * Starts each step while nothing may be written to what is held, the next once the one before it waits, and then
 * lets them all go on: they have all read before any of them has written, as two people pressing together do.
 * Where a table is held, whoever goes first then is chance; where one decision is, whoever came to it first does.
 */
async function together<T>(held: 'decision' | 'source_document' | { decision: string }, ...steps: (() => Promise<T>)[]): Promise<PromiseSettledResult<T>[]> {
  const holder = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await holder.connect();
  try {
    await holder.query('begin');
    if (typeof held === 'string') await holder.query(`lock table ${pg.escapeIdentifier(held)} in exclusive mode`);
    else await holder.query('select 1 from decision where id = $1 for update', [held.decision]);
    const running: Promise<T>[] = [];
    for (const step of steps) {
      running.push(step());
      // Who waits for a row waits for the transaction that holds it, a lock of no database: told by the others they hold.
      const waiting = async () =>
        (await holder.query('select count(distinct pid)::int as n from pg_locks where not granted and pid in (select pid from pg_locks where database = (select oid from pg_database where datname = current_database()))')).rows[0].n;
      await expect.poll(waiting, { timeout: 15_000 }).toBe(running.length);
    }
    const all = Promise.allSettled(running);
    await holder.query('rollback');
    return await all;
  } finally {
    await holder.end();
  }
}

const record = (request: string) =>
  l.api('hana').changes.record.mutate({ projectId: P, request, receivedOn: TODAY, fromPersonId: DEMO.people.salma, origin: 'client', language: 'en' });
const pageOf = (id: string) => l.api('layla').changes.get.query({ projectId: P, id });
const decide = async (id: string, optionId: string) => {
  const d = (await pageOf(id)).decisions.at(-1)!;
  return () => l.api('layla').decisions.decide.mutate({ id: d.id, version: d.version, optionId, reason: 'As the contract says.', agreedWith: [], lookBackOn: null, language: 'en' });
};

describe('a change request goes by one number (E169)', () => {
  it('is named by its number in the log on the archive, the shelf, the lists and the check, though fewer papers than requests were made', async () => {
    const inScope = await record('Patients should be able to request prescription renewals from the app.');
    await (await decide(inScope.id, 'in_scope'))();
    const asked = await record('Please add a kiosk at the main gate.');
    await (await decide(asked.id, 'change'))();
    const draft = (await pageOf(asked.id)).document!;
    const edited = await l.api('hana').changes.editDocument.mutate({
      id: draft.id, version: draft.version, change: 'A kiosk at the main gate.', effects: { scope: 'One kiosk.', dates: 'None.', fee: 'SAR 10,000.00' },
    });
    const approved = await l.api('layla').changes.approve.mutate({ id: draft.id, version: edited.version });
    const sent = await l.api('layla').changes.markSent.mutate({ id: draft.id, version: approved.version, sentOn: TODAY, share: [] });
    await l.api('layla').changes.outcome.mutate({ id: draft.id, version: sent.version, outcome: 'signed', on: TODAY });

    // The first paper of the project, for its second request.
    const n = asked.number;
    expect((await l.owner.query('select sequence from outgoing where id = $1', [draft.id])).rows[0].sequence).toBeLessThan(n);
    for (const who of ['layla', 'salma'] as const) {
      const item = (await l.api(who).archive.items.query({ projectId: P })).items.find((i) => i.id === draft.id)!;
      expect(item, who).toMatchObject({ title: `Change request ${n}`, label: String(n) });
      expect((await l.api(who).shelf.covers.query({ projectId: P })).covers[draft.id]!.lines[0], who).toEqual({ as: 'title', text: `CR-${n}` });
    }
    expect((await l.api('salma').outgoing.list.query({ projectId: P, view: 'sent' })).find((x) => x.id === draft.id)!.sequence).toBe(n);
    expect((await l.api('hana').outgoing.list.query({ projectId: P, view: 'outgoing' })).find((x) => x.id === draft.id)!.sequence).toBe(n);
    const lines = (await l.api('layla').archive.check.query({ projectId: P })).lines;
    expect(lines.flatMap((x) => x.items).filter((i) => i.id === draft.id).map((i) => i.label)).toEqual([`CR-${n}`]);
  });
});

describe('two people in the same moment', () => {
  it('an edit of a request that is being decided is refused and keeps nothing, so the log and the decision hold the same words', async () => {
    const { id } = await record('Please add a second kiosk.');
    const deciding = await decide(id, 'change');
    const { request: { version }, decisions } = await pageOf(id);
    const [decided, edit] = await together<unknown>({ decision: decisions.at(-1)!.id }, deciding, () =>
      l.api('hana').changes.edit.mutate({ id, version, request: 'Please add THREE kiosks.', receivedOn: TODAY, fromPersonId: null }),
    );
    expect(decided!.status).toBe('fulfilled');
    expect(edit!.status === 'rejected' && message(edit!.reason)).toBe('alreadyDecided');
    const held = (await l.owner.query('select c.request, d.question from change_request c join decision d on d.change_request_id = c.id where c.id = $1', [id])).rows;
    expect(held).toEqual([{ request: 'Please add a second kiosk.', question: 'Please add a second kiosk.' }]);
  });

  it('two managers opening Today together open each slip once', async () => {
    const mine = (await l.api('layla').commitments.list.query({ projectId: P })).commitments.find((c) => !c.kept && c.owners.some((o) => o.personId === DEMO.people.yousef))!;
    await l.api('yousef').commitments.checkIn.mutate({ projectId: P, taskId: mine.taskId, personId: DEMO.people.yousef, confidence: 'will_miss' });
    const opened = await together('decision', () => l.api('layla').dates.prepare.mutate({ projectId: P }), () => l.api('hana').dates.prepare.mutate({ projectId: P }));
    expect(opened.map((r) => r.status)).toEqual(['fulfilled', 'fulfilled']);
    const slips = (await l.owner.query("select task_id, count(*)::int as n from decision where project_id = $1 and kind = 'slip' and status = 'open' group by task_id", [P])).rows;
    expect(slips.find((s) => s.task_id === mine.taskId)).toBeDefined();
    expect(slips.every((s) => s.n === 1)).toBe(true);
  });

  it('two managers deciding the same issue land on one decision', async () => {
    const issue = (await l.owner.query("select f.id from finding f join extraction_run r on r.id = f.run_id where r.project_id = $1 and f.status = 'open' order by f.id limit 1", [P])).rows[0];
    const ids = await together('decision', ...(['layla', 'hana'] as const).map((who) => () => l.api(who).decisions.fromIssue.mutate({ projectId: P, findingId: issue.id, language: 'en' }).then((d) => d.id)));
    expect(ids.map((r) => r.status)).toEqual(['fulfilled', 'fulfilled']);
    expect(new Set(ids.map((r) => (r as PromiseFulfilledResult<string>).value)).size).toBe(1);
  });
});

describe('a new version of a file someone replaced meanwhile', () => {
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const add = async (who: Who, fields: Record<string, string>) => {
    const form = new FormData();
    // Bytes of its own each time: the same file twice is refused as already here.
    form.set('file', new Blob([new Uint8Array(Buffer.concat([PNG, randomBytes(8)]))]), 'permit.png');
    for (const [k, v] of Object.entries({ description: 'The building permit.', ...fields })) form.set(k, v);
    const cookie = await signIn(l.built.app, DEMO.users[who].email);
    const res = await l.built.app.fetch(
      new Request(`http://localhost:8787/api/projects/${P}/archive`, { method: 'POST', headers: { cookie, [ORG_HEADER]: DEMO.org, origin: baseEnv.APP_ORIGIN }, body: form }),
    );
    return { status: res.status, ...((await res.json()) as { id?: string; error?: string }) };
  };
  const permit = async (title: string) => (await add('layla', { kind: 'other', lifecycle: 'approved', title })).id!;
  const newer = async (id: string) => (await l.owner.query('select count(*)::int as n from source_document where supersedes_id = $1', [id])).rows[0].n;

  it('is refused by name, not as a fault of the server, and its bytes are let go', async () => {
    const id = await permit('Permit');
    expect((await add('layla', { supersedes: id })).status).toBe(201);
    const left = async () => (await l.owner.query('select count(*)::int as n from conversation_file_removed')).rows[0].n as number;
    const before = await left();
    expect(await add('hana', { supersedes: id })).toEqual({ status: 409, error: 'already_replaced' });
    expect([await newer(id), await left()]).toEqual([1, before + 1]);
  });

  it('is refused as well when both arrive in the same moment: one file, one next version', async () => {
    const id = await permit('Second permit');
    const both = await together('source_document', () => add('layla', { supersedes: id }), () => add('hana', { supersedes: id }));
    expect(both.map((r) => (r as PromiseFulfilledResult<{ status: number }>).value.status).sort()).toEqual([201, 409]);
    expect(await newer(id)).toBe(1);
  });
});
