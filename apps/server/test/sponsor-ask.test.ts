/**
 * Asking the sponsor (docs/reports-and-sponsor.md section 11.2; docs/architecture.md section 3.9):
 * either manager addresses a general decision to the project's sponsor and saves it as prepared,
 * which the sponsor reads nothing of, even on a decision that involves them; only the project
 * manager asks it, which the database records as theirs; from then it stays as the sponsor read it,
 * through every route and directly in the database, and the sponsor answers it.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { baseEnv, client as clientFor, code, message, signIn } from './helpers';

const P = DEMO.project;
const OMAR = DEMO.people.omar;
type Who = 'layla' | 'hana' | 'yousef' | 'omar';
const WHO: Who[] = ['layla', 'hana', 'yousef', 'omar'];
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
let app: pg.Client;
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who]);
const refused = (e: unknown) => code(e) === 'FORBIDDEN' || code(e) === 'NOT_FOUND';
const said = (words: string) => (e: unknown) => message(e) === words;

/** Records an open general decision as Hana, with options of its own if given, addressed to Omar if asked. */
async function record(question: string, opts: { options?: string[]; ask?: 'decide' | 'approve' | 'escalate'; involved?: string[] } = {}) {
  return api('hana').decisions.create.mutate({
    projectId: P,
    question,
    context: null,
    decideBy: '2027-03-22',
    taskId: null,
    involved: opts.involved ?? [],
    options: (opts.options ?? []).map((label) => ({ label, consequence: null })),
    ask: opts.ask ? { personId: OMAR, asks: opts.ask } : null,
  });
}

const read = (who: Who, id: string) => api(who).decisions.get.query({ projectId: P, id });

/** Runs statements as someone through the app's own role, under row-level security, and undoes them. */
async function straight(who: keyof typeof DEMO.users, fn: () => Promise<void>): Promise<void> {
  await app.query('begin');
  try {
    await app.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users[who].id, DEMO.org]);
    await fn();
  } finally {
    await app.query('rollback');
  }
}
const asHana = (fn: () => Promise<void>) => straight('hana', fn);

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  app = new pg.Client({ connectionString: roleUrl('app', TEST_DB) });
  await app.connect();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: '2027-03-10' }), pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  for (const who of WHO) cookies[who] = await signIn(built.app, DEMO.users[who].email);
}, 120_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await app?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

describe('preparing a question for the sponsor', () => {
  it('the managers see the project’s sponsor to ask; no one else does', async () => {
    expect(await api('hana').decisions.sponsors.query({ projectId: P })).toEqual([{ personId: OMAR, name: 'Omar Saleh' }]);
    for (const who of ['yousef', 'omar'] as const) await expect(api(who).decisions.sponsors.query({ projectId: P })).rejects.toSatisfy(refused);
  });

  it('either manager prepares it, a team member cannot, and the sponsor reads nothing of it', async () => {
    const { id } = await record('Approve a third tester for the user acceptance tests.', { ask: 'approve' });
    const hanas = await read('hana', id);
    expect(hanas.ask).toEqual({ person: expect.objectContaining({ id: OMAR, name: 'Omar Saleh' }), asks: 'approve', askedAt: null, askedOn: null, askedBy: null, askedByMe: false, remindedOn: null, mine: false, askedBack: null });
    expect(hanas.options.map((o) => o.id)).toEqual(['approve', 'decline']);
    expect(hanas.canDecide).toBe(false);

    const prepared = await read('layla', id);
    await expect(
      api('yousef').decisions.addressSponsor.mutate({ id, version: prepared.decision.version, personId: OMAR, asks: 'escalate', decideBy: null, ask: false }),
    ).rejects.toSatisfy(refused);
    // Prepared and not asked: the decision does not involve Omar, so it is not theirs to read at all, nor on their home.
    await expect(read('omar', id)).rejects.toSatisfy(refused);
    expect((await api('omar').sponsor.home.query({ projectId: P })).asks.map((a) => a.id)).not.toContain(id);
    expect((await api('omar').decisions.list.query({ projectId: P })).decisions.map((d) => d.id)).not.toContain(id);
  });

  it('keeps a prepared question from the sponsor even on a decision that involves them', async () => {
    const { id } = await record('Which clinic opens first?', { options: ['Al Noor clinic', 'Al Safa clinic'], ask: 'decide', involved: [OMAR] });
    const omars = await read('omar', id);
    expect(omars.ask).toBeNull();
    expect(omars.sponsors).toEqual([]);
    expect((await api('omar').sponsor.home.query({ projectId: P })).asks.map((a) => a.id)).not.toContain(id);
  });

  it('offers the decision’s own options to decide between, and code’s choices to approve or escalate, never losing options of its own', async () => {
    await expect(record('Approve the new test plan.', { options: ['Keep the old plan'], ask: 'approve' })).rejects.toSatisfy(said('askOwnOptions'));
    await expect(record('Which supplier hosts the test system?', { ask: 'decide' })).rejects.toSatisfy(said('askOptions'));
    const { id, version } = await record('Ask Qamar to name a second clinician for the design review.');
    await api('hana').decisions.addressSponsor.mutate({ id, version, personId: OMAR, asks: 'escalate', decideBy: '2027-03-24', ask: false });
    const escalated = await read('hana', id);
    expect([escalated.ask?.asks, escalated.options.map((o) => o.id), escalated.decision.decideBy]).toEqual(['escalate', ['take_on', 'back_to_project'], '2027-03-24']);
    // Removed before it is asked: the question goes, and so do the choices code gave it.
    await api('hana').decisions.withdrawAsk.mutate({ id, version: escalated.decision.version });
    const withdrawn = await read('hana', id);
    expect([withdrawn.ask, withdrawn.options]).toEqual([null, []]);
  });

  it('refuses someone who is not the project’s sponsor, in the database', async () => {
    const { id, version } = await record('Approve the training plan.');
    await expect(api('layla').decisions.addressSponsor.mutate({ id, version, personId: DEMO.people.yousef, asks: 'approve', decideBy: null, ask: false })).rejects.toSatisfy(
      said('notSponsor'),
    );
  });
});

describe('asking it', () => {
  let id = '';

  beforeAll(async () => {
    id = (await record('Approve a third tester for the hospital integration tests.', { ask: 'approve' })).id;
  });

  it('only the project manager asks it; the co-manager’s ask is refused and changes nothing', async () => {
    const before = await read('hana', id);
    await expect(api('hana').decisions.addressSponsor.mutate({ id, version: before.decision.version, personId: OMAR, asks: 'approve', decideBy: null, ask: true })).rejects.toSatisfy(refused);
    expect((await read('hana', id)).ask?.askedAt).toBeNull();

    await api('layla').decisions.addressSponsor.mutate({ id, version: before.decision.version, personId: OMAR, asks: 'approve', decideBy: '2027-03-17', ask: true });
    const asked = await read('hana', id);
    expect(asked.ask).toMatchObject({ asks: 'approve', askedBy: 'Layla Haddad', askedByMe: false });
    expect(asked.ask?.askedAt).not.toBeNull();
    // The day it was asked, by the project's own calendar.
    expect(asked.ask?.askedOn).toBe(asked.today);
    const row = (await owner.query('select asked_by, asked_at from decision where id = $1', [id])).rows[0];
    expect(row.asked_by).toBe(DEMO.users.layla.id);
  });

  it('the sponsor reads it from then, on the decision and on their home, as theirs to answer', async () => {
    const omars = await read('omar', id);
    expect(omars.ask).toMatchObject({ asks: 'approve', askedBy: 'Layla Haddad', askedByMe: false, mine: true });
    expect(omars.canManage).toBe(false);
    expect((await api('omar').sponsor.home.query({ projectId: P })).asks.map((a) => a.id)).toContain(id);
    // Asking it shows it to the sponsor alone: Yousef, whom it does not involve, still reads nothing of it.
    await expect(read('yousef', id)).rejects.toSatisfy(refused);
  });

  it('stays as the sponsor read it, through every route and in the database', async () => {
    const page = await read('layla', id);
    const version = page.decision.version;
    await expect(
      api('layla').decisions.update.mutate({ id, version, question: 'Approve two testers instead.', context: null, decideBy: null, taskId: null, involved: [] }),
    ).rejects.toSatisfy(said('askedChanged'));
    await expect(api('layla').decisions.addressSponsor.mutate({ id, version, personId: OMAR, asks: 'escalate', decideBy: null, ask: false })).rejects.toSatisfy(said('askedChanged'));
    await expect(api('hana').decisions.withdrawAsk.mutate({ id, version })).rejects.toSatisfy(said('askedChanged'));
    await expect(api('hana').decisions.remove.mutate({ id, version })).rejects.toSatisfy(said('askedChanged'));
    await expect(api('hana').decisions.addOption.mutate({ id, version, label: 'A fourth tester', consequence: null })).rejects.toSatisfy(said('askedChanged'));
    // The project manager does not answer for the sponsor.
    await expect(
      api('layla').decisions.decide.mutate({ id, version, optionId: 'approve', reason: 'Agreed on the call.', agreedWith: [], lookBackOn: null, language: 'en' }),
    ).rejects.toSatisfy(said('askedOfSponsor'));
    // Directly in the database, as Hana through the app's own role: no change to what was asked, and no deletion.
    await asHana(async () => {
      await expect(app.query("update decision set question = 'Approve two testers instead.' where id = $1", [id])).rejects.toThrow('askedChanged');
    });
    await asHana(async () => {
      expect((await app.query('delete from decision where id = $1', [id])).rowCount).toBe(0);
    });
    expect((await read('layla', id)).decision.question).toBe('Approve a third tester for the hospital integration tests.');
  });

  it('the project manager reminds the sponsor of it once a day, and can take that back', async () => {
    const open = await read('omar', id);
    const day = (await api('omar').sponsor.home.query({ projectId: P })).today;
    const met = async () => {
      const home = (await api('omar').sponsor.home.query({ projectId: P })).asks.find((a) => a.id === id)!.remindedOn;
      const matter = (await api('omar').matters.list.query({ projectId: P })).matters.find((m) => m.kind === 'decide' && m.ask.id === id);
      const digest = (await api('omar').today.project.query({ projectId: P })).asks.find((a) => a.id === id)!.remindedOn;
      expect([matter?.kind === 'decide' && matter.ask.remindedOn, digest]).toEqual([home, home]);
      return home;
    };
    expect(await met()).toBeNull();
    for (const who of ['hana', 'yousef', 'omar'] as const) await expect(api(who).decisions.remind.mutate({ id, on: true }), who).rejects.toSatisfy(refused);
    expect(await met()).toBeNull();

    expect(await api('layla').decisions.remind.mutate({ id, on: true })).toEqual({ remindedOn: day });
    expect(await api('layla').decisions.remind.mutate({ id, on: true })).toEqual({ remindedOn: day });
    const kept = async () => (await owner.query<{ n: number }>('select cardinality(reminded_at) as n from decision where id = $1', [id])).rows[0]!.n;
    expect(await kept()).toBe(1);
    expect(await met()).toBe(day);
    expect((await read('hana', id)).ask?.remindedOn).toBe(day);
    // The question the sponsor has open is the one they answer: a reminder leaves its version alone.
    expect((await read('omar', id)).decision.version).toBe(open.decision.version);

    // An earlier reminder stays when today's is taken back, and taking back nothing changes nothing.
    await owner.query("update decision set reminded_at = array[now() - interval '2 days', now()] where id = $1", [id]);
    const before = (await api('layla').decisions.remind.mutate({ id, on: false })).remindedOn;
    expect(before! < day && before !== null).toBe(true);
    expect((await api('layla').decisions.remind.mutate({ id, on: false })).remindedOn).toBe(before);
    expect(await kept()).toBe(1);
    // Straight in the database, through the app's own role, nobody writes a reminder or reminds of a question not asked.
    await asHana(async () => {
      await expect(app.query("update decision set reminded_at = '{}' where id = $1", [id])).rejects.toThrow('permission denied');
    });
    await asHana(async () => {
      await expect(app.query('select app.remind_sponsor($1, true)', [id])).rejects.toThrow('only the project manager');
    });
    const prepared = await record('Approve a second training day.', { ask: 'approve' });
    await expect(api('layla').decisions.remind.mutate({ id: prepared.id, on: true })).rejects.toThrow();
  });

  it('what the sponsor asks back is the managers’ to answer, and is answered by whoever comments after it', async () => {
    const waits = async () => (await api('layla').matters.list.query({ projectId: P })).matters.filter((m) => m.kind === 'asked_back' || (m.kind === 'sponsor' && m.decision.decisionId === id));
    const back = async () => (await api('omar').sponsor.home.query({ projectId: P })).asks.find((a) => a.id === id)!.askedBack;
    const say = (who: Who, body: string, replyTo: string | null = null) => api(who).comments.add.mutate({ projectId: P, subjectType: 'decision', subjectId: id, replyTo, body });
    expect([await back(), await waits()]).toEqual([null, []]);
    const asked = await say('omar', 'Who at Qamar holds the specification?');
    const question = { commentId: asked.id, by: 'Omar Saleh', words: 'Who at Qamar holds the specification?', on: '2027-03-10', answered: null };
    expect(await back()).toEqual(question);
    expect(await waits()).toMatchObject([{ kind: 'asked_back', decision: { decisionId: id }, asked: question }]);
    expect((await read('layla', id)).ask?.askedBack).toEqual(question);
    const answer = await say('hana', 'Salma Rahman does.', asked.id);
    expect([(await back())?.answered, await waits()]).toEqual([{ by: 'Hana Aziz', on: '2027-03-10' }, []]);
    // Thanks is no question, and a reply that asks is one.
    await say('omar', 'Thank you.', answer.id);
    expect(await waits()).toEqual([]);
    await say('omar', 'And since when?', answer.id);
    expect((await waits()).map((m) => m.kind)).toEqual(['asked_back']);
    await say('layla', 'Since January.');
    expect(await waits()).toEqual([]);
  });

  it('the sponsor answers it with a reason of one line', async () => {
    const page = await read('omar', id);
    await api('omar').sponsor.answer.mutate({ id, version: page.decision.version, optionId: 'approve', reason: 'Yes, for four weeks.' });
    const decided = await read('layla', id);
    expect([decided.decision.status, decided.decision.chosen?.id, decided.decision.reason]).toEqual(['decided', 'approve', 'Yes, for four weeks.']);
  });

  it('the sponsor approves without a reason, and gives one for every other answer', async () => {
    const asked = async (ask: 'approve' | 'escalate' | 'decide', question: string, options: string[] = []) => {
      const made = await record(question, { ask, options });
      const { version } = (await read('layla', made.id)).decision;
      await api('layla').decisions.addressSponsor.mutate({ id: made.id, version, personId: OMAR, asks: ask, decideBy: null, ask: true });
      return { id: made.id, version: (await read('omar', made.id)).decision.version };
    };
    const approval = await asked('approve', 'Approve the move to the new training room.');
    // Refused by the server, and by the database for whoever asks it past the server.
    await expect(api('omar').sponsor.answer.mutate({ ...approval, optionId: 'decline', reason: null })).rejects.toSatisfy(said('reasonNeeded'));
    await straight('omar', async () => {
      const decline = app.query("select app.decide_decision($1, $2, 'decline', null, '{}', null, null, '{}'::jsonb, '2027-03-10')", [approval.id, approval.version]);
      await expect(decline).rejects.toThrow('a decision is made with its reason');
    });
    for (const other of [
      { ...(await asked('escalate', 'Ask Qamar for a second clinician for the pilot.')), optionId: 'take_on' },
      { ...(await asked('escalate', 'Ask Qamar to open the test clinic on Saturdays.')), optionId: 'back_to_project' },
      { ...(await asked('decide', 'Which clinic trains first?', ['Al Noor clinic', 'Al Safa clinic'])), optionId: 'o1' },
    ])
      await expect(api('omar').sponsor.answer.mutate({ ...other, reason: null }), other.optionId).rejects.toSatisfy(said('reasonNeeded'));

    await api('omar').sponsor.answer.mutate({ ...approval, optionId: 'approve', reason: null });
    const { decision } = await read('layla', approval.id);
    expect([decision.status, decision.chosen?.id, decision.reason]).toEqual(['decided', 'approve', null]);
  });
});
