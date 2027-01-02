/**
 * What rests on a fact of the contract after a second reading puts that fact in other words (docs/living-plans.md 4.4): a date, an
 * instalment that was asked for and a check of a deliverable are found again and ask to be looked at, and none is lost or let go. The
 * contract is read with the HAND-WRITTEN end-to-end answers (apps/e2e/fixtures), never model output; the second reading changes three of them.
 */
import { afterAll, beforeAll, expect, it } from 'vitest';
import { DEMO_READING } from '../../e2e/fixtures/demo-reading';
import { message } from './helpers';
import { confirmContract, confirmProposed, fact, instalment, P, readAndConfirm, startLiving, stopLiving, type Living } from './living-setup';

let l: Living;
beforeAll(async () => {
  l = await startLiving();
  await readAndConfirm(l);
  await confirmContract(l);
}, 180_000);
afterAll(() => stopLiving(l));

type Read = Record<'payment_terms' | 'obligations' | 'deliverables', { fields: Record<string, unknown> }[]>;
/** The contract as it is read once it was changed: one fact of each list says something else. */
function changed(documents: string) {
  const read = structuredClone(DEMO_READING.extract_contract(documents)) as Read;
  const put = (list: keyof Read, words: string, fields: Record<string, unknown>) => {
    const one = read[list].find((f) => JSON.stringify(f.fields).includes(words))!;
    one.fields = { ...one.fields, ...fields };
  };
  put('payment_terms', 'End of the warranty period', { percentage: 15 });
  put('obligations', 'personal data breach', { description: 'Tell the Client of any breach of personal data', dueRule: 'Within 48 hours of becoming aware of it' });
  put('deliverables', 'Training materials', { title: 'Training materials and two recorded sessions' });
  return read;
}

const rows = async () => Object.values((await l.api('layla').dates.view.query({ projectId: P })).groups).flat();

it('what rested on a fact that the contract now puts otherwise is found again, asks to be looked at, and stays what it was', async () => {
  const breach = await fact(l, 'obligation', 'personal data breach');
  const rule = (await confirmProposed(l, 'layla', breach.id)).id;
  const warranty = await instalment(l, 'End of the warranty period');
  const asked = await l.api('layla').payments.fromEvent.mutate({ projectId: P, payFactId: warranty.id, on: '2027-03-01', note: 'The warranty period ended.' });
  if (!asked.ok) throw new Error(asked.problem);
  const materials = await fact(l, 'deliverable', 'Training materials');
  const check = await l.api('layla').quality.add.mutate({ projectId: P, subject: { kind: 'deliverable', factId: materials.id }, check: 'Each session is there in both languages.', criterionFactId: null });
  /** Whether the check is still that of the deliverable, which the database finds by its key. */
  const isOf = async (words: string) => {
    const now = await fact(l, 'deliverable', words);
    const own = (await l.api('layla').quality.checks.query({ projectId: P })).checks.find((c) => c.id === check.id)!;
    return (await l.owner.query<{ key: string }>('select key from app.confirmed_facts($1) where id = $2', [P, now.id])).rows[0]!.key === own.subjectKey.replace(/^deliverable:/, '');
  };
  expect(await isOf('Training materials')).toBe(true);

  l.answering.set('extract_contract', (r) => changed(r.documents));
  // The reading after that finds the same again, and hands on what the first one gave.
  for (const reading of ['second', 'third']) {
    await readAndConfirm(l);
    const row = (await rows()).find((r) => r.rule?.id === rule)!;
    expect([row.linkState, row.needs], reading).toEqual(['changed', null]);
    const now = await fact(l, 'payment_term', '"trigger": "End of the warranty period"');
    expect(now.fields.percentage).toBe(15);
    const request = await l.api('layla').outgoing.get.query({ projectId: P, id: asked.id });
    expect(request.view === 'manager' && request.sources.map((s) => s.state), reading).toEqual(['changed', 'current']);
    // It was asked for already, by whatever share the contract gives it now.
    await expect(l.api('layla').payments.fromEvent.mutate({ projectId: P, payFactId: now.id, on: '2027-03-01', note: 'Again.' }), reading).rejects.toSatisfy((e) => message(e) === 'instalmentClaimed');
    expect(await isOf('two recorded sessions'), reading).toBe(true);
  }
  // Nothing else of the contract is taken for something it isn't.
  expect((await l.owner.query('select count(*)::int as n from contract_item where project_id = $1 and known_as is not null and run_id = (select id from extraction_run where project_id = $1 order by finished_at desc limit 1)', [P])).rows[0].n).toBe(3);
});
