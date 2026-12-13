/**
 * The stand-up and the sprint review on Wadi Ghaim refill app (docs/delivery-and-agile.md sections
 * 10.1, 10.2, 13.4 and 20; section 1.1, items 12 and 13): Lina Farouk answers on Lina's own Today,
 * Yousef Karim records Tariq Habib's and Sami Odeh's answers as told, Sami's with an item stuck; the
 * summary reads "3 of 4 answers are in. 1 answer is still to come. 1 item is stuck." and no response
 * of it, for any role, holds the name or id of the one who has not answered. The sponsor, the client's
 * representative and observers read no answer. On 11 March Yousef records Sprint 4's review: Reem
 * Khatib accepts two items and returns one with its reason, and a line of feedback becomes a backlog
 * item and another a client request.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, createPool, DEMO } from '@almodeer/db';
import { reviewSentenceText, standupSummaryText } from '@almodeer/i18n';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { playCeremonies, type Call } from '../../e2e/fixtures/wadi-ghaim-ceremonies';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { recordSeededStatus } from '../src/status/seed';
import { playWadiGhaim, type WadiGhaimIds } from './fixtures/wadi-ghaim';
import { baseEnv, client as clientFor, code, message, signIn } from './helpers';

const env = loadEnv({ ...baseEnv, ALMODEER_TODAY: '2027-03-10' });
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
type Who = 'layla' | 'hana' | 'yousef' | 'omar' | 'lina' | 'reem' | 'salma';
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who]);
let wg: WadiGhaimIds;

function caller(who: Who): Call {
  return async <T>(procedure: string, input: unknown, kind: 'query' | 'mutation') => {
    const [space, name] = procedure.split('.') as [string, string];
    const node = (api(who) as unknown as Record<string, Record<string, { query: (i: unknown) => Promise<T>; mutate: (i: unknown) => Promise<T> }>>)[space]![name]!;
    return kind === 'query' ? node.query(input) : node.mutate(input);
  };
}

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await recordSeededStatus(roleUrl('owner', TEST_DB));
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  wg = await playWadiGhaim({ db: createDb(pools.app), owner: (text, params) => owner.query(text, params) }, 'demo');
  built = createApp(env, pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  for (const who of ['layla', 'hana', 'yousef', 'omar', 'lina', 'reem', 'salma'] as const) cookies[who] = await signIn(built.app, DEMO.users[who].email);
  await playCeremonies({ projectId: wg.project, as: (who) => caller(who), day: (on) => (env.ALMODEER_TODAY = on) });
  env.ALMODEER_TODAY = '2027-03-10';
}, 300_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

const P = () => ({ projectId: wg.project });
const DANA_WORDS = ['Dana Yassin', 'Dana'];

describe('the stand-up of 10 March 2027', () => {
  it('shows Lina’s own card, with Lina’s items in Sprint 4', async () => {
    const mine = await api('lina').standup.mine.query(P());
    expect(mine).toMatchObject({ today: '2027-03-10', sprint: { number: 4, daysToGo: 2 }, answer: null });
    expect(mine!.items.map((i) => [i.name, i.done])).toEqual([['The refill list shows expired prescriptions', true]]);
    expect(await api('omar').standup.mine.query(P())).toBeNull();
  });

  it('reads 3 of 4 once Lina answers and Yousef records Tariq’s and Sami’s, Sami’s stuck, naming nobody who has not answered', async () => {
    const mine = (await api('lina').standup.mine.query(P()))!;
    await api('lina').standup.answer.mutate({ ...P(), sprintId: mine.sprint.id, personId: null, todayLine: 'Checking the expired prescriptions fix on older phones.', stuck: [] });
    const team = await api('yousef').standup.team.query(P());
    const person = (name: string) => team.people.find((p) => p.name === name)!;
    const tariq = person('Tariq Habib');
    const sami = person('Sami Odeh');
    const hours = sami.items.find((i) => i.name === 'Show each branch’s opening hours')!;
    await api('yousef').commitments.checkIn.mutate({ ...P(), taskId: hours.id, personId: sami.id, confidence: 'at_risk' });
    await api('yousef').standup.answer.mutate({ ...P(), sprintId: team.sprint!.id, personId: tariq.id, todayLine: 'Finishing the branch choice on the map.', stuck: [] });
    const told = await api('yousef').standup.answer.mutate({ ...P(), sprintId: team.sprint!.id, personId: sami.id, todayLine: null, stuck: [{ taskId: hours.id, line: 'Waiting for the branch hours from Wadi Ghaim.' }] });
    expect(told).toMatchObject({ stuck: 1, teamLead: 'Yousef Karim' });
    for (const who of ['yousef', 'layla', 'hana', 'lina'] as const) {
      const summary = await api(who).standup.summary.query(P());
      expect(standupSummaryText('en', summary.summary)).toBe('3 of 4 answers are in. 1 answer is still to come. 1 item is stuck.');
      const said = JSON.stringify(summary);
      for (const name of DANA_WORDS) expect(said, who).not.toContain(name);
      expect(said).not.toContain(person('Dana Yassin').id);
      expect(summary.answers[0]).toMatchObject({ name: 'Sami Odeh', asTold: 'Yousef Karim', stuck: [{ item: 'Show each branch’s opening hours', line: 'Waiting for the branch hours from Wadi Ghaim.' }] });
      expect(summary.answers.find((a) => a.name === 'Lina Farouk')!.asTold).toBeNull();
    }
    expect(standupSummaryText('ar', (await api('yousef').standup.summary.query(P())).summary)).toBe('وصلت 3 من أصل 4 إجابات. لم تصل بعد: إجابة واحدة. متعثّر: بند واحد.');
  });

  it('never replaces a person’s own answer with one recorded for them', async () => {
    const team = await api('yousef').standup.team.query(P());
    const lina = team.people.find((p) => p.name === 'Lina Farouk')!;
    await expect(api('yousef').standup.answer.mutate({ ...P(), sprintId: team.sprint!.id, personId: lina.id, todayLine: 'Other words', stuck: [] })).rejects.toSatisfy((e) => message(e) === 'answeredByThem');
  });

  it('reads All 4 answers once Dana’s is recorded', async () => {
    const team = await api('yousef').standup.team.query(P());
    const dana = team.people.find((p) => p.name === 'Dana Yassin')!;
    await api('yousef').standup.answer.mutate({ ...P(), sprintId: team.sprint!.id, personId: dana.id, todayLine: null, stuck: [] });
    expect(standupSummaryText('en', (await api('yousef').standup.summary.query(P())).summary)).toBe('All 4 answers are in. 1 item is stuck.');
  });

  it('gives the sponsor, the client’s representative and anyone outside the team no answer, and no team list', async () => {
    for (const who of ['omar', 'reem', 'salma'] as const) {
      await expect(api(who).standup.summary.query(P())).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN' || code(e) === 'NOT_FOUND');
      await expect(api(who).standup.team.query(P())).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN' || code(e) === 'NOT_FOUND');
    }
    const today = await api('omar').sprintMoments.today.query(P());
    expect(today.cards.map((c) => c.kind)).not.toEqual(expect.arrayContaining(['standup', 'standup_summary']));
    expect(JSON.stringify(today)).not.toContain('Waiting for the branch hours');
    const omarSince = await api('omar').since.list.query({ ...P(), space: 'sponsor_home' });
    expect(JSON.stringify(omarSince)).not.toContain('Waiting for the branch hours');
  });

  it('shows Yousef, the team lead, the summary card, and each person with an item their own card until they answer', async () => {
    const yousef = await api('yousef').sprintMoments.today.query(P());
    expect(yousef.cards).toEqual(expect.arrayContaining([{ kind: 'standup_summary', asked: 4, answered: 4, stuck: 1 }]));
    expect((await api('lina').sprintMoments.today.query(P())).cards.map((c) => c.kind)).not.toContain('standup');
  });

  it('makes the stuck item an issue: a draft when the team lead makes it, confirmed when a manager does', async () => {
    const summary = await api('yousef').standup.summary.query(P());
    const sami = summary.answers.find((a) => a.name === 'Sami Odeh')!;
    const draft = await api('yousef').standup.stuckToIssue.mutate({ ...P(), answerId: sami.id, taskId: sami.stuck[0]!.taskId, title: 'Show each branch’s opening hours is held up' });
    expect(draft.confirmed).toBe(false);
    const state = (await owner.query('select state, title, owner_person_id from register_entry where id = $1', [draft.entryId])).rows[0];
    expect(state).toEqual({ state: 'draft', title: 'Show each branch’s opening hours is held up', owner_person_id: wg.people.yousef });
    const made = await api('layla').standup.stuckToIssue.mutate({ ...P(), answerId: sami.id, taskId: sami.stuck[0]!.taskId, title: 'Branch hours are held up' });
    expect(made.confirmed).toBe(true);
    await expect(api('lina').standup.stuckToIssue.mutate({ ...P(), answerId: sami.id, taskId: sami.stuck[0]!.taskId, title: 'Mine' })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
  });
});

describe('Sprint 4’s review, on 11 March 2027', () => {
  it('is not offered before the sprint’s last day', async () => {
    env.ALMODEER_TODAY = '2027-03-10';
    const review = await api('yousef').sprintReview.get.query({ ...P(), number: 4 });
    expect(review.sprint.offered).toBe(false);
    await expect(api('yousef').sprintReview.save.mutate({ ...P(), sprintId: review.sprint.id, heldOn: '2027-03-10', people: [], nextLine: null, version: null })).rejects.toSatisfy((e) => message(e) === 'notYet');
  });

  it('records who took part, Reem’s answers and the feedback, and reads its sentence', async () => {
    env.ALMODEER_TODAY = '2027-03-11';
    const page = await api('yousef').sprintReview.get.query({ ...P(), number: 4 });
    const person = (name: string) => page.people.find((p) => p.name === name)!.id;
    const saved = await api('yousef').sprintReview.save.mutate({ ...P(), sprintId: page.sprint.id, heldOn: '2027-03-11', people: ['Layla Haddad', 'Yousef Karim', 'Reem Khatib'].map(person), nextLine: 'Payment by card comes next.', version: null });
    const item = (name: string) => page.done.find((d) => d.name === name)!.id;
    expect(page.done.map((d) => d.name)).toEqual(['Reorder a refill from the prescription history', 'See when a refill is ready', 'Pay on pick-up or online', 'The refill list shows expired prescriptions']);
    await api('reem').sprintReview.answer.mutate({ ...P(), taskId: item('See when a refill is ready'), outcome: 'accepted', reason: null });
    await api('reem').sprintReview.answer.mutate({ ...P(), taskId: item('The refill list shows expired prescriptions'), outcome: 'accepted', reason: null });
    await api('reem').sprintReview.answer.mutate({ ...P(), taskId: item('Pay on pick-up or online'), outcome: 'returned', reason: 'The card payment step is missing.' });
    await expect(api('lina').sprintReview.answer.mutate({ ...P(), taskId: item('Reorder a refill from the prescription history'), outcome: 'accepted', reason: null })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    const after = await api('layla').sprintReview.get.query({ ...P(), number: 4 });
    expect(after.review).toMatchObject({ heldOn: '2027-03-11', nextLine: 'Payment by card comes next.', recordedBy: 'Yousef Karim', version: saved.version });
    expect(after.done.find((d) => d.name === 'Pay on pick-up or online')).toMatchObject({ open: false, answer: { outcome: 'returned', reason: 'The card payment step is missing.' } });
    expect(reviewSentenceText('en', { ...after.figures, unit: after.unit })).toBe('Sprint 4: 10 of 21 points done; 2 items accepted, 1 item returned.');
    // Feedback: one line becomes a story at the foot of the backlog, another a request from Wadi Ghaim Pharmacies.
    const a = await api('yousef').sprintReview.addFeedback.mutate({ ...P(), reviewId: saved.id, line: 'Show the pharmacist’s name beside each answer.', fromPersonId: person('Reem Khatib') });
    const b = await api('yousef').sprintReview.addFeedback.mutate({ ...P(), reviewId: saved.id, line: 'Let patients pay at the counter with a code.', fromPersonId: null });
    const story = await api('yousef').sprintReview.feedbackToBacklog.mutate({ ...P(), feedbackId: a.id });
    expect((await owner.query('select kind, name, sprint_id from plan_task where id = $1', [story.taskId])).rows[0]).toEqual({ kind: 'story', name: 'Show the pharmacist’s name beside each answer.', sprint_id: null });
    await expect(api('yousef').sprintReview.feedbackToRequest.mutate({ ...P(), feedbackId: b.id, partyId: wg.partyClient })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    const request = await api('layla').sprintReview.feedbackToRequest.mutate({ ...P(), feedbackId: b.id, partyId: wg.partyClient });
    expect((await owner.query('select origin, request, received_on::text from change_request where id = $1', [request.changeId])).rows[0]).toEqual({ origin: 'client', request: 'Let patients pay at the counter with a code.', received_on: '2027-03-11' });
    const feedback = (await api('omar').sprintReview.get.query({ ...P(), number: 4 })).feedback.map((f) => f.became);
    expect(feedback).toEqual(['item', 'request']);
  });

  it('is read by the sponsor, and refused to the client’s representatives, who read what reaches them in an approved report', async () => {
    expect((await api('omar').sprintReview.get.query({ ...P(), number: 4 })).can).toEqual({ record: false, answer: false, recordAnswer: false, toBacklog: false, toRequest: false });
    for (const who of ['reem', 'salma'] as const) await expect(api(who).sprintReview.get.query({ ...P(), number: 4 })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN' || code(e) === 'NOT_FOUND');
  });

  it('records the client’s product owner’s answer said in the review, never as Reem’s own tap', async () => {
    const page = await api('layla').sprintReview.get.query({ ...P(), number: 4 });
    const reorder = page.done.find((d) => d.name === 'Reorder a refill from the prescription history')!;
    await api('layla').sprintReview.recordAnswer.mutate({ ...P(), taskId: reorder.id, outcome: 'accepted', reason: null, evidence: 'said_in_review', note: 'Said in the room.', reviewId: page.review!.id });
    const after = await api('layla').sprintReview.get.query({ ...P(), number: 4 });
    expect(after.done.find((d) => d.id === reorder.id)!.answer).toMatchObject({ outcome: 'accepted', evidence: 'said_in_review', recordedBy: 'Layla Haddad' });
    await expect(api('yousef').sprintReview.recordAnswer.mutate({ ...P(), taskId: reorder.id, outcome: 'returned', reason: 'No', evidence: 'email', note: null, reviewId: null })).rejects.toThrow();
  });
});
