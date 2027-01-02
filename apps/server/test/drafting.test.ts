/**
 * Drafting the registers on the server (docs/spaces-and-registers.md sections 8 and 15, journeys R1
 * and R3): with Deputy off, starting them composes by code the stakeholder rows and the messages of
 * our reporting and notice obligations; with Deputy on, the first draft adds the judgement, the one
 * entry that holds a number no source gives is dropped and counted ("Kept 4, dropped 1"), and code
 * fills every date from the Schedule; nothing counts until confirmed; opening the project asks Deputy
 * once for the evidence since its last run, and code alone drafts an issue for a risk that happened.
 * The demo contract is read and Deputy answers from the HAND-WRITTEN end-to-end fixtures
 * (apps/e2e/fixtures), never from a model.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FixtureProvider, type AiRequest, type AiSetup } from '@almodeer/ai';
import { createPool, DEMO } from '@almodeer/db';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { planId } from '../../../packages/db/seed/plan';
import { fixtures } from '../../e2e/fixtures';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { baseEnv, client as clientFor, code, signIn } from './helpers';

const TODAY = '2027-03-10';
const P = DEMO.project;
const PEOPLE = DEMO.people;
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
/** What each run of the registers was given, to see that a run since last time is given only newer evidence. */
const sent: string[] = [];
const provider = new FixtureProvider({
  ...fixtures,
  draft_registers: (request: AiRequest<unknown>) => {
    sent.push(request.documents);
    return fixtures.draft_registers!(request);
  },
});
let ai: AiSetup = { available: false, reason: 'off', effort: 'high' };
const deputyOn = () => (ai = { available: true, provider, effort: 'high' });

const WHO = ['layla', 'hana', 'yousef', 'omar', 'salma'] as const;
type Who = (typeof WHO)[number];
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who]);

beforeAll(async () => {
  await prepareTestDatabase();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY }), pools, { ai: () => ai });
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  // The harness's own reading of the demo is replaced by the end-to-end reading of the contract, every fact confirmed.
  await owner.query('delete from extraction_run where project_id = $1', [P]);
  await owner.query('delete from job where org_id = $1', [DEMO.org]);
  for (const who of WHO) cookies[who] = await signIn(built.app, DEMO.users[who].email);
  deputyOn();
  await api('layla').reading.start.mutate({ projectId: P });
  await built.worker.drain();
  ai = { available: false, reason: 'off', effort: 'high' };
  for (const item of await api('layla').reading.items.query({ projectId: P })) {
    if (item.reviewStatus === 'proposed') await api('layla').reading.review.mutate({ action: 'confirm', itemId: item.id, version: item.version });
  }
}, 120_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

const state = async (who: Who = 'layla') => {
  const s = await api(who).drafting.state.query({ projectId: P });
  if (!s.visible) throw new Error('hidden');
  return s;
};

describe('starting the registers', () => {
  it('is offered to the managers while the registers are empty, and to no one else', async () => {
    expect(await state('layla')).toMatchObject({ started: false, proposals: 0 });
    for (const who of ['yousef', 'omar', 'salma'] as const) expect(await api(who).drafting.state.query({ projectId: P })).toEqual({ visible: false });
    await expect(api('yousef').drafting.start.mutate({ projectId: P, language: 'en' })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
  });

  it('with Deputy off, code composes the stakeholder rows and the messages of our reporting and notice obligations, as drafts', async () => {
    const result = await api('hana').drafting.start.mutate({ projectId: P, language: 'en' });
    // Everyone on the project but Layla; 6.2, B.3 and 11.3; no quality check, because no criterion names a deliverable.
    expect(result).toEqual({ stakeholders: 10, messages: 3, checks: 0, deputy: false });
    const s = await state();
    expect(s).toMatchObject({ started: true, drafts: { stakeholder: 10, message: 3, check: 0 }, deputy: { available: false, running: false } });
    const items = await api('layla').communication.items.query({ projectId: P });
    expect(items.drafts.map((d) => [d.what, d.frequency, d.origin, d.audiencePartyId])).toEqual([
      ['Send the Client a written progress report', 'Every two weeks', 'contract', null],
      ['Report progress to the steering committee', 'Monthly', 'contract', null],
      ['Notify the Client of any personal data breach', 'Within 24 hours of becoming aware of it', 'contract', null],
    ]);
    // Starting again composes nothing twice.
    expect(await api('layla').drafting.start.mutate({ projectId: P, language: 'en' })).toEqual({ stakeholders: 0, messages: 0, checks: 0, deputy: false });
  });

  it('Deputy’s first drafts stay on offer in registers that hold something already, until a manager says no, who can take that back', async () => {
    expect((await state()).offered).toBe(false);
    deputyOn();
    // As with a risk written by hand: Deputy hasn't drafted any of it.
    expect(await state()).toMatchObject({ started: true, offered: true });
    await expect(api('yousef').drafting.refuse.mutate({ projectId: P })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    await api('layla').drafting.refuse.mutate({ projectId: P });
    await api('layla').drafting.refuse.mutate({ projectId: P });
    for (const who of ['layla', 'hana'] as const) expect((await state(who)).offered).toBe(false);
    await expect(api('hana').drafting.offerAgain.mutate({ projectId: P })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    await api('layla').drafting.offerAgain.mutate({ projectId: P });
    expect((await state('hana')).offered).toBe(true);
  });

  it('with Deputy on, the first draft adds the judgement; the assumption and the benefit with a number no source gives are dropped and counted', async () => {
    deputyOn();
    expect((await api('layla').drafting.start.mutate({ projectId: P, language: 'en' })).deputy).toBe(true);
    expect((await state()).deputy.running).toBe(true);
    await built.worker.drain();
    const s = await state();
    expect(s).toMatchObject({ offered: false, deputy: { running: false, failed: false } });
    expect(s.counts.assumption).toEqual({ kept: 4, dropped: 1 });
    expect(s.counts).toMatchObject({ risk: { kept: 5, dropped: 0 }, dependency: { kept: 1, dropped: 0 }, benefit: { kept: 2, dropped: 1 }, stakeholder: { kept: 3, dropped: 0 } });
    expect(s.drafts).toMatchObject({ risk: 5, assumption: 4, dependency: 1, benefit: 2, stakeholder: 10, message: 4 });

    // Code fills the verify-by and needed-by dates from the tasks' planned starts; Deputy gives none.
    const assumptions = await api('layla').registers.entries.query({ projectId: P, view: 'assumptions' });
    expect(assumptions.drafts.map((d) => [d.title, d.dueOn])).toEqual([
      ['The client names its sponsor and single point of contact on time.', '2027-01-10'],
      ['Test environments of the hospital information system are available when integration starts.', '2027-03-01'],
      ['Annex A, once found, matches the scope in the agreement.', null],
      ['The client supplies anonymised test data before testing starts.', '2027-06-07'],
    ]);
    const deps = await api('layla').registers.entries.query({ projectId: P, view: 'dependencies' });
    expect(deps.drafts.map((d) => [d.title, d.dueOn])).toEqual([['The client’s written approval of the hosting company.', '2027-03-15']]);
    // Deputy filled the code's drafts: ratings of other parties' people, the messages' audience and owner.
    const people = await api('layla').stakeholders.list.query({ projectId: P });
    const rated = people.drafts.filter((r) => r.influence !== null).map((r) => [r.person?.name, r.influence, r.interest]);
    expect(rated).toEqual(expect.arrayContaining([['Salma Rahman', 'high', 'high'], ['Khalid Mansour', 'medium', 'low'], ['Rami Aoun', 'medium', 'high']]));
    expect(people.drafts.filter((r) => r.ourSide && r.influence !== null)).toEqual([]);
    // A draft Deputy filled is Deputy's, with the reason Deputy gave (the hand-written ratings give none); one it left as code composed it stays code's.
    for (const r of people.drafts.filter((d) => d.influence !== null)) expect([r.person?.name, r.origin, r.why]).toEqual([r.person?.name, 'deputy', null]);
    expect(people.drafts.find((r) => r.person?.name === 'Hana Aziz')).toMatchObject({ origin: 'team', why: null });
    const items = await api('layla').communication.items.query({ projectId: P });
    const report = items.drafts.find((d) => d.what === 'Send the Client a written progress report')!;
    expect(report).toMatchObject({ owner: { name: 'Hana Aziz' }, audiencePartyName: 'Qamar Health Cluster', origin: 'deputy', why: null });
    expect(items.drafts.find((d) => d.what === 'Team stand-up')).toMatchObject({ origin: 'deputy', audienceGroup: 'Delivery team' });

    // What Deputy did keeps the counts, never the words: the assumption and the benefit dropped.
    const log = (await owner.query("select subject_type, subject_id, kept, dropped, proposal from assistant_action where task = 'draft_registers'")).rows;
    expect(log).toEqual([expect.objectContaining({ subject_type: 'project', subject_id: P, dropped: 2 })]);
    expect(JSON.stringify(log)).not.toContain('Annex A');
  });

  it('nothing counts until a manager confirms it: no one else reads a draft, and confirming the risks gives "3 risks need attention"', async () => {
    for (const who of ['yousef', 'omar', 'salma'] as const) {
      const risks = await api(who).registers.entries.query({ projectId: P, view: 'risks' });
      expect([who, risks.entries.length, risks.drafts.length]).toEqual([who, 0, 0]);
    }
    const drafts = (await api('layla').registers.entries.query({ projectId: P, view: 'risks' })).drafts;
    await api('layla').registers.confirmAll.mutate({ table: 'register_entry', rows: drafts.map((d) => ({ id: d.id, version: d.version })) });
    const risks = await api('layla').registers.entries.query({ projectId: P, view: 'risks' });
    expect(risks.entries.filter((e) => e.needsAttention).map((e) => e.title)).toEqual([
      'The testing release is planned for the wrong one of its two dates.',
      'Scope disputes because Annex A is missing.',
      'The production environment is late because hosting is not approved.',
    ]);
    expect((await api('omar').registers.entries.query({ projectId: P, view: 'risks' })).entries).toHaveLength(5);
  });
});

describe('keeping the registers current', () => {
  it('opening the project asks Deputy once for the evidence there is, and again only when new evidence arrives', async () => {
    sent.length = 0;
    expect(await api('layla').drafting.prepare.mutate({ projectId: P, language: 'en' })).toMatchObject({ asked: true });
    // Opening again while the run waits, or after it, asks nothing for the same evidence.
    expect(await api('hana').drafting.prepare.mutate({ projectId: P, language: 'en' })).toMatchObject({ asked: false });
    await built.worker.drain();
    expect(await api('hana').drafting.prepare.mutate({ projectId: P, language: 'en' })).toMatchObject({ asked: false });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toContain('The booking flow needs another round with the clinicians.');

    // The issue from Dana's check-in keeps the check-in apart; the dependency's needed-by date is its task's planned start.
    const issues = await api('layla').registers.entries.query({ projectId: P, view: 'issues' });
    expect(issues.drafts.map((d) => [d.title, d.origin, d.owner?.name])).toEqual([['The booking flow needs a further design round with the clinicians.', 'checkin', 'Dana Yassin']]);
    const deps = await api('layla').registers.entries.query({ projectId: P, view: 'dependencies' });
    expect(deps.drafts.find((d) => d.title === 'The interface specification of the hospital information system.')).toMatchObject({ dueOn: '2027-01-25' });

    // A new comment is the only evidence the next run is given.
    await api('yousef').tasks.addComment.mutate({ taskId: planId('sdd'), body: 'Section 6 is started.' });
    expect(await api('layla').drafting.prepare.mutate({ projectId: P, language: 'en' })).toMatchObject({ asked: true });
    await built.worker.drain();
    expect(sent).toHaveLength(2);
    expect(sent[1]).toContain('Section 6 is started.');
    expect(sent[1]).not.toContain('The booking flow needs another round');
    expect(sent[1]).not.toContain('Section 5, the integration design');
  });

  it('the sponsor reads the confirmed issue without its check-in or the check-in’s words', async () => {
    const issue = (await api('layla').registers.entries.query({ projectId: P, view: 'issues' })).drafts[0]!;
    await api('layla').registers.confirm.mutate({ table: 'register_entry', id: issue.id, version: issue.version });
    const seen = await api('omar').registers.entry.query({ entryId: issue.id });
    expect(seen.checkin).toBeNull();
    expect(JSON.stringify(seen)).not.toContain('another round with the clinicians');
    expect((await api('layla').registers.entry.query({ entryId: issue.id })).checkin).toMatchObject({ person: 'Dana Yassin' });
  });

  it('code alone drafts an issue for a risk that happened, linked to it, once', async () => {
    const hosting = (await api('yousef').registers.entries.query({ projectId: P, view: 'risks' })).entries.find((e) => e.owner?.id === PEOPLE.yousef)!;
    await api('yousef').registers.setStatus.mutate({ entryId: hosting.id, version: hosting.version, status: 'happened', reviewed: false, reviewOn: null, note: null });
    ai = { available: false, reason: 'off', effort: 'high' };
    expect(await api('layla').drafting.prepare.mutate({ projectId: P, language: 'en' })).toMatchObject({ drafted: 1, asked: false });
    expect(await api('layla').drafting.prepare.mutate({ projectId: P, language: 'en' })).toMatchObject({ drafted: 0 });
    const issue = (await api('layla').registers.entries.query({ projectId: P, view: 'issues' })).drafts.find((d) => d.title === hosting.title)!;
    expect(issue).toMatchObject({ origin: 'entry', owner: { id: PEOPLE.yousef } });
    const links = (await api('layla').registers.entry.query({ entryId: hosting.id })).links;
    expect(links).toEqual(expect.arrayContaining([expect.objectContaining({ relation: 'became', direction: 'to', recordId: issue.id })]));
    // Nobody else's opening drafts anything.
    expect(await api('yousef').drafting.prepare.mutate({ projectId: P, language: 'en' })).toEqual({ drafted: 0, asked: false });
  });

  it('knows after a second reading, which gives every fact another id, what was composed from the contract and which criteria are tied', async () => {
    const page = () => api('layla').registerPages.deliverables.query({ projectId: P });
    const criterion = (await page()).unattached[0]!;
    const deliverable = (await page()).deliverables[0]!;
    await api('layla').quality.add.mutate({
      projectId: P, subject: { kind: 'deliverable', factId: deliverable.factId }, criterionFactId: criterion.factId, check: 'As the clause asks',
    });
    const left = (await page()).unattached.map((c) => c.criterion);
    expect(left).not.toContain(criterion.criterion);
    deputyOn();
    await api('layla').reading.start.mutate({ projectId: P });
    await built.worker.drain();
    ai = { available: false, reason: 'off', effort: 'high' };
    const again = await page();
    expect(again.deliverables.map((d) => d.factId)).not.toContain(deliverable.factId);
    expect(again.unattached.map((c) => c.criterion)).toEqual(left);
    expect(await api('layla').drafting.start.mutate({ projectId: P, language: 'en' })).toEqual({ stakeholders: 0, messages: 0, checks: 0, deputy: false });
  });
});
