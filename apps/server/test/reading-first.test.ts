/**
 * The first minutes of a contract (docs/delivery-and-agile.md section 4.2): the dates it writes are there before Deputy has
 * read it, and where there is no Deputy; the facts are there as soon as they are found; and a reading that stops keeps them.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AiError, type AiRequest, type AiResponse, type AiSetup } from '@almodeer/ai';
import { createPool, DEMO } from '@almodeer/db';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { DEMO_ANSWERS, FixtureProvider } from './fixture-provider';
import { baseEnv, client as clientFor, code, message, signIn as signInTo } from './helpers';

let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
let ai: AiSetup = { available: false, reason: 'no_key', effort: 'high' };
let layla: string;

const P = { projectId: DEMO.project };
const api = (cookie = layla) => clientFor(built.app, cookie);

/** The fixture, with what happens as each step is asked for. */
class Stepped extends FixtureProvider {
  before: Partial<Record<string, () => Promise<void> | void>> = {};
  override async complete<T>(request: AiRequest<T>): Promise<AiResponse<T>> {
    await this.before[request.task]?.();
    return super.complete(request);
  }
}
const deputy = new Stepped(DEMO_ANSWERS);
const refuses = (error: string) => () => {
  throw new AiError('refused', error);
};

/** What a person decided, as the audit trail holds it. */
const audited = async () =>
  (await owner.query<{ action: string }>("select action from audit_event where project_id = $1 and action like 'contract_item.%' order by at, cmin::text::bigint", [DEMO.project])).rows.map((r) => r.action);

beforeAll(async () => {
  await prepareTestDatabase();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv(baseEnv), pools, { ai: () => ai });
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await owner.query('delete from extraction_run where project_id = $1', [DEMO.project]);
  await owner.query('delete from job where org_id = $1', [DEMO.org]);
  await owner.query("delete from audit_event where project_id = $1 and action like 'contract_item.%'", [DEMO.project]);
  layla = await signInTo(built.app, DEMO.users.layla.email);
}, 60_000);

afterAll(async () => {
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

describe('a contract nobody has read', () => {
  it('gives each of its dates with its sentence and clause, in the order they come', async () => {
    const { days, hijri } = await api().reading.written.query(P);
    expect(days.map((d) => d.on)).toEqual(['2026-12-01', '2027-01-10', '2027-01-17', '2027-03-07', '2027-04-30', '2027-05-15', '2027-06-15', '2027-06-22', '2027-08-03', '2027-08-31']);
    expect(hijri).toEqual([]);
    const kickOff = days.find((d) => d.on === '2027-01-17')!;
    expect(kickOff.places).toHaveLength(1);
    expect(kickOff.places[0]).toMatchObject({ clauseRef: 'B.1', sentence: 'M1 Project kick-off: 17 January 2027.', language: 'en' });
    expect(kickOff.places[0]!.sentence.slice(...kickOff.places[0]!.day)).toBe('17 January 2027');
    // Written in the contract and in its annex: the contract's own words first.
    expect(days.at(-1)!.places.map((p) => p.clauseRef)).toEqual(['4.4', 'B.2']);
    expect((await api().reading.state.query(P)).counts).toBeNull();
  });

  it('is the managers’ own', async () => {
    const team = await signInTo(built.app, DEMO.users.yousef.email);
    const guest = await signInTo(built.app, DEMO.users.rami.email);
    for (const who of [team, guest]) {
      await expect(api(who).reading.written.query(P)).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
      const passageId = (await api().reading.written.query(P)).days[0]!.places[0]!.passageId;
      await expect(api(who).reading.keepDate.mutate({ ...P, passageId, on: '2026-12-01', as: 'none', name: '' })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    }
  });

  it('has its dates kept as facts, checked by whoever kept them, without Deputy', async () => {
    const day = async (on: string) => (await api().reading.written.query(P)).days.find((d) => d.on === on)!;
    const at = async (on: string) => ({ ...P, on, passageId: (await day(on)).places[0]!.passageId });
    await api().reading.keepDate.mutate({ ...(await at('2027-06-15')), as: 'delivery', name: 'Release for user acceptance testing' });
    await api().reading.keepDate.mutate({ ...(await at('2027-05-15')), as: 'owed', name: 'Have the production environment ready', owedBy: 'other' });
    await api().reading.keepDate.mutate({ ...(await at('2026-12-01')), as: 'none', name: '' });
    expect([(await day('2027-06-15')).said, (await day('2027-05-15')).said, (await day('2026-12-01')).said, (await day('2027-01-17')).said]).toEqual(['kept', 'kept', 'left', null]);

    const items = await api().reading.items.query(P);
    const release = items.find((i) => i.kind === 'deliverable')!;
    expect(release).toMatchObject({ origin: 'manual', reviewStatus: 'confirmed', fields: { title: 'Release for user acceptance testing', dueDate: '2027-06-15' } });
    const quote = release.citations[0]!;
    expect(quote).toMatchObject({ clauseRef: '4.3', quote: 'The release for user acceptance testing is due on 15 June 2027.' });
    expect(quote.passageText.slice(quote.start, quote.end)).toBe(quote.quote);
    expect(items.find((i) => i.kind === 'obligation')).toMatchObject({ fields: { owedBy: 'other', dueRule: '15 May 2027' }, reviewStatus: 'confirmed' });
    expect(items.find((i) => i.kind === 'milestone')).toMatchObject({ reviewStatus: 'rejected', rejectionReason: 'not_relevant' });
    expect((await api().reading.state.query(P)).counts).toMatchObject({ proposed: 0, confirmed: 2, rejected: 1 });
    expect(await audited()).toEqual(['contract_item.add', 'contract_item.add', 'contract_item.add']);
  });

  it('has each date that was kept among the contract’s dates, with nothing left to ask of it', async () => {
    const page = await api().contractPage.view.query(P);
    expect(page.undated).toEqual([]);
    const on = Object.values((await api().dates.view.query(P)).groups)
      .flat()
      .map((r) => [r.label, r.occurrence?.on]);
    expect(on).toEqual(expect.arrayContaining([['Release for user acceptance testing', '2027-06-15'], ['Have the production environment ready', '2027-05-15']]));
  });

  it('keeps a date once, under a name, and only one that the contract writes', async () => {
    const { days } = await api().reading.written.query(P);
    const kept = days.find((d) => d.on === '2027-06-15')!.places[0]!.passageId;
    const free = days.find((d) => d.on === '2027-01-17')!.places[0]!.passageId;
    await expect(api().reading.keepDate.mutate({ ...P, passageId: kept, on: '2027-06-15', as: 'none', name: '' })).rejects.toSatisfy((e) => message(e) === 'changedElsewhere');
    await expect(api().reading.keepDate.mutate({ ...P, passageId: free, on: '2027-01-17', as: 'milestone', name: ' ' })).rejects.toSatisfy((e) => message(e) === 'invalidFields');
    await expect(api().reading.keepDate.mutate({ ...P, passageId: free, on: '2027-01-17', as: 'owed', name: 'Kick-off' })).rejects.toSatisfy((e) => message(e) === 'invalidFields');
    await expect(api().reading.keepDate.mutate({ ...P, passageId: free, on: '2027-01-18', as: 'milestone', name: 'Kick-off' })).rejects.toSatisfy((e) => message(e) === 'notFound');
  });
});

describe('the first reading', () => {
  const milestone = async () => (await api().reading.items.query(P)).find((i) => i.kind === 'milestone' && i.origin !== 'manual')!;

  it('shows its facts while it goes on, and takes decisions on them', async () => {
    ai = { available: true, provider: deputy, effort: 'high' };
    let during: { step: string | undefined; facts: number; date: string | null | undefined } | null = null;
    deputy.before = {
      find_issues: async () => {
        const state = await api().reading.state.query(P);
        const m4 = await milestone();
        during = { step: state.run?.step, facts: (await api().reading.items.query(P)).filter((i) => i.origin !== 'manual').length, date: (m4.fields as { date: string }).date };
        await api().reading.review.mutate({ action: 'confirm', itemId: m4.id, version: m4.version });
      },
      // Deputy stops for good here: the facts are stored, and nothing was looked for in them.
      ask_questions: refuses('no'),
    };
    await api().reading.start.mutate(P);
    await built.worker.drain();
    expect(during).toEqual({ step: 'issues', facts: 4, date: '2027-06-22' });
    // It is in the trail, as every decision is, though the reading had not finished.
    expect((await audited()).at(-1)).toBe('contract_item.confirm');
  });

  it('does not ask again about a date that was kept by hand', async () => {
    const release = (await api().reading.items.query(P)).filter((i) => i.kind === 'deliverable');
    expect(release.map((i) => [i.origin, i.reviewStatus, i.rejectionReason])).toEqual([
      ['extracted', 'rejected', 'duplicate'],
      ['manual', 'confirmed', null],
    ]);
  });

  it('keeps what it found when it stops, says what it never finished, and lets the facts be checked', async () => {
    const state = await api().reading.state.query(P);
    expect(state).toMatchObject({ stopped: 'questions', run: { errorCode: 'refused', step: 'questions' }, counts: { confirmed: 3, findingsOpen: 1, questionsOpen: 0 } });
    expect((await milestone()).reviewStatus).toBe('confirmed');
    const owed = (await api().reading.items.query(P)).find((i) => i.kind === 'payment_term')!;
    await api().reading.review.mutate({ action: 'confirm', itemId: owed.id, version: owed.version });
  });

  it('goes on from there, asks for no step twice, and carries every decision without auditing it again', async () => {
    const finding = (await api().reading.findings.query(P))[0]!;
    await api().reading.setFinding.mutate({ findingId: finding.id, version: finding.version, status: 'resolved', note: 'It is 15 June.' });
    const before = await audited();
    deputy.before = {};
    deputy.calls = [];
    await api().reading.start.mutate(P);
    // Until it is done, what stands is what was found before.
    expect((await api().reading.findings.query(P))[0]).toMatchObject({ id: finding.id, status: 'resolved' });
    await built.worker.drain();
    expect(deputy.calls).toEqual(['ask_questions']);

    const state = await api().reading.state.query(P);
    expect(state).toMatchObject({ stopped: null, run: { status: 'succeeded', step: 'done', errorCode: null }, counts: { confirmed: 4, findingsOpen: 0, questionsOpen: 1 } });
    const items = await api().reading.items.query(P);
    expect(items.filter((i) => i.origin !== 'manual').map((i) => [i.kind, i.reviewStatus, i.citations.length > 0])).toEqual([
      ['deliverable', 'rejected', true],
      ['milestone', 'confirmed', true],
      ['payment_term', 'confirmed', true],
      ['obligation', 'proposed', true],
    ]);
    const after = await api().reading.findings.query(P);
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ status: 'resolved', note: 'It is 15 June.' });
    expect(after[0]!.citations.map((c) => c.clauseRef)).toEqual(['4.3', 'B.2']);
    expect(await audited()).toEqual(before);
  });

  it('a later reading that stops leaves the finished one as it stands', async () => {
    deputy.before = { find_issues: refuses('no') };
    deputy.calls = [];
    await api().reading.start.mutate(P);
    await built.worker.drain();
    expect(deputy.calls).toEqual(['extract_contract']);
    const state = await api().reading.state.query(P);
    expect(state).toMatchObject({ stopped: null, run: { status: 'failed', errorCode: 'refused' }, counts: { confirmed: 4 } });
  });
});
