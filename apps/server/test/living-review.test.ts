/**
 * What the gate 3a review asked of the contract's money and acceptance (docs/living-plans.md 6.1 to
 * 6.3): a method code worked out is worked out again, so a percentage and an amount that stop
 * agreeing go back to the project manager, who sees both figures; a request for an event is titled
 * with the project manager's note, never the reading's words; the review of a delivery ends as the
 * calendar counts it from the rule as it stands; a silent client is counted as accepted straight
 * after a new reading; approving never takes in a change the project manager has not seen; and
 * opening the project leaves a row someone changed meanwhile as they left it. Deputy's answers are
 * the HAND-WRITTEN end-to-end answers (apps/e2e/fixtures), never model output.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { addCalendarDays, type DueRule } from '@almodeer/domain';
import { planId } from '../../../packages/db/seed/plan';
import { Conn } from '../../../packages/db/test/harness';
import { message } from './helpers';
import { confirmContract, confirmJ1Rules, fact, instalment, P, readAndConfirm, startLiving, stopLiving, toInput, type J1, type Living, type Who } from './living-setup';

let l: Living;
let rules: J1;

beforeAll(async () => {
  l = await startLiving();
  await readAndConfirm(l);
  await confirmContract(l);
  rules = await confirmJ1Rules(l);
}, 180_000);

afterAll(() => stopLiving(l));

async function managerDoc(who: Who, id: string) {
  const doc = await l.api(who).outgoing.get.query({ projectId: P, id });
  if (doc.view !== 'manager') throw new Error('expected the manager’s view');
  return doc;
}

/** The amount a payment request asks for, in minor units, as the managers' list shows it. */
async function amountOf(id: string): Promise<string> {
  return (await l.api('layla').outgoing.list.query({ projectId: P, view: 'outgoing' })).find((r) => r.id === id)!.amount!.minor;
}

async function newReading(): Promise<void> {
  await l.api('layla').reading.start.mutate({ projectId: P });
  await l.built.worker.drain();
}

/** Corrects a payment term of clause 8.2 to state an amount beside its percentage. */
async function stateAmount(trigger: string, amount: number) {
  const term = await instalment(l, trigger);
  await l.api('layla').reading.review.mutate({ action: 'correct', itemId: term.id, version: term.version, fields: { ...term.fields, amount, currency: 'SAR' } });
  return instalment(l, trigger);
}

/**
 * Changes a row in a transaction of its own, as a save in another tab would, and keeps the
 * transaction open, holding the row's lock, until it is committed.
 */
async function holding(who: Who, statement: string, params: unknown[]) {
  const conn = await Conn.open('app');
  let letGo!: () => void;
  const gone = new Promise<void>((resolve) => (letGo = resolve));
  let started!: () => void;
  const ready = new Promise<void>((resolve) => (started = resolve));
  let xid = '';
  const committed = conn.commitAs(DEMO.users[who].id, DEMO.org, async (q) => {
    await q(statement, params);
    xid = String((await q('select pg_current_xact_id()::text as xid'))[0]!.xid);
    started();
    await gone;
  });
  await Promise.race([ready, committed]);
  return {
    /** Resolves once another transaction waits for this one to end. */
    async untilWaitedOn(): Promise<void> {
      for (let i = 0; i < 400; i++) {
        const n = (await l.owner.query("select count(*)::int as n from pg_locks where not granted and locktype = 'transactionid' and transactionid::text = $1", [xid])).rows[0].n;
        if (n > 0) return;
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      throw new Error('no transaction waited for this one');
    },
    async commit(): Promise<void> {
      letGo();
      await committed;
      await conn.close();
    },
  };
}

describe('a percentage and an amount', () => {
  it('a method code worked out is worked out again; the project manager’s choice, made between both figures, carries over', async () => {
    // Clause 8.2 says 10% on signature, which is SAR 480,000 of the fee; the term now states that amount too.
    const signature = await stateAmount('Signature', 480000);
    const event = await l.api('layla').payments.fromEvent.mutate({ projectId: P, payFactId: signature.id, on: '2026-12-01', note: 'The agreement was signed.' });
    if (!event.ok) throw new Error(event.problem);
    let doc = await managerDoc('layla', event.id);
    // The two agree, so there is nothing to choose and code uses the amount.
    expect([doc.method, doc.methodChoice]).toEqual(['amount', null]);

    // The stated amount is corrected to SAR 500,000: the two no longer agree, and code does not pick one.
    await stateAmount('Signature', 500000);
    expect(await l.api('hana').outgoing.composeAgain.mutate({ id: event.id, version: doc.version })).toEqual({ ok: false, problem: 'choose_method' });
    doc = await managerDoc('layla', event.id);
    expect(doc.methodChoice).toEqual({ percent: 10, percentage: '48000000', amount: '50000000', currency: 'SAR', digits: 2, chosen: null });

    // The project manager chooses the amount, the method the draft already names: it is their choice now.
    await expect(l.api('hana').outgoing.edit.mutate({ id: event.id, version: doc.version, patch: { method: 'amount' } })).rejects.toSatisfy((e) => message(e) === 'notAllowed');
    expect(await l.api('layla').outgoing.edit.mutate({ id: event.id, version: doc.version, patch: { method: 'amount' } })).toMatchObject({ ok: true });
    doc = await managerDoc('layla', event.id);
    expect(doc.methodChoice).toMatchObject({ chosen: 'amount' });
    expect(await amountOf(event.id)).toBe('50000000');
    // Composed again by the co-manager, the draft keeps the project manager's choice.
    expect(await l.api('hana').outgoing.composeAgain.mutate({ id: event.id, version: doc.version })).toMatchObject({ ok: true });
    expect(await amountOf(event.id)).toBe('50000000');
    doc = await managerDoc('layla', event.id);

    // The database approves a disagreeing term only with the figure the project manager chose,
    // and only they record that choice.
    await l.owner.query('update outgoing set method_choice = null where id = $1', [event.id]);
    await expect(l.api('layla').outgoing.approve.mutate({ id: event.id, version: doc.version })).rejects.toSatisfy((e) => message(e) === 'amountMismatch');
    const app = await Conn.open('app');
    try {
      await expect(app.as(DEMO.users.hana.id, DEMO.org, (q) => q("update outgoing set method_choice = 'amount' where id = $1", [event.id]))).rejects.toMatchObject({ code: '42501' });
    } finally {
      await app.close();
    }
    const chosen = await l.api('layla').outgoing.edit.mutate({ id: event.id, version: doc.version, patch: { method: 'amount' } });
    if (!chosen.ok) throw new Error(chosen.problem);
    expect(await l.api('layla').outgoing.approve.mutate({ id: event.id, version: chosen.version })).toMatchObject({ version: chosen.version + 1 });
  });

  it('a request for an event shows both figures to choose between, and is named by its share and what releases it, never by what the project manager noted', async () => {
    // 10% at the end of the warranty is SAR 480,000; the term now also states SAR 400,000.
    const warranty = await stateAmount('End of the warranty period', 400000);
    const input = { projectId: P, payFactId: warranty.id, on: '2027-03-01', note: 'The warranty period ended.' };
    expect(await l.api('layla').payments.fromEvent.mutate(input)).toEqual({
      ok: false,
      problem: 'choose_method',
      choice: { percent: 10, percentage: '48000000', amount: '40000000', currency: 'SAR', digits: 2 },
    });
    const event = await l.api('layla').payments.fromEvent.mutate({ ...input, method: 'percentage' });
    if (!event.ok) throw new Error(event.problem);
    const doc = await managerDoc('layla', event.id);
    expect(doc).toMatchObject({ title: '10% of the fee: End of the warranty period', kept: input.note, methodChoice: { chosen: 'percentage' } });
    expect(await amountOf(event.id)).toBe('48000000');

    // Sent and shared with every role, it reaches the team, the sponsor and the client without the note.
    const approved = await l.api('layla').outgoing.approve.mutate({ id: event.id, version: doc.version });
    await l.api('layla').outgoing.markSent.mutate({ id: event.id, version: approved.version, sentOn: '2027-03-10', share: ['team', 'sponsor', 'observer'] });
    for (const who of ['yousef', 'omar', 'salma'] as const) {
      const list = await l.api(who).outgoing.list.query({ projectId: P, view: 'sent' });
      expect(list.map((r) => r.title), who).toContain('10% of the fee: End of the warranty period');
      const shared = await l.api(who).outgoing.get.query({ projectId: P, id: event.id });
      for (const read of [list, shared]) expect(JSON.stringify(read), who).not.toContain(input.note);
    }
  });
});

describe('delivery and acceptance', () => {
  it('the review ends as the calendar counts it from the rule as it stands, and the silent client is counted as accepted from the day after', async () => {
    // Clause 7.1: ten working days from Monday 1 February 2027.
    const delivered = await l.api('hana').acceptance.deliver.mutate({ taskId: planId('training'), deliveredOn: '2027-02-01', reviewRuleId: rules['7.1'], payFactId: null });
    expect(delivered.reviewDue).toBe('2027-02-15');
    const shared = await l.api('layla').acceptance.share.mutate(delivered);
    // The project manager gives the review twenty working days.
    const view = await l.api('layla').dates.view.query({ projectId: P });
    const rule = Object.values(view.groups as Record<string, { rule?: Partial<DueRule> | null; source: string }[]>)
      .flat()
      .find((r) => r.rule?.id === rules['7.1'] && r.source === 'rule')!.rule!;
    await l.api('layla').dates.save.mutate({
      projectId: P,
      id: rules['7.1'],
      version: view.versions[rules['7.1']],
      rule: toInput(rule, { offset: { n: 20, unit: 'working_days', direction: 'after' } }),
    });
    // The task sheet shows the end the calendar shows, and saving the rule stored it for the client's list.
    expect((await l.api('layla').acceptance.forTask.query({ taskId: planId('training') })).delivery).toMatchObject({ reviewDue: '2027-03-01', reviewState: 'ended' });
    expect((await l.api('salma').acceptance.waiting.query({ projectId: P })).find((d) => d.id === delivered.id)).toMatchObject({ reviewDue: '2027-03-01' });
    // Opening the project finds nothing more to store.
    await l.api('hana').dates.prepare.mutate({ projectId: P });
    expect((await l.api('salma').acceptance.waiting.query({ projectId: P })).find((d) => d.id === delivered.id)).toMatchObject({ reviewDue: '2027-03-01' });
    // Not before the new end; from the day after it.
    await expect(l.api('layla').acceptance.countAsAccepted.mutate({ id: delivered.id, version: shared.version, deemedOn: '2027-02-20' })).rejects.toSatisfy(
      (e) => message(e) === 'reviewNotEnded',
    );
    await l.api('layla').acceptance.countAsAccepted.mutate({ id: delivered.id, version: shared.version, deemedOn: '2027-03-02' });
    expect((await l.api('layla').acceptance.forTask.query({ taskId: planId('training') })).delivery).toMatchObject({ status: 'deemed', deemedOn: '2027-03-02' });
  });

  it('counts a silent client as accepted straight after a new reading, under the clause found again', async () => {
    const delivered = await l.api('hana').acceptance.deliver.mutate({ taskId: planId('m4'), deliveredOn: '2027-01-24', reviewRuleId: rules['7.1'], payFactId: null });
    await newReading();
    // Nobody has opened the Overview or Contract dates since: the rule still names the clause's earlier id.
    const counted = await l.api('layla').acceptance.countAsAccepted.mutate({ id: delivered.id, version: delivered.version, deemedOn: addCalendarDays(delivered.reviewDue!, 1) });
    expect(counted.payment).toEqual({ ok: true, id: null });
    expect((await l.api('layla').acceptance.forTask.query({ taskId: planId('m4') })).delivery).toMatchObject({ status: 'deemed' });
  });
});

describe('approving and opening the project', () => {
  it('approving never takes in a change the project manager has not seen', async () => {
    const pay = await instalment(l, 'Acceptance of the solution design document');
    const m2 = await l.api('hana').acceptance.deliver.mutate({ taskId: planId('m2'), deliveredOn: '2027-03-01', reviewRuleId: null, payFactId: pay.id });
    const accepted = await l.api('hana').acceptance.record.mutate({ id: m2.id, version: m2.version, answer: { kind: 'accepted', on: '2027-03-04', evidence: 'email', note: null } });
    if (!accepted.payment?.ok || !accepted.payment.id) throw new Error('expected a payment request');
    const id = accepted.payment.id;
    const seen = await managerDoc('layla', id);
    // A new reading gives the facts new ids, and "About the contract" no longer says the fee excludes VAT.
    await newReading();
    const setup = (await l.api('layla').contract.setup.query({ projectId: P })).setup!;
    await confirmContract(l, 'not_stated', setup.version);
    // What the project manager saw says the fee excludes VAT: it is not approved as anything else.
    await expect(l.api('layla').outgoing.approve.mutate({ id, version: seen.version })).rejects.toSatisfy((e) => message(e) === 'amountMismatch');
    const stored = (await l.owner.query("select content->'vat'->>'basis' as vat, version, status from outgoing where id = $1", [id])).rows[0];
    expect(stored).toEqual({ vat: 'excluded', version: seen.version, status: 'draft' });
    // Composed again, it is a new version for the project manager to review and approve.
    expect(await l.api('hana').outgoing.composeAgain.mutate({ id, version: seen.version })).toMatchObject({ ok: true });
    const again = await managerDoc('layla', id);
    expect(again.version).toBeGreaterThan(seen.version);
    await l.api('layla').outgoing.approve.mutate({ id, version: again.version });
    expect((await l.owner.query("select content->'vat'->>'basis' as vat, status from outgoing where id = $1", [id])).rows[0]).toEqual({ vat: 'not_stated', status: 'approved' });
  });

  it('opening the project leaves a rule or a draft someone changed meanwhile as they left it', async () => {
    const pay = await instalment(l, 'Acceptance of the release for user acceptance testing');
    const m3 = await l.api('hana').acceptance.deliver.mutate({ taskId: planId('m3'), deliveredOn: '2027-03-01', reviewRuleId: null, payFactId: pay.id });
    const accepted = await l.api('hana').acceptance.record.mutate({ id: m3.id, version: m3.version, answer: { kind: 'accepted', on: '2027-03-04', evidence: 'email', note: null } });
    if (!accepted.payment?.ok || !accepted.payment.id) throw new Error('expected a payment request');
    const draft = accepted.payment.id;
    await newReading();
    // Clause 5.1's rule counts from the Start Date. In another tab it is moved to count from its own
    // obligation, and the draft gets a note; neither is committed yet when the project is opened.
    const before = (await l.owner.query('select anchor, anchor_fact_key, fact_fact_key from due_rule where id = $1', [rules['5.1']])).rows[0];
    expect(before.anchor).toBe('fact');
    expect(before.anchor_fact_key).not.toBe(before.fact_fact_key);
    const sponsor = (await fact(l, 'obligation', 'Name a project sponsor')).id;
    const rule = await holding(
      'hana',
      `update due_rule set anchor_fact_id = $1, anchor_fact_key = fact_fact_key, anchor_fact_hash = fact_fact_hash, anchor_fact_label = fact_fact_label,
         updated_at = now(), version = version + 1 where id = $2`,
      [sponsor, rules['5.1']],
    );
    const note = await holding(
      'hana',
      `update outgoing set content = jsonb_set(content, '{note}', '"Agreed with the client by phone."'), updated_at = now(), version = version + 1 where id = $1`,
      [draft],
    );
    const opening = l.api('layla').dates.prepare.mutate({ projectId: P });
    await rule.untilWaitedOn();
    await rule.commit();
    await note.untilWaitedOn();
    await note.commit();
    await opening;
    const after = (await l.owner.query('select anchor_fact_id, anchor_fact_key, fact_fact_key from due_rule where id = $1', [rules['5.1']])).rows[0];
    expect(after).toEqual({ anchor_fact_id: sponsor, anchor_fact_key: before.fact_fact_key, fact_fact_key: before.fact_fact_key });
    expect((await l.owner.query("select content->>'note' as note from outgoing where id = $1", [draft])).rows[0].note).toBe('Agreed with the client by phone.');
    // The next opening points both at the new ids, keeping what was changed.
    await l.api('layla').dates.prepare.mutate({ projectId: P });
    expect((await managerDoc('layla', draft)).sources.map((s) => s.state)).toEqual(['current', 'current']);
    expect((await l.owner.query("select content->>'note' as note, trigger_fact_id from outgoing where id = $1", [draft])).rows[0]).toEqual({
      note: 'Agreed with the client by phone.',
      trigger_fact_id: (await instalment(l, 'Acceptance of the release for user acceptance testing')).id,
    });
  });
});
