/**
 * What was settled in the contract (docs/ui/pages/roles.md section 17): a point that has no answer yet stays open under its own
 * question with what was said, and a settled one is opened again with everything its answer settled. The demo project as the
 * matters' tests read it (matters-setup.ts).
 */
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createDb, createPool, DEMO, withContext } from '@almodeer/db';
import { queueReading } from '../src/reading/shared';
import { baseEnv } from './helpers';
import { playedMatters, refusal, type Person, type PlayedMatters } from './matters-setup';

const P = DEMO.project;
let p: PlayedMatters;
beforeAll(async () => {
  p = await playedMatters();
}, 120_000);
afterAll(() => p?.close());

const layla = () => p.api('layla');
const questions = async () => (await layla().matters.questions.query({ projectId: P })).questions;
type Question = Awaited<ReturnType<typeof questions>>[number];
const versions = (rows: readonly { id: string; version: number }[]) => rows.map(({ id, version }) => ({ id, version }));
const answering = (q: Question, answer: string, on?: string) => ({
  projectId: P, key: q.key, answer, question: q.question && { id: q.question.id, version: q.question.version }, findings: versions(q.findings),
  dependencies: versions(q.entries.filter((e) => e.kind === 'dependency')), date: on ? { taskId: q.dated!.taskId, version: q.dated!.version, on } : null,
});
const release = async () =>
  (await p.owner.query("select deadline::text, deadline_source, alt_deadline::text, alt_deadline_source from plan_task where project_id = $1 and name = 'Release for user acceptance testing'", [P])).rows[0];
/** Each fact of a date whose day gave way to the contract's other one. */
const gaveWay = async () =>
  (await layla().reading.items.query({ projectId: P })).filter((f) => f.gaveWayTo).map((f) => [(f.fields as { date?: string; dueDate?: string }).date ?? (f.fields as { dueDate?: string }).dueDate, f.gaveWayTo]);

it('a question with no answer yet stays open under its own words, with what was said, by whom and when', async () => {
  const q = (await questions()).find((x) => x.entries.some((e) => e.kind === 'dependency'))!;
  expect(q.question!.said).toBeNull();
  const documents = async () => (await p.owner.query('select count(*)::int as n from source_document where project_id = $1', [P])).rows[0].n as number;
  const held = await documents();
  await layla().matters.answer.mutate({ ...answering(q, 'Not yet.'), open: true });
  const now = (await questions()).find((x) => x.key === q.key)!;
  expect(now.question).toEqual({ ...q.question!, version: q.question!.version + 1, said: { words: 'Not yet.', by: 'Layla Haddad', on: '2027-03-10' } });
  // Everything that rests on it is as it was, and "Not yet" is no source for the next reading.
  expect({ ...now, question: null }).toEqual({ ...q, question: null });
  expect(await documents()).toBe(held);

  await layla().matters.answer.mutate(answering(now, 'Yes.'));
  expect((await questions()).some((x) => x.key === q.key)).toBe(false);
  expect((await layla().reading.questions.query({ projectId: P })).find((x) => x.id === q.question!.id)).toMatchObject({ status: 'answered', answer: 'Yes.', answeredBy: 'Layla Haddad', answeredOn: '2027-03-10' });
  expect((await layla().reading.findings.query({ projectId: P })).find((f) => f.id === q.findings[0]!.id)).toMatchObject({ status: 'resolved', settledBy: 'Layla Haddad', settledOn: '2027-03-10', answeredIn: q.question!.id });
});

it('a settled point is opened again with what its answer met, and its answer stays beside it', async () => {
  const settled = (await layla().reading.questions.query({ projectId: P })).find((q) => q.status === 'answered')!;
  const met = async () => (await p.owner.query("select count(*)::int as n from register_entry where project_id = $1 and kind = 'dependency' and status = 'met'", [P])).rows[0].n as number;
  expect(await met()).toBeGreaterThan(0);
  const again = { projectId: P, of: 'question' as const, id: settled.id, version: settled.version };
  for (const who of ['yousef', 'omar', 'salma', 'rami', 'faris'] as Person[]) expect([who, await refusal(p.api(who).matters.openAgain.mutate(again))]).toEqual([who, 'FORBIDDEN notAllowed']);
  await layla().matters.openAgain.mutate(again);
  expect(await met()).toBe(0);
  const open = (await questions()).find((q) => q.question?.id === settled.id)!;
  expect([open.question!.said, open.findings.length]).toEqual([{ words: 'Yes.', by: 'Layla Haddad', on: '2027-03-10' }, 1]);
  expect(await refusal(layla().matters.openAgain.mutate(again))).toMatch(/^CONFLICT/);
});

it('the date that gave way says which holds, and opening the point again gives the work both', async () => {
  const both = await release();
  expect(both).toMatchObject({ deadline: '2027-06-15', alt_deadline: '2027-06-22' });
  const promised = async () => (await layla().contractPage.view.query({ projectId: P })).undated.filter((u) => u.label.startsWith('Release for user acceptance testing')).map((u) => [u.on, u.gaveWayTo]);
  const before = await promised();
  const dated = async () => (await questions()).find((q) => q.dated)!;
  const first = await dated();
  await layla().matters.answer.mutate(answering(first, '22 June 2027 (Annex B, B.2)', '2027-06-22'));
  expect(await release()).toMatchObject({ deadline: '2027-06-22', alt_deadline: null });
  const to = { on: '2027-06-22', answeredOn: '2027-03-10' };
  expect(await gaveWay()).toEqual([['2027-06-15', to]]);
  // Nothing offers the day that gave way.
  expect(await promised()).toEqual(before.map(() => ['2027-06-22', to]));

  const questionOf = async () => (await layla().reading.questions.query({ projectId: P })).find((q) => q.answer?.startsWith('22 June'));
  const findingOf = async () => (await layla().reading.findings.query({ projectId: P })).find((f) => f.note?.startsWith('22 June'))!;
  const asked = await questionOf();
  const row = asked ?? (await findingOf());
  await layla().matters.openAgain.mutate({ projectId: P, of: asked ? 'question' : 'finding', id: row.id, version: row.version });
  expect(await release()).toMatchObject({ deadline: '2027-06-15', deadline_source: both.deadline_source, alt_deadline: '2027-06-22' });
  expect([await gaveWay(), await promised()]).toEqual([[], before]);

  // Changed to the other one, it is the annex's date that gives way.
  await layla().matters.answer.mutate(answering(await dated(), '15 June 2027 (Clause 4.3)', '2027-06-15'));
  expect(await release()).toMatchObject({ deadline: '2027-06-15', deadline_source: both.deadline_source, alt_deadline: null });
  expect(await gaveWay()).toEqual([['2027-06-22', { on: '2027-06-15', answeredOn: '2027-03-10' }]]);
});

it('the next reading is of the answers that stand, and of none that was changed', async () => {
  const pool = createPool(baseEnv.DATABASE_URL);
  try {
    const queued = await withContext(createDb(pool), { orgId: DEMO.org, userId: DEMO.users.layla.id }, (tx) => queueReading(tx, DEMO.org, P));
    const read = (await p.owner.query("select d.id from extraction_run r join source_document d on d.id = any(r.document_ids) where r.id = $1 and d.kind = 'answer'", [(queued as { runId: string }).runId])).rows.map((r) => r.id as string);
    const stand = (await p.owner.query("select answer_document_id as id from question where project_id = $1 and status = 'answered'", [P])).rows.map((r) => r.id as string);
    const all = (await p.owner.query("select id from source_document where project_id = $1 and kind = 'answer'", [P])).rows.length;
    expect(read.sort()).toEqual(stand.sort());
    expect(all).toBeGreaterThan(stand.length);
  } finally {
    await pool.end();
  }
});
