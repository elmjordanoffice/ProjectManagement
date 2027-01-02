/**
 * Contract dates and money on the server (docs/living-plans.md 4 to 7, 12.1 and 13): "About the
 * contract", the J1 rules, delivery and acceptance with the client representative's answer, the
 * payment request composed by code, approved with its fingerprint and sent by the project manager,
 * its exports, the facts it rests on after a new reading, a correction and a deletion, an instalment
 * claimed once, the project manager's choice between a percentage and an amount, readiness, who may
 * do and read what, role by role, what Deputy did and what became of it, a failed job's log, the
 * worker's refusal of an unknown job, and logs that never hold the contract's words. Deputy's answers are the HAND-WRITTEN end-to-end answers
 * (apps/e2e/fixtures), never model output.
 */
import { strFromU8, unzipSync } from 'fflate';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { FIXTURE_MODEL } from '@almodeer/ai';
import { DEMO } from '@almodeer/db';
import type { CalendarRow } from '@almodeer/domain';
import { isolate, messages, type Messages } from '@almodeer/i18n';
import { ANNEX, CONTRACT } from '../../../packages/db/seed/contract';
import { planId } from '../../../packages/db/seed/plan';
import { OTHER } from '../../../packages/db/test/harness';
import { signLink } from '../src/exports/links';
import { LINK_LIFETIME_MS } from '../src/files';
import { inputKey } from '../src/living/actions';
import { MAX_ATTEMPTS } from '../src/pipeline';
import { runPlanJob } from '../src/plans/jobs';
import { signExportLink } from '../src/plans/export';
import { UNKNOWN_KIND } from '../src/worker';
import { code, message } from './helpers';
import {
  CHANGE_QUOTE,
  confirmContract,
  confirmJ1Rules,
  docText,
  fact,
  holdPaymentLock,
  instalment,
  P,
  passage,
  plain,
  readAndConfirm,
  startLiving,
  stopLiving,
  TODAY,
  type J1,
  type Living,
  type Who,
} from './living-setup';

// The plan runner, watched: a job of an unknown kind must never reach it.
vi.mock('../src/plans/jobs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/plans/jobs')>();
  return { ...actual, runPlanJob: vi.fn(actual.runPlanJob) };
});

let l: Living;
let rules: J1;
/** What recording the design's delivery offers before any rule of the contract was confirmed. */
let beforeRules: Awaited<ReturnType<ReturnType<Living['api']>['acceptance']['forTask']['query']>>;
/** The delivery of journey J1 and its payment request, read again by the tests of who may do what. */
let delivery: { id: string; version: number };
let requestId: string;
const M2 = planId('m2');
const FEE_QUOTE = 'The total fee is SAR 4,800,000 (four million eight hundred thousand Saudi riyals), excluding VAT.';
const SHARE_QUOTE = '20% on acceptance of the solution design document';
/** Everyone in the organisation but the manager and the co-manager: the project's other roles, and the organisation's own. */
const NON_MANAGERS = ['yousef', 'omar', 'salma', 'rami', 'faris', 'maha', 'noura'] as const;

const refused = (e: unknown) => code(e) === 'FORBIDDEN' || code(e) === 'NOT_FOUND';
/** Refused for the reason named, one the app words in English and Arabic (the type checks the English). */
const because = (reason: keyof Messages['contractErrors']) => (e: unknown) =>
  message(e) === reason && messages('en').contractErrors[reason].length > 0 && messages('ar').contractErrors[reason].length > 0;

beforeAll(async () => {
  l = await startLiving();
  await readAndConfirm(l);
  await confirmContract(l);
  beforeRules = await l.api('hana').acceptance.forTask.query({ taskId: M2 });
  rules = await confirmJ1Rules(l);
}, 180_000);

afterAll(() => stopLiving(l));

type Groups = Record<string, CalendarRow[]>;
const view = async (who: Who = 'layla') => (await l.api(who).dates.view.query({ projectId: P })).groups as Groups;
const rowsOf = (groups: Groups, ruleId: string) =>
  Object.entries(groups).flatMap(([group, rows]) => rows.filter((r) => r.rule?.id === ruleId && r.source === 'rule').map((r) => ({ group, row: r })));

async function getDoc(who: Who, id: string) {
  return l.api(who).outgoing.get.query({ projectId: P, id });
}
async function managerDoc(who: Who, id: string) {
  const doc = await getDoc(who, id);
  if (doc.view !== 'manager') throw new Error('expected the manager’s view');
  return doc;
}

async function download(url: string): Promise<Response> {
  return l.built.app.fetch(new Request(`http://localhost:8787${url}`));
}

describe('About the contract', () => {
  it('lists every candidate with its quote; the project manager confirmed the fee, the VAT basis and the payment period', async () => {
    const found = await l.api('hana').contract.propose.query({ projectId: P });
    expect(found.fees).toEqual([expect.objectContaining({ clause: '8.1', amount: '4800000', currency: 'SAR', quote: FEE_QUOTE })]);
    expect(found.vat).toEqual([expect.objectContaining({ clause: '8.1', basis: 'excluded', quote: FEE_QUOTE })]);
    expect(found.clientParties).toEqual([{ id: DEMO.partyClient, name: 'Qamar Health Cluster' }]);
    expect(found.paymentPeriods).toEqual([expect.objectContaining({ clause: '8.3', daysToPay: 45, unit: 'calendar_days' })]);
    const setup = await l.api('hana').contract.setup.query({ projectId: P });
    expect(setup.canConfirm).toBe(false);
    expect(setup.setup).toMatchObject({
      clientPartyId: DEMO.partyClient,
      fee: { minor: '480000000', digits: 2, currency: 'SAR', quote: { quote: FEE_QUOTE, clauseRef: '8.1' } },
      vat: { basis: 'excluded' },
      payment: { state: 'current', clause: '8.3', daysToPay: 45, unit: 'calendar_days' },
    });
    expect((await l.api('layla').contract.setup.query({ projectId: P })).canConfirm).toBe(true);
  });

  it('refuses a figure or a VAT basis the quote does not state, a quote not in the passage, a party that is not a client, and anyone but the project manager', async () => {
    const setup = (await l.api('layla').contract.setup.query({ projectId: P })).setup!;
    const found = await l.api('layla').contract.propose.query({ projectId: P });
    const fee = found.fees[0]!;
    const base = {
      projectId: P,
      version: setup.version,
      clientPartyId: DEMO.partyClient,
      fee: { passageId: fee.passageId, quote: fee.quote, amount: fee.amount, currency: fee.currency },
      vat: { basis: 'excluded' as const, passageId: fee.passageId, quote: fee.quote },
      payFactId: found.paymentPeriods[0]!.fact.id,
    };
    await expect(l.api('layla').contract.confirm.mutate({ ...base, fee: { ...base.fee, amount: '4900000' } })).rejects.toSatisfy((e) => message(e) === 'feeNotInQuote');
    await expect(l.api('layla').contract.confirm.mutate({ ...base, fee: { ...base.fee, currency: 'USD' } })).rejects.toSatisfy((e) => message(e) === 'feeNotInQuote');
    await expect(l.api('layla').contract.confirm.mutate({ ...base, vat: { ...base.vat, basis: 'included' } })).rejects.toSatisfy((e) => message(e) === 'vatNotInQuote');
    await expect(l.api('layla').contract.confirm.mutate({ ...base, fee: { ...base.fee, quote: 'The total fee is SAR 4,900,000' } })).rejects.toSatisfy(
      (e) => message(e) === 'quoteNotFound',
    );
    await expect(l.api('layla').contract.confirm.mutate({ ...base, payFactId: (await instalment(l, 'Signature')).id })).rejects.toSatisfy((e) => message(e) === 'invalid');
    // The request is addressed to the client: a vendor is not one.
    await expect(l.api('layla').contract.confirm.mutate({ ...base, clientPartyId: DEMO.partyVendor })).rejects.toSatisfy(because('notClientParty'));
    await expect(l.api('layla').contract.confirm.mutate({ ...base, version: setup.version - 1 })).rejects.toSatisfy((e) => message(e) === 'changedElsewhere');
    await expect(l.api('hana').contract.confirm.mutate(base)).rejects.toSatisfy((e) => message(e) === 'notAllowed');
    for (const who of NON_MANAGERS) {
      await expect(l.api(who).contract.confirm.mutate(base), who).rejects.toSatisfy(refused);
      await expect(l.api(who).contract.setup.query({ projectId: P }), who).rejects.toSatisfy(refused);
      await expect(l.api(who).contract.propose.query({ projectId: P }), who).rejects.toSatisfy(refused);
    }
  });
});

describe('the contract dates', () => {
  it('shows every row of docs/living-plans.md 4.6 in its group', async () => {
    const all = await l.api('layla').dates.view.query({ projectId: P });
    expect(all).toMatchObject({ today: '2027-03-10', workingWeekdays: [0, 1, 2, 3, 4], holidays: 0, setupConfirmed: true, isProjectManager: true });
    const groups = all.groups as Groups;
    const one = (clause: keyof J1) => {
      const rows = rowsOf(groups, rules[clause]);
      return { group: rows[0]?.group, on: rows[0]?.row.occurrence?.on ?? null, remindFrom: rows[0]?.row.occurrence?.remindFrom ?? null, rows };
    };
    expect(one('5.1')).toMatchObject({ group: 'earlier', on: '2027-01-17' });
    expect(one('5.2')).toMatchObject({ group: 'earlier', on: '2027-02-07' });
    expect(one('4.2')).toMatchObject({ group: 'earlier', on: '2027-02-24' });
    const release = one('4.3');
    expect(release).toMatchObject({ group: 'later', on: '2027-06-15', remindFrom: '2027-06-08' });
    // The annex's date names the annex, from its title "Annex B: delivery schedule"; the agreement's clause stands alone.
    expect(release.rows[0]!.row.occurrence!.candidates!.map((c) => [c.date, c.clause, c.document])).toEqual([
      ['2027-06-15', '4.3', null],
      ['2027-06-22', 'B.2', 'Annex B'],
    ]);
    expect(one('5.3')).toMatchObject({ group: 'later', on: '2027-05-24', remindFrom: '2027-05-17' });
    expect(rowsOf(groups, rules['5.3'])[0]!.row.planTask).toMatchObject({ id: planId('uat'), edge: 'start' });
    const report = one('6.2');
    expect(report.rows.slice(0, 2).map((r) => [r.group, r.row.occurrence!.on])).toEqual([
      ['coming_up', '2027-03-11'],
      ['later', '2027-03-25'],
    ]);
    const steering = one('B.3');
    expect(steering.rows.slice(0, 2).map((r) => [r.group, r.row.occurrence!.on, r.row.occurrence!.nonWorking])).toEqual([
      ['later', '2027-03-31', false],
      ['later', '2027-04-30', true],
    ]);
    // Both rhythms rely on the open issue "Two reporting rhythms"; nothing is chosen for the manager.
    const findings = await l.api('layla').reading.findings.query({ projectId: P });
    const rhythms = findings.find((f) => f.title === 'Two reporting rhythms')!.id;
    expect(report.rows[0]!.row.issueIds).toContain(rhythms);
    expect(steering.rows[0]!.row.issueIds).toContain(rhythms);
    expect(groups.when_it_happens!.filter((r) => !r.occurrence).map((r) => r.rule!.id).sort()).toEqual([rules['7.1'], rules['10.1'], rules['11.3']].sort());
    expect(groups.always!.map((r) => r.rule!.id)).toEqual([rules['13.1']]);
    expect(groups.needs_a_date).toEqual([]);
    // The contract dates the Project plan carries, read-only, from the plan; the one gone by is not coming up.
    expect(groups.passed!.some((r) => r.source === 'plan' && r.occurrence?.subject?.id === M2 && r.occurrence.state === 'passed')).toBe(true);
    // The instalments of clause 8.2, with their triggers, under "When it happens".
    expect(all.instalments.map((i) => [i.fact.label, i.clause])).toEqual(expect.arrayContaining([['Acceptance of the solution design document', '8.2']]));
    // Five shares of the fee; how long there is to pay an invoice (clause 8.3) is no instalment.
    expect(all.instalments).toHaveLength(5);
    expect(all.paymentPeriods.map((p) => [p.days, p.clause])).toEqual([[45, '8.3']]);
  });

  it('keeps a rule from a clause with its sentence as a verified quote', async () => {
    const stored = (await l.owner.query("select quote from citation where subject_type = 'due_rule' and subject_id = $1", [rules['10.1']])).rows;
    expect(stored).toEqual([{ quote: CHANGE_QUOTE }]);
    const row = (await view()).when_it_happens!.find((r) => r.rule?.id === rules['10.1'])!;
    expect(row.sourceLabel).toEqual({ kind: 'clause', clause: '10.1' });
    const p = (await l.owner.query("select p.id from passage p where p.clause_ref = '10.1' and p.document_id = $1", [DEMO.docContract])).rows[0]!;
    await expect(l.api('layla').dates.fromClause.query({ projectId: P, passageId: p.id, quote: 'The Supplier shall assess it within five days.' })).rejects.toSatisfy(
      (e) => message(e) === 'quoteNotFound',
    );
    await expect(l.api('layla').dates.fromClause.query({ projectId: P, passageId: p.id, quote: 'assess' })).rejects.toSatisfy((e) => message(e) === 'quoteTooShort');
    const rule = { mode: 'on_event' as const, label: 'Assess', owedBy: 'supplier' as const, source: 'clause' as const, factId: null, anchor: null, offset: { n: 10, unit: 'working_days' as const, direction: 'after' as const }, every: null, firstOn: null, untilOn: null, event: 'request' as const, onSilence: 'nothing' as const, silenceFactId: null, remindDays: 5 };
    await expect(l.api('layla').dates.save.mutate({ projectId: P, rule })).rejects.toSatisfy((e) => message(e) === 'invalid');
  });

  it('previews the next three dates with the code that computes the calendar', async () => {
    const proposed = await l.api('hana').dates.propose.query({ projectId: P, factId: (await fact(l, 'obligation', 'written progress report')).id });
    expect(proposed.proposal.rule).toMatchObject({ mode: 'repeats', every: { n: 2, unit: 'weeks' } });
    expect(proposed.clause).toBe('6.2');
    expect(proposed.quotes.map((q) => q.quote)).toEqual(['send the Client a written progress report every two weeks']);
    const preview = await l.api('hana').dates.preview.query({
      projectId: P,
      rule: { mode: 'repeats', label: 'Report', owedBy: 'supplier', source: 'fact', factId: proposed.proposal.rule.fact!.id, anchor: null, offset: null, every: { n: 2, unit: 'weeks' }, firstOn: '2027-03-11', untilOn: null, event: null, onSilence: 'nothing', silenceFactId: null, remindDays: 5 },
    });
    expect(preview.map((o) => o.on)).toEqual(['2027-03-11', '2027-03-25', '2027-04-08']);
  });

  it('keeping a fact off the calendar is the project manager’s call; putting it back confirms its rule on that day', async () => {
    const all = await l.api('layla').dates.view.query({ projectId: P });
    const handbook = (all.groups as Groups).later!.find((r) => r.label === 'Operations handbook')!;
    await l.api('hana').dates.stop.mutate({ id: handbook.rule!.id, version: all.versions[handbook.rule!.id]! });
    const needs = (await view()).needs_a_date!;
    expect(needs.map((r) => [r.label, r.needs])).toEqual([['Operations handbook', 'rule']]);
    await expect(l.api('hana').dates.keepOff.mutate({ projectId: P, factId: needs[0]!.fact!.id, note: 'Covered by the warranty plan' })).rejects.toSatisfy(
      (e) => message(e) === 'notAllowed',
    );
    await l.api('layla').dates.keepOff.mutate({ projectId: P, factId: needs[0]!.fact!.id, note: 'Covered by the warranty plan' });
    const after = await l.api('hana').dates.view.query({ projectId: P });
    expect(after.groups.needs_a_date).toEqual([]);
    expect(after.offCalendar.map((r) => [r.label, r.note])).toEqual([['Operations handbook', 'Covered by the warranty plan']]);
    // Reversing the decision is the project manager's too; there is no rule to stop, only one to confirm.
    const off = after.offCalendar[0]!;
    expect(off.factId).toBe(needs[0]!.fact!.id);
    const back = { ...toyRule(), label: 'Operations handbook', source: 'fact' as const, factId: needs[0]!.fact!.id, anchor: { kind: 'date' as const, on: '2027-03-17' } };
    await expect(l.api('hana').dates.stop.mutate({ id: off.id, version: off.version })).rejects.toSatisfy((e) => message(e) === 'notAllowed');
    await expect(l.api('hana').dates.save.mutate({ projectId: P, id: off.id, version: off.version, rule: back })).rejects.toSatisfy((e) => message(e) === 'notAllowed');
    await expect(l.api('layla').dates.stop.mutate({ id: off.id, version: off.version })).rejects.toSatisfy(because('keptOffCalendar'));
    // Put back two weeks after it was kept off: its date in between fell before the rule was confirmed, so it is Earlier, not missed.
    l.setToday('2027-03-24');
    try {
      await l.api('layla').dates.save.mutate({ projectId: P, id: off.id, version: off.version, rule: back });
      const again = await l.api('hana').dates.view.query({ projectId: P });
      expect(again.offCalendar).toEqual([]);
      expect(rowsOf(again.groups as Groups, off.id).map(({ group, row }) => [group, row.occurrence!.on, row.occurrence!.state, row.occurrence!.remindFrom])).toEqual([
        ['earlier', '2027-03-17', 'earlier', null],
      ]);
    } finally {
      l.setToday(TODAY);
    }
    const confirmed = (await l.owner.query('select confirmed_on::text, confirmed_by from due_rule where id = $1', [off.id])).rows[0];
    expect(confirmed).toEqual({ confirmed_on: '2027-03-24', confirmed_by: DEMO.users.layla.id });
  });

  it('a rule names who confirmed its dates as they stand, and counts from that day; an edit that leaves the dates keeps both', async () => {
    const visit = { ...toyRule(), mode: 'repeats' as const, label: 'Site visit', anchor: null, offset: null, every: { n: 1, unit: 'weeks' as const }, firstOn: '2027-03-03' };
    const saved = await l.api('layla').dates.save.mutate({ projectId: P, rule: visit });
    const dates = async () =>
      rowsOf(await view(), saved.id)
        .map(({ group, row }) => [row.occurrence!.on!, group, row.occurrence!.state])
        .sort((a, b) => (a[0]! < b[0]! ? -1 : 1))
        .slice(0, 4);
    const addedBy = async () => rowsOf(await view(), saved.id)[0]!.row.sourceLabel;
    let version = saved.version;
    try {
      expect((await dates()).slice(0, 2)).toEqual([
        ['2027-03-03', 'earlier', 'earlier'],
        ['2027-03-10', 'coming_up', 'window'],
      ]);
      expect(await addedBy()).toEqual({ kind: 'manager', personName: 'Layla Haddad' });
      l.setToday('2027-03-24');
      // The co-manager renames it: the dates are as they were, so 17 March, passed and unmarked, stays missed.
      version = (await l.api('hana').dates.save.mutate({ projectId: P, id: saved.id, version, rule: { ...visit, label: 'Weekly site visit' } })).version;
      expect((await dates()).slice(1, 3)).toEqual([
        ['2027-03-10', 'passed', 'passed'],
        ['2027-03-17', 'passed', 'passed'],
      ]);
      expect(await addedBy()).toEqual({ kind: 'manager', personName: 'Layla Haddad' });
      // The co-manager moves the visits to Thursdays: they confirm new dates, today, and the days before are Earlier.
      version = (await l.api('hana').dates.save.mutate({ projectId: P, id: saved.id, version, rule: { ...visit, label: 'Weekly site visit', firstOn: '2027-03-04' } })).version;
      expect(await dates()).toEqual([
        ['2027-03-04', 'earlier', 'earlier'],
        ['2027-03-11', 'earlier', 'earlier'],
        ['2027-03-18', 'earlier', 'earlier'],
        ['2027-03-25', 'coming_up', 'window'],
      ]);
      expect(await addedBy()).toEqual({ kind: 'manager', personName: DEMO.users.hana.name });
      const audit = (await l.owner.query("select actor_user_id from audit_event where subject_id = $1 and action = 'due_rule.change' order by at, cmin::text::bigint", [saved.id])).rows;
      expect(audit.map((a) => a.actor_user_id)).toEqual([DEMO.users.hana.id, DEMO.users.hana.id]);
    } finally {
      l.setToday(TODAY);
      await l.api('layla').dates.stop.mutate({ id: saved.id, version });
    }
  });

  it('only the manager and co-manager read or confirm dates', async () => {
    const rule = toyRule();
    for (const who of NON_MANAGERS) {
      await expect(l.api(who).dates.view.query({ projectId: P }), who).rejects.toSatisfy(refused);
      await expect(l.api(who).dates.comingUp.query({ projectId: P }), who).rejects.toSatisfy(refused);
      await expect(l.api(who).dates.save.mutate({ projectId: P, rule }), who).rejects.toSatisfy(refused);
      await expect(l.api(who).dates.prepare.mutate({ projectId: P }), who).rejects.toSatisfy(refused);
      await expect(l.api(who).dates.stop.mutate({ id: rules['6.2'], version: 1 }), who).rejects.toSatisfy(refused);
    }
  });
});

function toyRule() {
  return { mode: 'once' as const, label: 'Something', owedBy: 'supplier' as const, source: 'manager' as const, factId: null, anchor: { kind: 'date' as const, on: '2027-04-01' }, offset: { n: 0, unit: 'calendar_days' as const, direction: 'after' as const }, every: null, firstOn: null, untilOn: null, event: null, onSilence: 'nothing' as const, silenceFactId: null, remindDays: 5 };
}

describe('delivery, acceptance and the payment request of journey J1', () => {
  it('before the review is confirmed, recording the delivery offers the rule that clause 7.1 gives', () => {
    expect([beforeRules.rules, beforeRules.presetRuleId]).toEqual([[], null]);
    expect(beforeRules.unconfirmed.map(({ clause, offset }) => [clause, offset])).toEqual([['7.1', { n: 10, unit: 'working_days', direction: 'after' }]]);
  });

  it('the manager records the delivery; code computes when the review ends', async () => {
    const forTask = await l.api('hana').acceptance.forTask.query({ taskId: M2 });
    expect(forTask.rules.map((r) => [r.id, r.clause])).toEqual([[rules['7.1'], '7.1']]);
    expect(forTask.presetRuleId).toBe(rules['7.1']);
    expect(forTask.paymentTerms).toHaveLength(5);
    expect(forTask.paymentTerms.find((t) => t.fact.label === 'Acceptance of the solution design document')!.quotes.map((q) => q.quote)).toEqual([SHARE_QUOTE]);
    // Each payment says which milestone the contract's own words tie it to, where that isn't this one.
    expect(Object.fromEntries(forTask.paymentTerms.map((t) => [t.fact.label, t.namesAnother]).filter(([, named]) => named))).toEqual({
      'Acceptance of the release for user acceptance testing': 'Release for user acceptance testing',
      'Go-live': 'Go-live',
    });
    // The share whose own words name this milestone is chosen already, and how long there is to pay is no share.
    expect(forTask.presetPayId).toBe((await instalment(l, 'Acceptance of the solution design document')).id);
    expect(forTask.paymentTerms.map((t) => t.clause)).not.toContain('8.3');
    expect(forTask.unconfirmed).toEqual([]);
    expect(forTask.delivery).toBeNull();
    // A task owed to no party has no acceptance.
    await expect(l.api('hana').acceptance.deliver.mutate({ taskId: planId('sdd'), deliveredOn: '2027-03-10', reviewRuleId: rules['7.1'], payFactId: null })).rejects.toSatisfy(
      because('notOwedToParty'),
    );
    // A rule that is not a delivery rule cannot time a review.
    await expect(l.api('hana').acceptance.deliver.mutate({ taskId: M2, deliveredOn: '2027-03-10', reviewRuleId: rules['10.1'], payFactId: null })).rejects.toSatisfy(
      (e) => message(e) === 'invalid',
    );
    const pay = await instalment(l, 'Acceptance of the solution design document');
    // A delivery that has not happened yet is not recorded.
    await expect(l.api('hana').acceptance.deliver.mutate({ taskId: M2, deliveredOn: '2027-03-11', reviewRuleId: rules['7.1'], payFactId: pay.id })).rejects.toSatisfy(
      because('dateInFuture'),
    );
    const delivered = await l.api('hana').acceptance.deliver.mutate({ taskId: M2, deliveredOn: '2027-03-10', reviewRuleId: rules['7.1'], payFactId: pay.id });
    expect(delivered.reviewDue).toBe('2027-03-24');
    delivery = { id: delivered.id, version: delivered.version };
    // The instalment this delivery releases is claimed: by no other delivery, and by no request for an event.
    await expect(l.api('hana').acceptance.deliver.mutate({ taskId: planId('m3'), deliveredOn: '2027-03-10', reviewRuleId: rules['7.1'], payFactId: pay.id })).rejects.toSatisfy(
      because('instalmentClaimed'),
    );
    await expect(l.api('layla').payments.fromEvent.mutate({ projectId: P, payFactId: pay.id, on: '2027-03-10', note: 'The design was accepted.' })).rejects.toSatisfy(
      because('instalmentClaimed'),
    );
    const review = (await view()).when_it_happens!.find((r) => r.source === 'review')!;
    expect(review.occurrence).toMatchObject({ on: '2027-03-24', remindFrom: '2027-03-17', state: 'upcoming', subject: { kind: 'acceptance', id: delivered.id } });
    for (const who of NON_MANAGERS) {
      await expect(l.api(who).acceptance.forTask.query({ taskId: M2 }), who).rejects.toSatisfy(refused);
      await expect(l.api(who).acceptance.deliver.mutate({ taskId: planId('m3'), deliveredOn: '2027-03-10', reviewRuleId: null, payFactId: null }), who).rejects.toSatisfy(refused);
    }
  });

  it('only the project manager asks the client to answer; until then the client sees nothing', async () => {
    expect(await l.api('salma').acceptance.waiting.query({ projectId: P })).toEqual([]);
    await expect(l.api('salma').acceptance.answer.mutate({ projectId: P, ...delivery, accept: true, note: null })).rejects.toSatisfy((e) => message(e) === 'notShared');
    await expect(l.api('hana').acceptance.share.mutate(delivery)).rejects.toSatisfy((e) => message(e) === 'notAllowed');
    delivery.version = (await l.api('layla').acceptance.share.mutate(delivery)).version;
    const waiting = await l.api('salma').acceptance.waiting.query({ projectId: P });
    expect(waiting).toEqual([{ id: delivery.id, taskId: M2, taskName: 'Solution design accepted', round: 1, deliveredOn: '2027-03-10', reviewDue: '2027-03-24', version: delivery.version, things: [], reviewDays: 10, silenceAccepts: true }]);
    for (const who of ['layla', 'hana', 'yousef', 'omar', 'rami', 'faris'] as const) expect(await l.api(who).acceptance.waiting.query({ projectId: P }), who).toEqual([]);
  });

  it('the client representative answers for their own party; the request is composed on the manager’s next visit, once', async () => {
    await expect(l.api('layla').acceptance.answer.mutate({ projectId: P, ...delivery, accept: true, note: null })).rejects.toSatisfy((e) => message(e) === 'notAllowed');
    await expect(l.api('rami').acceptance.answer.mutate({ projectId: P, ...delivery, accept: true, note: null })).rejects.toSatisfy(refused);
    // The answer is dated with the project's today the delivery belongs to, never another project's.
    await expect(l.api('salma').acceptance.answer.mutate({ projectId: OTHER.project, ...delivery, accept: true, note: null })).rejects.toSatisfy(
      (e) => message(e) === 'invalid',
    );
    // A note kept with an acceptance holds 500 characters; a list of defects holds more.
    await expect(l.api('salma').acceptance.answer.mutate({ projectId: P, ...delivery, accept: true, note: 'x'.repeat(501) })).rejects.toSatisfy(
      (e) => code(e) === 'BAD_REQUEST',
    );
    delivery.version = (await l.api('salma').acceptance.answer.mutate({ projectId: P, ...delivery, accept: true, note: 'Thank you.' })).version;
    await expect(l.api('salma').acceptance.answer.mutate({ projectId: P, ...delivery, accept: false, note: null })).rejects.toSatisfy((e) => message(e) === 'alreadyAnswered');
    expect(await l.api('salma').acceptance.waiting.query({ projectId: P })).toEqual([]);
    // The answer composes nothing: the client cannot. Two managers opening at once leave one request:
    // both wait on the lock composing takes, held here until they do, so their openings truly overlap.
    expect((await l.owner.query('select count(*)::int as n from outgoing where acceptance_id = $1', [delivery.id])).rows[0].n).toBe(0);
    const lock = await holdPaymentLock(P);
    const opening = Promise.all([l.api('layla').dates.prepare.mutate({ projectId: P }), l.api('hana').dates.prepare.mutate({ projectId: P })]);
    try {
      await lock.untilWaiting(2);
    } finally {
      await lock.release();
    }
    expect((await opening).map((b) => b.composed).sort()).toEqual([0, 1]);
    expect(await l.api('layla').dates.prepare.mutate({ projectId: P })).toMatchObject({ composed: 0, waiting: [] });
    const rows = (await l.owner.query('select id, sequence, status from outgoing where acceptance_id = $1', [delivery.id])).rows;
    expect(rows).toEqual([{ id: expect.any(String), sequence: 1, status: 'draft' }]);
    requestId = rows[0].id;
    const forTask = await l.api('layla').acceptance.forTask.query({ taskId: M2 });
    expect(forTask.delivery).toMatchObject({ status: 'accepted', evidence: 'in_app', answeredBy: 'Salma Rahman', acceptedOn: '2027-03-10', request: { id: requestId, status: 'draft' } });
  });

  it('reads as docs/living-plans.md 6.2, every figure computed by code', async () => {
    const doc = await managerDoc('layla', requestId);
    const text = docText(doc.doc);
    expect(text).toEqual(
      expect.arrayContaining([
        'Payment request 1',
        'Project: Qamar patient portal (QPP)',
        'From: Sarab Systems',
        'To: Qamar Health Cluster',
        'Draft, not approved',
        'Solution design accepted',
        'Accepted on 10 March 2027 in Almodeer by Salma Rahman',
        `Clause 8.2: “${isolate(SHARE_QUOTE)}”`,
        `Clause 8.1: “${isolate(FEE_QUOTE)}”`,
        'Total fee: SAR 4,800,000',
        'Instalment: 20%',
        'Amount requested: SAR 960,000',
        'VAT: Not included; the invoice adds it (clause 8.1)',
        'Due 45 days after Qamar Health Cluster receives the valid invoice',
        'This is a payment request, not a tax invoice. Issue the invoice from your finance system.',
      ]),
    );
    expect(doc.sources.map((s) => s.state)).toEqual(['current', 'current']);
    expect(doc.actions).toMatchObject({ edit: true, approve: true, markSent: false, export: false });
    expect((await managerDoc('hana', requestId)).actions).toMatchObject({ edit: true, composeAgain: true, approve: false, cancel: false });
    expect((await l.api('hana').outgoing.list.query({ projectId: P, view: 'outgoing' })).map((r) => [r.sequence, r.status, r.amount])).toEqual([
      [1, 'draft', { minor: '96000000', digits: 2, currency: 'SAR' }],
    ]);
  });

  it('says when its milestone has another name in the plan, takes it when it is composed again, and leaves a line that somebody typed', async () => {
    const called = async (name: string) => {
      const task = (await l.api('hana').plan.get.query({ projectId: P })).tasks.find((t) => t.id === M2)!;
      await l.api('hana').plan.updateTask.mutate({ taskId: task.id, version: task.version, name });
    };
    const again = async () => {
      const { version } = await managerDoc('hana', requestId);
      expect(await l.api('hana').outgoing.composeAgain.mutate({ id: requestId, version })).toMatchObject({ ok: true });
      return managerDoc('layla', requestId);
    };
    const was = 'Solution design accepted';
    expect(await managerDoc('layla', requestId)).toMatchObject({ title: was, renamed: null });
    await called('Design approved');
    // It still says what was approved to be read, and the page says that the plan has another name for it.
    let doc = await managerDoc('layla', requestId);
    expect(doc).toMatchObject({ title: was, renamed: 'Design approved' });
    expect(docText(doc.doc)).toContain(was);
    doc = await again();
    expect(doc).toMatchObject({ title: 'Design approved', renamed: null });
    expect(docText(doc.doc)).toContain('Design approved');
    expect(docText(doc.doc)).not.toContain(was);
    await l.api('hana').outgoing.edit.mutate({ id: requestId, version: doc.version, patch: { title: 'The first share' } });
    await called(was);
    doc = await again();
    expect(doc).toMatchObject({ title: 'The first share', renamed: null });
    expect(docText(doc.doc)).toContain(was);
    await l.api('hana').outgoing.edit.mutate({ id: requestId, version: doc.version, patch: { title: was } });
  });

  it('follows the facts after a new reading, and stops when one changes or goes', async () => {
    const oldPay = (await instalment(l, 'Acceptance of the solution design document')).id;
    await l.api('layla').reading.start.mutate({ projectId: P });
    await l.built.worker.drain();
    const newPay = (await instalment(l, 'Acceptance of the solution design document')).id;
    expect(newPay).not.toBe(oldPay);
    // Found again by key, unchanged: current.
    const found = await managerDoc('layla', requestId);
    expect(found.sources.map((s) => s.state)).toEqual(['current', 'current']);
    // "About the contract" still names the payment period's earlier id, which only the project manager
    // who confirmed it moves. The co-manager composes again meanwhile, from the same fact found by key.
    expect(await l.api('hana').outgoing.composeAgain.mutate({ id: requestId, version: found.version })).toMatchObject({ ok: true });
    expect(docText((await managerDoc('hana', requestId)).doc)).toContain('Amount requested: SAR 960,000');
    const groups = await view();
    expect(Object.values(groups).flat().filter((r) => r.linkState !== 'current')).toEqual([]);
    expect((await l.api('layla').dates.prepare.mutate({ projectId: P })).refreshed).toBeGreaterThan(0);
    const moved = (await l.owner.query('select o.trigger_fact_id, a.pay_fact_id from outgoing o join acceptance a on a.id = o.acceptance_id where o.id = $1', [requestId])).rows[0];
    expect(moved).toEqual({ trigger_fact_id: newPay, pay_fact_id: newPay });
    const setupPay = (await l.owner.query('select pay_fact_id from contract_setup where project_id = $1', [P])).rows[0].pay_fact_id;
    expect(setupPay).toBe((await fact(l, 'payment_term', 'Each valid invoice')).id);

    // A correction of the 8.2 term: changed. Approving is refused until it is composed again.
    const term = await instalment(l, 'Acceptance of the solution design document');
    const v = (await l.api('hana').reading.review.mutate({ action: 'correct', itemId: term.id, version: term.version, fields: { ...term.fields, percentage: 25 } })).version;
    let doc = await managerDoc('layla', requestId);
    expect(doc.sources.map((s) => s.state)).toEqual(['changed', 'current']);
    await expect(l.api('layla').outgoing.approve.mutate({ id: requestId, version: doc.version })).rejects.toSatisfy((e) => message(e) === 'evidenceChanged');
    expect(await l.api('hana').outgoing.composeAgain.mutate({ id: requestId, version: doc.version })).toMatchObject({ ok: true });
    doc = await managerDoc('layla', requestId);
    expect(docText(doc.doc)).toContain('Amount requested: SAR 1,200,000');
    expect(doc.sources.map((s) => s.state)).toEqual(['current', 'current']);
    // Corrected back to what the contract says.
    await l.api('hana').reading.review.mutate({ action: 'correct', itemId: term.id, version: v, fields: term.fields });
    doc = await managerDoc('layla', requestId);
    expect(doc.sources.map((s) => s.state)).toEqual(['changed', 'current']);
    expect(await l.api('hana').outgoing.composeAgain.mutate({ id: requestId, version: doc.version })).toMatchObject({ ok: true });
    doc = await managerDoc('layla', requestId);
    expect(docText(doc.doc)).toContain('Amount requested: SAR 960,000');

    // An instalment no acceptance releases, then its fact rejected: gone.
    const signature = await instalment(l, 'Signature');
    await expect(l.api('hana').payments.fromEvent.mutate({ projectId: P, payFactId: signature.id, on: '2026-12-01', note: 'The agreement was signed.' })).rejects.toSatisfy(
      (e) => message(e) === 'notAllowed',
    );
    await expect(l.api('layla').payments.fromEvent.mutate({ projectId: P, payFactId: signature.id, on: '2027-03-11', note: 'The agreement was signed.' })).rejects.toSatisfy(
      because('dateInFuture'),
    );
    // The day the work starts (clause 3.1) is never the day it was signed: the contract gives that one itself, and saying they are one changes nothing.
    for (const signedAtStart of [false, true])
      await expect(l.api('layla').payments.fromEvent.mutate({ projectId: P, payFactId: signature.id, on: '2027-01-10', note: 'The agreement was signed.', signedAtStart })).rejects.toSatisfy(because('dayItStarts'));
    // What happened is the project manager's to say: a request for an event carries their note.
    await expect(l.api('layla').payments.fromEvent.mutate({ projectId: P, payFactId: signature.id, on: '2026-12-01', note: ' ' })).rejects.toSatisfy(
      (e) => code(e) === 'BAD_REQUEST',
    );
    const event = await l.api('layla').payments.fromEvent.mutate({ projectId: P, payFactId: signature.id, on: '2026-12-01', note: 'Salma told me on the phone.' });
    if (!event.ok) throw new Error(event.problem);
    await expect(l.api('layla').payments.fromEvent.mutate({ projectId: P, payFactId: signature.id, on: '2026-12-01', note: 'Signed again.' })).rejects.toSatisfy(
      because('instalmentClaimed'),
    );
    const second = await managerDoc('layla', event.id);
    expect(docText(second.doc)).toEqual(expect.arrayContaining(['Payment request 2', 'Signature', 'On 1 December 2026', 'Amount requested: SAR 480,000']));
    // It is called by its share and what releases it. What the project manager wrote of it is the managers' to read, and is not in the document.
    expect(second).toMatchObject({ title: '10% of the fee: Signature', kept: 'Salma told me on the phone.' });
    expect(JSON.stringify([second.doc, (await l.owner.query('select title, content from outgoing where id = $1', [event.id])).rows])).not.toContain('Salma told me');
    await l.api('layla').reading.review.mutate({ action: 'reject', itemId: signature.id, version: signature.version, reason: 'not_relevant' });
    const gone = await managerDoc('layla', event.id);
    expect(gone.sources.map((s) => s.state)).toEqual(['gone', 'current']);
    await expect(l.api('layla').outgoing.approve.mutate({ id: event.id, version: gone.version })).rejects.toSatisfy((e) => message(e) === 'evidenceChanged');
    expect(await l.api('hana').outgoing.composeAgain.mutate({ id: event.id, version: gone.version })).toEqual({ ok: false, problem: 'instalment_changed' });
    await expect(l.api('hana').outgoing.cancel.mutate({ id: event.id, version: gone.version })).rejects.toSatisfy((e) => message(e) === 'notAllowed');
    await l.api('layla').outgoing.cancel.mutate({ id: event.id, version: gone.version });

    // A rule whose fact is gone needs a new source; confirmed again, it is back.
    const breach = await fact(l, 'obligation', 'personal data breach');
    const rejected = await l.api('layla').reading.review.mutate({ action: 'reject', itemId: breach.id, version: breach.version, reason: 'wrong_reading' });
    const needs = (await view()).needs_a_date!;
    expect(needs.map((r) => [r.rule?.id, r.needs, r.linkState])).toEqual([[rules['11.3'], 'source', 'gone']]);
    const reopened = await l.api('layla').reading.review.mutate({ action: 'reopen', itemId: breach.id, version: rejected.version });
    await l.api('layla').reading.review.mutate({ action: 'confirm', itemId: breach.id, version: reopened.version });
    expect((await view()).needs_a_date).toEqual([]);
  });

  it('checks the amount again on approval', async () => {
    // "About the contract" now says nothing about VAT: the draft no longer agrees with it.
    const setup = (await l.api('layla').contract.setup.query({ projectId: P })).setup!;
    const changed = await confirmContract(l, 'not_stated', setup.version);
    let doc = await managerDoc('layla', requestId);
    await expect(l.api('layla').outgoing.approve.mutate({ id: requestId, version: doc.version })).rejects.toSatisfy((e) => message(e) === 'amountMismatch');
    await confirmContract(l, 'excluded', changed.version);
    // An amount written into the draft by hand is refused too.
    await l.owner.query(`update outgoing set content = jsonb_set(content, '{amountMinor}', '"96000001"') where id = $1`, [requestId]);
    doc = await managerDoc('layla', requestId);
    await expect(l.api('layla').outgoing.approve.mutate({ id: requestId, version: doc.version })).rejects.toSatisfy((e) => message(e) === 'amountMismatch');
    await l.api('hana').outgoing.composeAgain.mutate({ id: requestId, version: doc.version });
    expect(docText((await managerDoc('layla', requestId)).doc)).toContain('Amount requested: SAR 960,000');
  });

  it('only the project manager approves; copy and export need the approval to match the document', async () => {
    let doc = await managerDoc('layla', requestId);
    const early = signLink(l.env.FILE_SIGNING_SECRET, 'outgoing', { id: requestId, format: 'docx', language: 'en', userId: DEMO.users.layla.id, orgId: DEMO.org });
    expect((await download(early)).status).toBe(409);
    await expect(l.api('layla').outgoing.exportLink.mutate({ id: requestId, format: 'docx', language: 'en' })).rejects.toSatisfy((e) => message(e) === 'notApproved');
    await expect(l.api('layla').outgoing.text.mutate({ id: requestId, language: 'en' })).rejects.toSatisfy((e) => message(e) === 'notApproved');
    await expect(l.api('hana').outgoing.approve.mutate({ id: requestId, version: doc.version })).rejects.toSatisfy((e) => message(e) === 'notAllowed');
    let version = (await l.api('layla').outgoing.approve.mutate({ id: requestId, version: doc.version })).version;
    // Approved on the real calendar's today under a clock pinned to 10 March 2027: it counts as given on the pinned day.
    expect(await managerDoc('layla', requestId)).toMatchObject({ status: 'approved', approvedOn: TODAY });
    await expect(l.api('layla').outgoing.approve.mutate({ id: requestId, version })).rejects.toSatisfy((e) => message(e) === 'notDraft');
    await expect(l.api('hana').outgoing.edit.mutate({ id: requestId, version, patch: { note: 'Changed after approval' } })).rejects.toSatisfy((e) => message(e) === 'notDraft');

    // Word and PDF, in English and Arabic, with the quotes: sending is the project manager's own act.
    const docx = await download((await l.api('hana').outgoing.exportLink.mutate({ id: requestId, format: 'docx', language: 'en' })).url);
    expect(docx.status).toBe(200);
    expect(docx.headers.get('content-disposition')).toContain('QPP-payment-request-1.docx');
    const xml = plain(strFromU8(unzipSync(new Uint8Array(await docx.arrayBuffer()))['word/document.xml']!));
    for (const words of ['Payment request 1', 'SAR 960,000', SHARE_QUOTE, 'For Sarab Systems']) expect(xml).toContain(words);
    const arabic = await download((await l.api('layla').outgoing.exportLink.mutate({ id: requestId, format: 'docx', language: 'ar' })).url);
    const arXml = strFromU8(unzipSync(new Uint8Array(await arabic.arrayBuffer()))['word/document.xml']!);
    expect(arXml).toContain('طلب دفعة رقم 1');
    expect(arXml).toContain('<w:bidi/>');
    const pdf = await download((await l.api('layla').outgoing.exportLink.mutate({ id: requestId, format: 'pdf', language: 'ar' })).url);
    expect(pdf.status).toBe(200);
    expect(Buffer.from(await pdf.arrayBuffer()).subarray(0, 5).toString()).toBe('%PDF-');
    const copied = plain((await l.api('layla').outgoing.text.mutate({ id: requestId, language: 'en' })).text);
    expect(copied).toContain('Amount requested: SAR 960,000');
    expect(copied).toContain(SHARE_QUOTE);

    // Links are for this document, unaltered, unexpired, and for someone who may still read it.
    const grant = { id: requestId, format: 'docx' as const, language: 'en' as const, userId: DEMO.users.layla.id, orgId: DEMO.org };
    const forPlan = signExportLink(l.env.FILE_SIGNING_SECRET, { ...grant, versionId: requestId });
    expect((await download(`/api/outgoing/${requestId}/export?${forPlan.split('?')[1]}`)).status).toBe(403);
    const good = signLink(l.env.FILE_SIGNING_SECRET, 'outgoing', grant);
    expect((await download(good.replace(/s=[^&]+/, 's=AAAA'))).status).toBe(403);
    expect((await download(signLink(l.env.FILE_SIGNING_SECRET, 'outgoing', grant, Date.now() - LINK_LIFETIME_MS - 1000))).status).toBe(403);
    expect((await download(signLink(l.env.FILE_SIGNING_SECRET, 'outgoing', { ...grant, userId: DEMO.users.yousef.id }))).status).toBe(404);
    expect((await download('/api/outgoing/not-an-id/export')).status).toBe(404);

    // Reopened and changed: the earlier approval no longer matches, so the old link is refused.
    await expect(l.api('hana').outgoing.reopen.mutate({ id: requestId, version })).rejects.toSatisfy((e) => message(e) === 'notAllowed');
    version = (await l.api('layla').outgoing.reopen.mutate({ id: requestId, version })).version;
    const edited = await l.api('hana').outgoing.edit.mutate({ id: requestId, version, patch: { note: 'Please quote the purchase order number.' } });
    if (!edited.ok) throw new Error(edited.problem);
    expect((await download(good)).status).toBe(409);
    await expect(l.api('layla').outgoing.exportLink.mutate({ id: requestId, format: 'pdf', language: 'en' })).rejects.toSatisfy((e) => message(e) === 'notApproved');
    version = (await l.api('layla').outgoing.approve.mutate({ id: requestId, version: edited.version })).version;
    expect((await download(good)).status).toBe(200);

    // A later approval of other content, written straight into the database: everything that leaves is refused.
    await l.owner.query(
      "insert into outgoing_approval (id, org_id, project_id, outgoing_id, content_hash, approved_by, approved_at) values (app.uuidv7(), $1, $2, $3, $4, $5, now() + interval '1 minute')",
      [DEMO.org, P, requestId, 'f'.repeat(64), DEMO.users.layla.id],
    );
    await expect(l.api('layla').outgoing.exportLink.mutate({ id: requestId, format: 'docx', language: 'en' })).rejects.toSatisfy((e) => message(e) === 'approvalStale');
    await expect(l.api('layla').outgoing.text.mutate({ id: requestId, language: 'en' })).rejects.toSatisfy((e) => message(e) === 'approvalStale');
    await expect(l.api('layla').outgoing.markSent.mutate({ id: requestId, version, sentOn: '2027-03-10', share: [] })).rejects.toSatisfy((e) => message(e) === 'approvalStale');
    expect((await download(good)).status).toBe(409);
    expect((await managerDoc('layla', requestId)).actions).toMatchObject({ markSent: false, export: false });
    await l.owner.query(
      "insert into outgoing_approval (id, org_id, project_id, outgoing_id, content_hash, approved_by, approved_at) select app.uuidv7(), org_id, project_id, id, content_hash, $2, now() + interval '2 minutes' from outgoing where id = $1",
      [requestId, DEMO.users.layla.id],
    );
    doc = await managerDoc('layla', requestId);
    expect(doc.actions).toMatchObject({ markSent: true, export: true });
  });

  it('dates the approval with the project’s day, in the document as on its page', async () => {
    // Half past midnight today in Riyadh is still yesterday in UTC, and today is 10 March on the project's calendar.
    await l.owner.query("update outgoing set approved_at = ((now() at time zone 'Asia/Riyadh')::date + time '00:30') at time zone 'Asia/Riyadh' where id = $1", [requestId]);
    const doc = await managerDoc('layla', requestId);
    expect(doc).toMatchObject({ status: 'approved', approvedOn: '2027-03-10' });
    expect(docText(doc.doc)).toContain('Approved by Layla Haddad on 10 March 2027');
    const copied = plain((await l.api('layla').outgoing.text.mutate({ id: requestId, language: 'en' })).text);
    expect(copied).toContain('Approved by Layla Haddad on 10 March 2027');
  });

  const taken = async (format: 'docx' | 'pdf') => {
    const res = await download((await l.api('layla').outgoing.exportLink.mutate({ id: requestId, format, language: 'en' })).url);
    return { status: res.status, bytes: Buffer.from(await res.arrayBuffer()) };
  };
  const filesKept = async () => (await l.owner.query('select format, file_key from paper_file where outgoing_id = $1 order by format', [requestId])).rows as { format: string; file_key: string }[];
  const before: { docx?: Buffer; pdf?: Buffer } = {};

  it('a file that is being made as the request is opened again is given to nobody, and leaves storage', async () => {
    const print = l.built.pdf.render.bind(l.built.pdf);
    let opened = 0;
    const printing = vi.spyOn(l.built.pdf, 'render').mockImplementationOnce(async (...args) => {
      const bytes = await print(...args);
      opened = (await l.api('layla').outgoing.reopen.mutate({ id: requestId, version: (await managerDoc('layla', requestId)).version })).version;
      return bytes;
    });
    try {
      expect((await taken('pdf')).status).toBe(409);
    } finally {
      printing.mockRestore();
    }
    expect((await filesKept()).map((f) => f.format)).not.toContain('pdf');
    expect((await l.owner.query("select count(*)::int as n from conversation_file_removed where removed_at > now() - interval '1 minute'")).rows[0].n).toBeGreaterThan(0);
    await l.api('layla').outgoing.approve.mutate({ id: requestId, version: opened });
    before.docx = (await taken('docx')).bytes;
    before.pdf = (await taken('pdf')).bytes;
  });

  it('the project manager marks it sent; code computes the due date; readers it is shared with see it without the quotes', async () => {
    let doc = await managerDoc('layla', requestId);
    // The form's bounds: no later than today, and not before the day of the approval in the project's time zone.
    const approvedOn = (
      await l.owner.query(
        `select ((o.approved_at at time zone p.time_zone)::date + ($2::date - (now() at time zone p.time_zone)::date))::text as on
         from outgoing o join project p on p.id = o.project_id where o.id = $1`,
        [requestId, TODAY],
      )
    ).rows[0].on;
    expect(doc).toMatchObject({ today: TODAY, approvedOn, sentOn: null, sequence: 1, invoiceReceivedOn: null, dueOn: null, dueNonWorking: false, outcome: null });
    await expect(l.api('hana').outgoing.markSent.mutate({ id: requestId, version: doc.version, sentOn: '2027-03-10', share: ['sponsor'] })).rejects.toSatisfy(
      (e) => message(e) === 'notAllowed',
    );
    await expect(l.api('layla').outgoing.markSent.mutate({ id: requestId, version: doc.version, sentOn: '2027-03-11', share: ['sponsor'] })).rejects.toSatisfy(
      because('dateInFuture'),
    );
    await expect(
      l.api('layla').outgoing.markSent.mutate({ id: requestId, version: doc.version, sentOn: '2027-03-10', share: ['sponsor'], invoiceReceivedOn: '2027-03-11' }),
    ).rejects.toSatisfy(because('dateInFuture'));
    // Nothing leaves before the project manager approves it: a day before the approval is refused.
    await expect(l.api('layla').outgoing.markSent.mutate({ id: requestId, version: doc.version, sentOn: '2026-12-01', share: ['sponsor'] })).rejects.toSatisfy(
      because('beforeApproval'),
    );
    // Readiness to close counts the accepted delivery as recorded, and its instalment as not yet claimed.
    const closing = async () => {
      const readiness = await l.api('layla').readiness.get.query({ projectId: P });
      if (!readiness.visible) throw new Error('expected readiness');
      const items = readiness.lists.find((x) => x.stage === 'closing')!.items;
      return Object.fromEntries(['acceptanceEvidence', 'finalPayments'].map((key) => [key, items.find((i) => i.key === key)!]));
    };
    expect(await closing()).toMatchObject({
      acceptanceEvidence: { status: 'ready', reason: 'acceptance_recorded', count: 1 },
      finalPayments: { status: 'missing', reason: 'payments_unclaimed', count: 1 },
    });
    let version = (await l.api('layla').outgoing.markSent.mutate({ id: requestId, version: doc.version, sentOn: '2027-03-10', share: ['sponsor'] })).version;
    expect((await closing()).finalPayments).toMatchObject({ status: 'ready', reason: 'payments_claimed', count: 1 });
    // The invoice receipt, recorded after sending: 45 calendar days later is Saturday 24 April 2027.
    await expect(l.api('hana').outgoing.invoiceReceived.mutate({ id: requestId, version, on: '2027-03-10' })).rejects.toSatisfy((e) => message(e) === 'notAllowed');
    await expect(l.api('layla').outgoing.invoiceReceived.mutate({ id: requestId, version, on: '2027-03-11' })).rejects.toSatisfy(because('dateInFuture'));
    const received = await l.api('layla').outgoing.invoiceReceived.mutate({ id: requestId, version, on: '2027-03-10' });
    expect(received).toMatchObject({ dueOn: '2027-04-24', dueNonWorking: true });
    version = received.version;
    await expect(l.api('layla').outgoing.invoiceReceived.mutate({ id: requestId, version, on: '2027-03-10' })).rejects.toSatisfy((e) => message(e) === 'noLongerValid');
    doc = await managerDoc('layla', requestId);
    expect(doc).toMatchObject({ approvedOn, sentOn: '2027-03-10', readers: ['sponsor'], due: { days: 45, unit: 'calendar_days' }, invoiceReceivedOn: '2027-03-10', dueOn: '2027-04-24', dueNonWorking: true, outcome: null });
    expect(doc.head).toMatchObject({ to: 'Qamar Health Cluster', status: 'Sent on 10 March 2027' });
    expect((await l.api('layla').outgoing.list.query({ projectId: P, view: 'outgoing' })).find((r) => r.id === requestId)).toMatchObject({ dueOn: '2027-04-24', dueNonWorking: true });
    expect(docText(doc.doc)).toEqual(expect.arrayContaining(['Sent on 10 March 2027', 'Due by Saturday, 24 April 2027 (not a working day)']));
    const payment = (await view()).later!.find((r) => r.source === 'payment')!;
    expect(payment.occurrence).toMatchObject({ on: '2027-04-24', nonWorking: true, remindFrom: '2027-04-15' });
    expect(payment.sourceLabel).toEqual({ kind: 'clause', clause: '8.3' });

    // It is new to the client until somebody there has opened it, each for themselves; the sponsor, who only reads it, has nothing to do.
    const fresh = async (who: 'salma' | 'omar') => (await l.api(who).matters.list.query({ projectId: P })).matters.flatMap((m) => (m.kind === 'given' ? [[m.paper.kind, m.paper.id]] : []));
    expect([await fresh('salma'), await fresh('omar')]).toEqual([[['payment_request', requestId]], []]);
    await l.api('salma').matters.opened.mutate({ projectId: P, id: requestId });
    expect(await fresh('salma')).toEqual([]);

    // A sent document keeps what it had.
    await expect(l.api('layla').outgoing.reopen.mutate({ id: requestId, version })).rejects.toSatisfy((e) => message(e) === 'notApproved');
    await expect(l.api('layla').outgoing.cancel.mutate({ id: requestId, version })).rejects.toSatisfy((e) => message(e) === 'noLongerValid');

    // The sponsor it was shared with, and the client it is addressed to, read it without the quotes' words.
    for (const who of ['omar', 'salma'] as const) {
      const list = await l.api(who).outgoing.list.query({ projectId: P, view: 'sent' });
      expect(list.map((r) => [r.sequence, r.title, r.dueOn, r.dueNonWorking]), who).toEqual([[1, 'Solution design accepted', '2027-04-24', true]]);
      const shared = await getDoc(who, requestId);
      expect(shared, who).toMatchObject({ view: 'shared', sentOn: '2027-03-10', today: '2027-03-10', outcome: null });
      // Who else was given it is the managers' to see.
      expect(shared, who).not.toHaveProperty('readers');
      const text = docText(shared.doc);
      expect(text, who).toEqual(expect.arrayContaining(['Clause 8.2', 'Clause 8.1', 'Amount requested: SAR 960,000', 'The full text is in the copy Layla Haddad sent you.']));
      expect(JSON.stringify(shared), who).not.toContain(SHARE_QUOTE);
      expect(JSON.stringify(shared), who).not.toContain('four million');
      await expect(l.api(who).outgoing.list.query({ projectId: P, view: 'outgoing' }), who).rejects.toSatisfy(refused);
    }
    for (const who of ['yousef', 'rami', 'faris', 'maha', 'noura'] as const) {
      expect(await l.api(who).outgoing.list.query({ projectId: P, view: 'sent' }), who).toEqual([]);
      await expect(getDoc(who, requestId), who).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    }

    // Paid, once, on a date after it was sent; a payment request is not "signed".
    await expect(l.api('hana').outgoing.outcome.mutate({ id: requestId, version, outcome: 'paid', on: '2027-03-10' })).rejects.toSatisfy((e) => message(e) === 'notAllowed');
    await expect(l.api('layla').outgoing.outcome.mutate({ id: requestId, version, outcome: 'signed', on: '2027-03-10' })).rejects.toSatisfy((e) => message(e) === 'invalid');
    await expect(l.api('layla').outgoing.outcome.mutate({ id: requestId, version, outcome: 'paid', on: '2027-03-09' })).rejects.toSatisfy(because('beforeSent'));
    await expect(l.api('layla').outgoing.outcome.mutate({ id: requestId, version, outcome: 'paid', on: '2027-03-11' })).rejects.toSatisfy(because('dateInFuture'));
    version = (await l.api('layla').outgoing.outcome.mutate({ id: requestId, version, outcome: 'paid', on: '2027-03-10' })).version;
    expect(await managerDoc('layla', requestId)).toMatchObject({ outcome: 'paid', outcomeOn: '2027-03-10' });
    await expect(l.api('layla').outgoing.outcome.mutate({ id: requestId, version, outcome: 'paid', on: '2027-03-10' })).rejects.toSatisfy((e) => message(e) === 'noLongerValid');
    expect(Object.values(await view()).flat().find((r) => r.source === 'payment')!.occurrence).toMatchObject({ state: 'marked' });
    // The share's own panel, and its milestone's, say that it was paid.
    const asked = (await l.api('layla').dates.view.query({ projectId: P })).instalments.flatMap((i) => i.requests).find((r) => r.id === requestId);
    expect(asked).toMatchObject({ sequence: 1, status: 'sent', sentOn: '2027-03-10', outcome: 'paid', outcomeOn: '2027-03-10' });
  });

  it('a day recorded of a payment is corrected, or taken back where nothing had come, and the request stays sent', async () => {
    const at = async () => {
      const page = await managerDoc('layla', requestId);
      return { id: requestId, version: page.version, page };
    };
    const correct = async (which: 'invoice' | 'paid', on: string | null, who: 'layla' | 'hana' = 'layla') => {
      const { id, version } = await at();
      return l.api(who).outgoing.correctDay.mutate({ id, version, which, on });
    };
    await expect(correct('paid', '2027-03-09', 'hana')).rejects.toSatisfy((e) => message(e) === 'notAllowed');
    await expect(correct('paid', '2027-03-09')).rejects.toSatisfy(because('beforeSent'));
    await expect(correct('paid', '2027-03-11')).rejects.toSatisfy(because('dateInFuture'));
    await expect(correct('invoice', '2027-03-11')).rejects.toSatisfy(because('dateInFuture'));

    // Another day for the invoice moves the day it is due, by the contract's own count.
    expect(await correct('invoice', '2027-03-08')).toMatchObject({ dueOn: '2027-04-22' });
    expect((await at()).page).toMatchObject({ status: 'sent', invoiceReceivedOn: '2027-03-08', dueOn: '2027-04-22', outcome: 'paid' });

    // Not paid after all: it is owed again, and can be recorded again.
    await correct('paid', null);
    expect((await at()).page).toMatchObject({ status: 'sent', sentOn: '2027-03-10', outcome: null, outcomeOn: null, actions: { outcome: true, correct: { invoice: true, paid: false } } });
    expect(Object.values(await view()).flat().find((r) => r.source === 'payment')!.occurrence).toMatchObject({ on: '2027-04-22', state: 'upcoming' });
    await expect(correct('paid', '2027-03-10')).rejects.toSatisfy((e) => message(e) === 'noLongerValid');
    const again = await at();
    await l.api('layla').outgoing.outcome.mutate({ id: again.id, version: again.version, outcome: 'paid', on: '2027-03-10' });
    await correct('invoice', '2027-03-10');
    expect((await at()).page).toMatchObject({ dueOn: '2027-04-24', outcome: 'paid', outcomeOn: '2027-03-10' });
    const said = (await l.owner.query("select action, actor_user_id, details from audit_event where subject_id = $1 and action like 'outgoing.correct%' order by (details->>'version')::int", [requestId])).rows as { action: string; actor_user_id: string; details: { was: string; now?: string } }[];
    expect(said.map(({ action, details }) => [action, details.was, details.now ?? null])).toEqual([
      ['outgoing.correct_invoice', '2027-03-10', '2027-03-08'],
      ['outgoing.correct_paid', '2027-03-10', null],
      ['outgoing.correct_invoice', '2027-03-08', '2027-03-10'],
    ]);
    expect(new Set(said.map((r) => r.actor_user_id)).size).toBe(1);
  });

  it('downloaded again, it is the very paper that was sent, whatever it, the project and the client are called by then', async () => {
    const names = (await l.owner.query('select (select name from project where id = $1) as project, (select name from party where id = $2) as client', [P, DEMO.partyClient])).rows[0] as { project: string; client: string };
    const call = async (project: string, client: string) => {
      await l.owner.query('update project set name = $2 where id = $1', [P, project]);
      await l.owner.query('update party set name = $2 where id = $1', [DEMO.partyClient, client]);
    };
    await call('Qamar portal, second phase', 'Qamar Health Holding');
    try {
      for (const format of ['docx', 'pdf'] as const) expect([format, (await taken(format)).bytes.equals(before[format]!)]).toEqual([format, true]);
      // In a language it wasn't taken in before, it is made once, of what stands now.
      const arabic = async () => Buffer.from(await (await download((await l.api('hana').outgoing.exportLink.mutate({ id: requestId, format: 'pdf', language: 'ar' })).url)).arrayBuffer());
      expect((await arabic()).equals(await arabic())).toBe(true);
    } finally {
      await call(names.project, names.client);
    }
    expect((await filesKept()).map((f) => f.format)).toEqual(['docx', 'pdf', 'pdf']);
  });

  it('records answers received outside the app, a new delivery after defects, and removes a delivery recorded in error', async () => {
    const m3 = planId('m3');
    const d = await l.api('hana').acceptance.deliver.mutate({ taskId: m3, deliveredOn: '2027-02-10', reviewRuleId: rules['7.1'], payFactId: null });
    expect(d.reviewDue).toBe('2027-02-24');
    // An answer comes after the delivery, and no later than today.
    await expect(
      l.api('hana').acceptance.record.mutate({ id: d.id, version: d.version, answer: { kind: 'defects', on: '2027-02-09', note: 'Two interfaces fail.' } }),
    ).rejects.toSatisfy(because('beforeDelivery'));
    await expect(
      l.api('hana').acceptance.record.mutate({ id: d.id, version: d.version, answer: { kind: 'accepted', on: '2027-03-11', evidence: 'email', note: null } }),
    ).rejects.toSatisfy(because('dateInFuture'));
    const version = (await l.api('hana').acceptance.record.mutate({ id: d.id, version: d.version, answer: { kind: 'defects', on: '2027-02-15', note: 'Two interfaces fail.' } })).version;
    await expect(
      l.api('hana').acceptance.record.mutate({ id: d.id, version, answer: { kind: 'accepted', on: '2027-02-16', evidence: 'email', note: null } }),
    ).rejects.toSatisfy((e) => message(e) === 'alreadyAnswered');
    // Delivered again after the defects were listed, and no later than today.
    await expect(l.api('hana').acceptance.deliverAgain.mutate({ id: d.id, version, deliveredOn: '2027-02-14' })).rejects.toSatisfy(because('beforeDefects'));
    await expect(l.api('hana').acceptance.deliverAgain.mutate({ id: d.id, version, deliveredOn: '2027-03-11' })).rejects.toSatisfy(because('dateInFuture'));
    const again = await l.api('hana').acceptance.deliverAgain.mutate({ id: d.id, version, deliveredOn: '2027-02-21' });
    expect(again.reviewDue).toBe('2027-03-07');
    const accepted = await l.api('hana').acceptance.record.mutate({ id: d.id, version: again.version, answer: { kind: 'accepted', on: '2027-03-01', evidence: 'email', note: null } });
    // No instalment was picked for it, so nothing is composed.
    expect(accepted.payment).toEqual({ ok: true, id: null });
    expect((await l.api('layla').acceptance.forTask.query({ taskId: m3 })).delivery).toMatchObject({ round: 2, status: 'accepted', evidence: 'email', deliveredOn: '2027-02-21' });
    await expect(l.api('layla').acceptance.remove.mutate({ id: d.id, version: accepted.version })).rejects.toSatisfy((e) => message(e) === 'alreadyAnswered');
    // The client's answer in the app cannot be forged by a manager's direct record.
    const m4 = await l.api('hana').acceptance.deliver.mutate({ taskId: planId('m4'), deliveredOn: '2027-03-01', reviewRuleId: null, payFactId: null });
    await expect(l.api('hana').acceptance.remove.mutate(m4)).rejects.toSatisfy((e) => message(e) === 'notAllowed');
    await l.api('layla').acceptance.remove.mutate(m4);
    expect((await l.api('layla').acceptance.forTask.query({ taskId: planId('m4') })).delivery).toBeNull();
  });

  it('counts a silent client as accepted only under a clause that says so, as it still says it', async () => {
    // A delivery rule that says nothing about silence.
    const plain = await l.api('layla').dates.save.mutate({
      projectId: P,
      rule: { ...toyRule(), mode: 'on_event', label: 'Review of the hosting plan', anchor: null, offset: { n: 10, unit: 'working_days', direction: 'after' }, event: 'delivery' },
    });
    const m4 = await l.api('hana').acceptance.deliver.mutate({ taskId: planId('m4'), deliveredOn: '2027-02-10', reviewRuleId: plain.id, payFactId: null });
    expect(m4.reviewDue).toBe('2027-02-24');
    expect((await l.api('layla').acceptance.forTask.query({ taskId: planId('m4') })).delivery!.actions.countAsAccepted).toBe(false);
    await expect(l.api('layla').acceptance.countAsAccepted.mutate({ id: m4.id, version: m4.version, deemedOn: '2027-03-01' })).rejects.toSatisfy(
      (e) => message(e) === 'deemedNeedsClause',
    );
    // Under clause 7.3, but the clause was corrected since the rule was confirmed.
    const m5 = await l.api('hana').acceptance.deliver.mutate({ taskId: planId('m5'), deliveredOn: '2027-02-10', reviewRuleId: rules['7.1'], payFactId: null });
    const clause = await fact(l, 'acceptance_criterion', 'deemed accepted');
    const corrected = await l.api('layla').reading.review.mutate({ action: 'correct', itemId: clause.id, version: clause.version, fields: { ...clause.fields, measurable: false } });
    expect((await l.api('layla').acceptance.forTask.query({ taskId: planId('m5') })).delivery).toMatchObject({ silence: { state: 'changed' }, actions: { countAsAccepted: false } });
    await expect(l.api('layla').acceptance.countAsAccepted.mutate({ id: m5.id, version: m5.version, deemedOn: '2027-03-01' })).rejects.toSatisfy(
      (e) => message(e) === 'evidenceChanged',
    );
    await l.api('layla').reading.review.mutate({ action: 'correct', itemId: clause.id, version: corrected.version, fields: clause.fields });
    // Code never picks the day, and a day that has not come is refused.
    await expect(l.api('layla').acceptance.countAsAccepted.mutate({ id: m5.id, version: m5.version, deemedOn: '2027-03-11' })).rejects.toSatisfy(because('dateInFuture'));
    const counted = await l.api('layla').acceptance.countAsAccepted.mutate({ id: m5.id, version: m5.version, deemedOn: '2027-03-01' });
    expect(counted.payment).toEqual({ ok: true, id: null });
    expect((await l.api('layla').acceptance.forTask.query({ taskId: planId('m5') })).delivery).toMatchObject({ status: 'deemed', deemedOn: '2027-03-01' });
  });

  it('a share that was asked for by hand can still be the payment of its delivery, and is asked for once', async () => {
    const warranty = await instalment(l, 'End of the warranty period');
    const event = await l.api('layla').payments.fromEvent.mutate({ projectId: P, payFactId: warranty.id, on: '2027-03-01', note: 'The warranty period ended.' });
    if (!event.ok) throw new Error(event.problem);
    const handover = { taskId: planId('handover'), deliveredOn: '2027-03-10', reviewRuleId: null, payFactId: warranty.id };
    const handed = () => l.api('layla').acceptance.forTask.query({ taskId: handover.taskId });
    expect((await handed()).paymentTerms.find((t) => t.fact.id === warranty.id)).toMatchObject({ releasedWith: null, asked: { status: 'draft', sentOn: null } });
    const first = await l.api('hana').acceptance.deliver.mutate(handover);
    expect((await handed()).delivery).toMatchObject({ request: { id: event.id, status: 'draft' }, unrequested: null });
    // Another milestone's delivery can't have it: it says which one does.
    expect((await l.api('layla').acceptance.forTask.query({ taskId: planId('m6') })).paymentTerms.find((t) => t.fact.id === warranty.id)!.releasedWith).toBe((await handed()).task.name);
    await l.api('layla').acceptance.remove.mutate({ id: first.id, version: first.version });
    await l.api('layla').outgoing.cancel.mutate({ id: event.id, version: (await managerDoc('layla', event.id)).version });
    // A new one starts from the day and the words that were given for it, until a delivery claims the instalment.
    const { instead } = await managerDoc('layla', event.id);
    expect(instead).toMatchObject({ request: null, delivery: null, event: { factId: warranty.id, trigger: warranty.fields.trigger, on: '2027-03-01' } });
    const delivered = await l.api('hana').acceptance.deliver.mutate(handover);
    expect((await l.api('layla').acceptance.forTask.query({ taskId: planId('handover') })).delivery).toMatchObject({ id: delivered.id, status: 'delivered' });
    // Claimed by the delivery now, the instalment is refused to a second request for an event.
    await expect(l.api('layla').payments.fromEvent.mutate({ projectId: P, payFactId: warranty.id, on: '2027-03-01', note: 'The warranty period ended.' })).rejects.toSatisfy(
      because('instalmentClaimed'),
    );
    expect((await managerDoc('layla', event.id)).instead).toEqual({ request: null, delivery: null, event: null });
  });

  it('lists the project’s deliveries for the Overview: those not answered in time, and accepted milestones still open in the plan', async () => {
    const all = await l.api('hana').acceptance.forProject.query({ projectId: P });
    const tasks = (await l.owner.query('select a.id, t.id as task_id, t.status from acceptance a join plan_task t on t.id = a.task_id where a.project_id = $1', [P])).rows;
    expect(all.deliveries.map((d) => d.id).sort()).toEqual(tasks.map((t) => t.id).sort());
    const byTask = (id: string) => all.deliveries.find((d) => d.task.id === id)!;
    expect(byTask(M2)).toMatchObject({ status: 'accepted', deliveredOn: '2027-03-10', partyName: 'Qamar Health Cluster', request: { id: requestId, sequence: 1, status: 'sent' } });
    // The hosting plan's review ended on 24 February with no answer: the one delivery not answered in time.
    expect(byTask(planId('m4'))).toMatchObject({ status: 'delivered', reviewDue: '2027-02-24', reviewState: 'ended' });
    expect(byTask(planId('handover'))).toMatchObject({ status: 'delivered', reviewDue: null, reviewState: 'no_window' });
    expect(all.unansweredInTime).toBe(1);
    const open = tasks.filter((t) => t.status !== 'done' && ['accepted', 'deemed'].includes(all.deliveries.find((d) => d.id === t.id)!.status)).map((t) => t.task_id);
    expect(all.acceptedStillOpen.map((t) => t.taskId).sort()).toEqual(open.sort());
    // The end of the acceptance testing counts as accepted since the client was silent, which is said of it.
    expect(all.acceptedStillOpen).toContainEqual(expect.objectContaining({ taskId: planId('m5'), acceptedOn: '2027-03-01', deemed: true }));
    for (const who of NON_MANAGERS) await expect(l.api(who).acceptance.forProject.query({ projectId: P }), who).rejects.toSatisfy(refused);
  });

  it('a percentage and an amount that disagree wait for the project manager’s choice; code composes the one they choose', async () => {
    // The Go-live term corrected to name an amount beside its 30%, which is SAR 1,440,000 of the fee.
    const goLive = await instalment(l, 'Go-live');
    await l.api('layla').reading.review.mutate({ action: 'correct', itemId: goLive.id, version: goLive.version, fields: { ...goLive.fields, amount: 1000000, currency: 'SAR' } });
    const m6 = await l.api('hana').acceptance.deliver.mutate({ taskId: planId('m6'), deliveredOn: '2027-03-01', reviewRuleId: null, payFactId: goLive.id });
    const accepted = await l.api('hana').acceptance.record.mutate({ id: m6.id, version: m6.version, answer: { kind: 'accepted', on: '2027-03-04', evidence: 'email', note: null } });
    expect(accepted.payment).toEqual({ ok: false, problem: 'choose_method' });
    expect((await l.api('hana').dates.prepare.mutate({ projectId: P })).waiting).toEqual([{ acceptanceId: m6.id, problem: 'choose_method' }]);
    expect(await l.api('hana').payments.fromAcceptance.mutate({ acceptanceId: m6.id })).toEqual({ ok: false, problem: 'choose_method' });
    await expect(l.api('hana').payments.fromAcceptance.mutate({ acceptanceId: m6.id, method: 'amount' })).rejects.toSatisfy((e) => message(e) === 'notAllowed');
    // The milestone's own page and its share in the contract say what it waits for, with both sums; nothing asks for the day it happened.
    const sums = { percent: 30, percentage: '144000000', amount: '100000000', currency: 'SAR', digits: 2 };
    const unrequested = async (who: 'hana' | 'layla') => (await l.api(who).acceptance.forTask.query({ taskId: planId('m6') })).delivery!.unrequested;
    const share = async (who: 'hana' | 'layla') => (await l.api(who).contractPage.view.query({ projectId: P })).shares.find((s) => s.trigger.includes('Go-live'))!;
    expect(await unrequested('hana')).toEqual({ acceptanceId: m6.id, cancelled: null, problem: 'choose_method', choice: sums });
    expect(await share('layla')).toMatchObject({ request: null, delivery: { unrequested: { acceptanceId: m6.id, problem: 'choose_method', choice: sums } } });
    // Today names it for the project manager, and for nobody else.
    const onToday = async (who: 'hana' | 'layla') => (await l.api(who).matters.list.query({ projectId: P })).later.filter((r) => r.milestone);
    expect(await onToday('layla')).toEqual([{ key: `payment-${planId('m6')}`, kind: 'sum', count: 1, milestone: { taskId: planId('m6'), name: 'Go-live' } }]);
    expect(await onToday('hana')).toEqual([]);
    const composed = await l.api('layla').payments.fromAcceptance.mutate({ acceptanceId: m6.id, method: 'amount' });
    if (!composed.ok || !composed.id) throw new Error('expected a payment request');
    expect(await unrequested('layla')).toBeNull();
    expect(await onToday('layla')).toEqual([]);
    expect((await share('layla')).delivery).toEqual({ unrequested: null });
    let doc = await managerDoc('layla', composed.id);
    expect(doc.instead).toBeNull();
    expect(doc.method).toBe('amount');
    expect(docText(doc.doc)).toContain('Amount requested: SAR 1,000,000');
    expect((await l.api('layla').dates.prepare.mutate({ projectId: P })).waiting).toEqual([]);
    // Changing the choice is the project manager's too.
    await expect(l.api('hana').outgoing.edit.mutate({ id: composed.id, version: doc.version, patch: { method: 'percentage' } })).rejects.toSatisfy(
      (e) => message(e) === 'notAllowed',
    );
    expect(await l.api('layla').outgoing.edit.mutate({ id: composed.id, version: doc.version, patch: { method: 'percentage' } })).toMatchObject({ ok: true });
    doc = await managerDoc('layla', composed.id);
    expect(doc.method).toBe('percentage');
    expect(docText(doc.doc)).toContain('Amount requested: SAR 1,440,000');
    // Cancelled by the project manager, it is not composed again on opening; they compose it again by hand.
    await l.api('layla').outgoing.cancel.mutate({ id: composed.id, version: doc.version });
    expect(await l.api('hana').dates.prepare.mutate({ projectId: P })).toMatchObject({ composed: 0, waiting: [] });
    expect((await l.owner.query('select status from outgoing where acceptance_id = $1', [m6.id])).rows).toEqual([{ status: 'cancelled' }]);
    // It isn't on Today either: that was their decision.
    expect(await onToday('layla')).toEqual([]);
    // Where they meet it: the milestone, its share in the contract, and the page of the request they cancelled.
    const sequence = doc.sequence;
    expect(await unrequested('layla')).toEqual({ acceptanceId: m6.id, cancelled: sequence, problem: 'choose_method', choice: sums });
    expect((await share('layla')).delivery!.unrequested).toMatchObject({ cancelled: sequence });
    // Beside the contract's dates the share says which one was cancelled, and with a new one there are both.
    const requests = async () => (await l.api('layla').dates.view.query({ projectId: P })).instalments.find((i) => i.fact.label.includes('Go-live'))!.requests;
    expect(await requests()).toEqual([{ id: composed.id, sequence, status: 'cancelled', sentOn: null, outcome: null, outcomeOn: null, fromDelivery: true }]);
    expect((await managerDoc('layla', composed.id)).instead).toEqual({ request: null, delivery: await unrequested('layla'), event: null });
    const again = await l.api('layla').payments.fromAcceptance.mutate({ acceptanceId: m6.id, method: 'amount' });
    if (!again.ok || !again.id) throw new Error('expected a payment request');
    expect(again.id).not.toBe(composed.id);
    doc = await managerDoc('layla', again.id);
    expect(docText(doc.doc)).toContain('Amount requested: SAR 1,000,000');
    expect(await unrequested('layla')).toBeNull();
    expect((await requests()).map((r) => [r.sequence, r.status])).toEqual([[sequence, 'cancelled'], [doc.sequence, 'draft']]);
    expect((await managerDoc('layla', composed.id)).instead).toEqual({ request: { id: again.id, sequence: doc.sequence }, delivery: null, event: null });

    // It was cancelled because the term was read wrong. Once that is put right, what they ask for by hand follows it, and
    // nobody else's does: to the co-manager the term has changed since the delivery.
    await l.api('layla').outgoing.cancel.mutate({ id: again.id, version: doc.version });
    const read = await instalment(l, 'Go-live');
    await l.api('layla').reading.review.mutate({ action: 'correct', itemId: read.id, version: read.version, fields: { ...read.fields, amount: null, currency: null } });
    expect(await unrequested('hana')).toMatchObject({ cancelled: doc.sequence, problem: 'instalment_changed' });
    expect(await l.api('hana').payments.fromAcceptance.mutate({ acceptanceId: m6.id })).toEqual({ ok: false, problem: 'instalment_changed' });
    expect(await unrequested('layla')).toEqual({ acceptanceId: m6.id, cancelled: doc.sequence, problem: null, choice: null });
    const right = await l.api('layla').payments.fromAcceptance.mutate({ acceptanceId: m6.id });
    if (!right.ok || !right.id) throw new Error('expected a payment request');
    doc = await managerDoc('layla', right.id);
    expect(docText(doc.doc)).toContain('Amount requested: SAR 1,440,000');
    expect(doc.sources.map((s) => s.state)).not.toContain('changed');
    expect(await l.api('layla').outgoing.approve.mutate({ id: right.id, version: doc.version })).toMatchObject({ version: expect.any(Number) });
  });
});

describe('who sees what, and other organisations', () => {
  it('everyone but the managers is refused every action on the project’s own delivery, payment request and dates', async () => {
    const rule = toyRule();
    const report = { id: rules['6.2'], version: 1 };
    const sent = { id: requestId, version: 1 };
    const handbook = await fact(l, 'deliverable', 'Operations handbook');
    const goLive = (await instalment(l, 'Go-live')).id;
    const p = await passage(l, '10.1');
    for (const who of NON_MANAGERS) {
      const api = l.api(who);
      const attempts: Record<string, () => Promise<unknown>> = {
        'outgoing.list': () => api.outgoing.list.query({ projectId: P, view: 'outgoing' }),
        'outgoing.edit': () => api.outgoing.edit.mutate({ ...sent, patch: { note: 'Changed' } }),
        'outgoing.composeAgain': () => api.outgoing.composeAgain.mutate(sent),
        'outgoing.approve': () => api.outgoing.approve.mutate(sent),
        'outgoing.reopen': () => api.outgoing.reopen.mutate(sent),
        'outgoing.cancel': () => api.outgoing.cancel.mutate(sent),
        'outgoing.markSent': () => api.outgoing.markSent.mutate({ ...sent, sentOn: '2027-03-10', share: [] }),
        'outgoing.invoiceReceived': () => api.outgoing.invoiceReceived.mutate({ ...sent, on: '2027-03-10' }),
        'outgoing.outcome': () => api.outgoing.outcome.mutate({ ...sent, outcome: 'paid', on: '2027-03-10' }),
        'outgoing.correctDay': () => api.outgoing.correctDay.mutate({ ...sent, which: 'paid', on: null }),
        'outgoing.exportLink': () => api.outgoing.exportLink.mutate({ id: requestId, format: 'pdf', language: 'en' }),
        'outgoing.text': () => api.outgoing.text.mutate({ id: requestId, language: 'en' }),
        'payments.fromAcceptance': () => api.payments.fromAcceptance.mutate({ acceptanceId: delivery.id }),
        'payments.fromEvent': () => api.payments.fromEvent.mutate({ projectId: P, payFactId: goLive, on: '2027-03-01', note: 'Go-live happened.' }),
        'acceptance.record': () => api.acceptance.record.mutate({ ...delivery, answer: { kind: 'defects', on: '2027-03-10', note: null } }),
        'acceptance.deliverAgain': () => api.acceptance.deliverAgain.mutate({ ...delivery, deliveredOn: '2027-03-10' }),
        'acceptance.share': () => api.acceptance.share.mutate(delivery),
        'acceptance.countAsAccepted': () => api.acceptance.countAsAccepted.mutate({ ...delivery, deemedOn: '2027-03-10' }),
        'acceptance.remove': () => api.acceptance.remove.mutate(delivery),
        'acceptance.takeBack': () => api.acceptance.takeBack.mutate({ ...delivery, what: 'delivery' }),
        'acceptance.takeBack an answer': () => api.acceptance.takeBack.mutate({ ...delivery, what: 'answer' }),
        'acceptance.forProject': () => api.acceptance.forProject.query({ projectId: P }),
        'dates.propose': () => api.dates.propose.query({ projectId: P, factId: handbook.id }),
        'dates.fromClause': () => api.dates.fromClause.query({ projectId: P, passageId: p.id, quote: CHANGE_QUOTE }),
        'dates.preview': () => api.dates.preview.query({ projectId: P, rule }),
        'dates.save': () => api.dates.save.mutate({ projectId: P, rule }),
        'dates.save an existing rule': () => api.dates.save.mutate({ projectId: P, ...report, rule }),
        'dates.keepOff': () => api.dates.keepOff.mutate({ projectId: P, factId: handbook.id, note: 'Not needed' }),
        'dates.mark': () => api.dates.mark.mutate({ ruleId: report.id, occursOn: '2027-03-11', status: 'done' }),
        'dates.unmark': () => api.dates.unmark.mutate({ ruleId: report.id, occursOn: '2027-03-11' }),
        'dates.stop': () => api.dates.stop.mutate(report),
      };
      for (const [name, attempt] of Object.entries(attempts)) await expect(attempt(), `${who}: ${name}`).rejects.toSatisfy(refused);
    }
  });

  it('nothing of another organisation is found', async () => {
    await expect(l.api('layla').outgoing.get.query({ projectId: OTHER.project, id: OTHER.outgoing })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    await expect(l.api('layla').outgoing.approve.mutate({ id: OTHER.outgoing, version: 1 })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    await expect(l.api('layla').outgoing.exportLink.mutate({ id: OTHER.outgoing, format: 'pdf', language: 'en' })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    await expect(l.api('layla').acceptance.share.mutate({ id: OTHER.acceptance, version: 1 })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    await expect(l.api('layla').dates.stop.mutate({ id: OTHER.rule, version: 1 })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    await expect(l.api('layla').dates.view.query({ projectId: OTHER.project })).rejects.toSatisfy(refused);
    await expect(l.api('layla').contract.setup.query({ projectId: OTHER.project })).rejects.toSatisfy(refused);
    expect((await l.api('layla').deputy.actions.query({ projectId: OTHER.project })).actions).toEqual([]);
    const link = signLink(l.env.FILE_SIGNING_SECRET, 'outgoing', { id: OTHER.outgoing, format: 'pdf', language: 'en', userId: DEMO.users.layla.id, orgId: DEMO.org });
    expect((await download(link)).status).toBe(404);
  });
});

describe('what Deputy did', () => {
  it('every job that exists writes one row, with ids, counts and a fingerprint only; events say what became of it', async () => {
    // The plan set: drafted, drafted again, approved; a new version challenged; the kickoff outline.
    await l.api('layla').plans.draft.mutate({ projectId: P, kinds: ['charter'], language: 'en' });
    await l.built.worker.drain();
    await l.api('layla').plans.draft.mutate({ projectId: P, kinds: ['charter'], language: 'en' });
    await l.built.worker.drain();
    const charter = await l.api('layla').plans.get.query({ projectId: P, kind: 'charter' });
    await l.api('layla').plans.approve.mutate({ versionId: charter.version!.id, rowVersion: charter.version!.rowVersion, withoutReview: true });
    const next = await l.api('layla').plans.newVersion.mutate({ documentId: charter.documentId! });
    await l.api('layla').plans.challenge.mutate({ versionId: next.versionId });
    await l.built.worker.drain();
    await l.api('layla').kickoff.draft.mutate({ projectId: P, kind: 'kickoff_outline' });
    await l.built.worker.drain();
    // The client email: drafted, drafted again, and marked sent by the project manager.
    for (let i = 0; i < 2; i++) {
      await l.api('layla').kickoff.draft.mutate({ projectId: P, kind: 'client_email' });
      await l.built.worker.drain();
    }
    const kickoff = await l.api('layla').kickoff.state.query({ projectId: P });
    if (!kickoff.visible) throw new Error('expected the kickoff drafts');
    const email = kickoff.drafts.find((d) => d.kind === 'client_email')!.draft!;
    await l.api('layla').kickoff.markSent.mutate({ projectId: P, rowVersion: email.rowVersion });
    // A progress draft the team member confirms in a check-in; after a newer comment, the next one set aside.
    await l.api('yousef').commitments.prepareDrafts.mutate({ projectId: P });
    await l.built.worker.drain();
    const confirmed = (await l.api('yousef').commitments.drafts.query({ projectId: P })).find((x) => x.state === 'ready')!;
    await l.api('yousef').commitments.checkIn.mutate({
      projectId: P,
      taskId: confirmed.taskId,
      personId: DEMO.people.yousef,
      confidence: 'likely',
      note: confirmed.note,
      draftId: confirmed.id,
    });
    await l.api('yousef').tasks.addComment.mutate({ taskId: confirmed.taskId, body: 'Section 5 is written; the interface specification arrived today.' });
    await l.api('yousef').commitments.prepareDrafts.mutate({ projectId: P });
    await l.built.worker.drain();
    const draft = (await l.api('yousef').commitments.drafts.query({ projectId: P })).find((x) => x.state === 'ready' && x.taskId === confirmed.taskId)!;
    await l.api('yousef').commitments.setAsideDraft.mutate({ draftId: draft.id, version: draft.version });
    // A brief's topic, picked again: the second answer replaces the first.
    const brief = await l.api('layla').briefs.create.mutate({ projectId: P, with: 'team', meetsOn: '2027-03-11', language: 'en' });
    await l.built.worker.drain();
    const picked = await l.api('layla').briefs.get.query({ briefId: brief.id });
    await l.api('layla').briefs.chooseTopic.mutate({ briefId: brief.id, version: picked.version, language: 'en' });
    await l.built.worker.drain();

    const actions = (
      await l.owner.query(
        `select a.job_id, a.task, a.subject_type, a.status, a.model, a.input_key, a.proposal, a.kept, a.dropped, a.requested_by,
                coalesce((select array_agg(e.event::text order by e.created_at) from assistant_action_event e where e.action_id = a.id), '{}') as events
         from assistant_action a where a.project_id = $1 order by a.created_at, a.id`,
        [P],
      )
    ).rows;
    expect(actions.map((a) => [a.task, a.subject_type, a.status])).toEqual([
      ['read_documents', 'extraction_run', 'succeeded'],
      ['read_documents', 'extraction_run', 'succeeded'],
      ['draft_plan', 'plan_run', 'succeeded'],
      ['draft_plan', 'plan_run', 'succeeded'],
      ['challenge_plan', 'plan_run', 'succeeded'],
      ['draft_kickoff', 'kickoff_draft', 'succeeded'],
      ['draft_kickoff', 'kickoff_draft', 'succeeded'],
      ['draft_kickoff', 'kickoff_draft', 'succeeded'],
      ...actions.filter((a) => a.task === 'draft_progress').map(() => ['draft_progress', 'progress_draft', 'succeeded']),
      ['brief_topic', 'meeting_brief', 'succeeded'],
      ['brief_topic', 'meeting_brief', 'succeeded'],
    ]);
    expect(actions.filter((a) => a.task === 'draft_progress').length).toBeGreaterThan(0);
    for (const a of actions) {
      expect(a).toMatchObject({ model: FIXTURE_MODEL, proposal: null });
      expect(a.input_key).toMatch(/^[0-9a-f]{64}$/);
    }
    expect(actions.filter((a) => a.task === 'draft_plan').map((a) => a.events)).toEqual([['superseded'], ['approved']]);
    // A reading and a brief's topic have no approval step: the latest stands, and each earlier one was replaced by it.
    expect(actions.filter((a) => a.task === 'read_documents').map((a) => a.events)).toEqual([['superseded'], []]);
    expect(actions.filter((a) => a.task === 'brief_topic').map((a) => a.events)).toEqual([['superseded'], []]);
    // The outline, untouched; the first email replaced by the second, which the project manager sent.
    expect(actions.filter((a) => a.task === 'draft_kickoff').map((a) => a.events)).toEqual([[], ['superseded'], ['approved']]);
    const progress = actions.filter((a) => a.subject_type === 'progress_draft' && a.events.length > 0).map((a) => a.events);
    expect(progress).toHaveLength(2);
    expect(progress).toEqual(expect.arrayContaining([['approved'], ['rejected']]));
    // One row per job, and no job without its row.
    const jobs = (await l.owner.query("select id from job where org_id = $1 and kind <> 'parse_document' and status = 'done'", [DEMO.org])).rows.map((j) => j.id).sort();
    expect(actions.map((a) => a.job_id).sort()).toEqual(jobs);
    const stored = JSON.stringify(actions);
    expect(stored).not.toContain('Qamar');
    expect(stored).not.toContain('solution design');

    // The panel: the managers read all of it; the team and the sponsor their own; nobody else any.
    const panel = await l.api('hana').deputy.actions.query({ projectId: P });
    expect(panel.actions).toHaveLength(actions.length);
    expect(panel.actions.every((a) => a.handWritten)).toBe(true);
    // Each is dated with the project's day: run on the real calendar's today, under a clock pinned to 10 March 2027.
    expect(new Set(panel.actions.map((a) => a.on))).toEqual(new Set([TODAY]));
    expect(panel.actions.find((a) => a.task === 'draft_plan' && a.outcome === 'approved')).toBeDefined();
    expect(JSON.stringify(panel)).not.toContain(FIXTURE_MODEL);
    expect(panel.nextCursor).toBeNull();
    const own = await l.api('yousef').deputy.actions.query({ projectId: P });
    expect(own.actions.length).toBeGreaterThan(0);
    expect(own.actions.every((a) => a.task === 'draft_progress' && a.requestedBy === 'Yousef Karim')).toBe(true);
    for (const who of ['omar', 'salma', 'rami', 'faris', 'maha', 'noura'] as const) expect((await l.api(who).deputy.actions.query({ projectId: P })).actions, who).toEqual([]);
  });

  it('a job that stops once Deputy was asked logs the input it sent, with the model and prompt version', async () => {
    l.refusing.add('draft_kickoff_outline');
    l.refusing.add('brief_topic');
    try {
      await l.api('layla').kickoff.draft.mutate({ projectId: P, kind: 'kickoff_outline' });
      await l.api('layla').briefs.create.mutate({ projectId: P, with: 'team', meetsOn: '2027-03-14', language: 'en' });
      await l.built.worker.drain();
    } finally {
      l.refusing.clear();
    }
    const failed = (
      await l.owner.query(
        `select a.task, a.error, a.model, a.prompt_version, a.input_key, a.input_tokens, a.output_tokens, j.subject_id
         from assistant_action a join job j on j.id = a.job_id where a.project_id = $1 and a.status = 'failed' order by a.created_at, a.id`,
        [P],
      )
    ).rows;
    expect(failed.map((a) => [a.task, a.error, a.model])).toEqual([
      ['draft_kickoff', 'refused', FIXTURE_MODEL],
      ['brief_topic', 'refused', FIXTURE_MODEL],
    ]);
    for (const a of failed) {
      expect(a.prompt_version, a.task).toEqual(expect.any(String));
      // A provider that refuses reports no token counts.
      expect([a.input_tokens, a.output_tokens], a.task).toEqual([0, 0]);
    }
    // The fingerprint is of what was sent, never of the job's subject.
    for (const a of failed) {
      expect(a.input_key, a.task).toMatch(/^[0-9a-f]{64}$/);
      expect(a.input_key, a.task).not.toBe(inputKey({ run: a.subject_id }));
      expect(a.input_key, a.task).not.toBe(inputKey({ subject: a.subject_id }));
    }
  });

  it('a job that stops before Deputy is asked logs that it failed, with no fingerprint and no model', async () => {
    // A progress draft asked for, then a newer comment before the job runs: its evidence changed, so Deputy is never asked.
    const taskId = (await l.owner.query('select task_id from progress_draft where person_id = $1 order by created_at desc limit 1', [DEMO.people.yousef])).rows[0].task_id as string;
    await l.api('yousef').tasks.addComment.mutate({ taskId, body: 'The data model section is drafted.' });
    expect((await l.api('yousef').commitments.prepareDrafts.mutate({ projectId: P })).queued).toBeGreaterThan(0);
    await l.api('yousef').tasks.addComment.mutate({ taskId, body: 'The data model section is reviewed.' });
    await l.built.worker.drain();
    const stopped = (
      await l.owner.query(
        `select a.error, a.model, a.input_key, a.input_tokens from assistant_action a join job j on j.id = a.job_id
         where a.project_id = $1 and a.task = 'draft_progress' and a.status = 'failed'`,
        [P],
      )
    ).rows;
    expect(stopped).toEqual([{ error: 'evidence_changed', model: null, input_key: null, input_tokens: 0 }]);
  });

  it('a reading the worker gives up on logs the documents as sent only once a step was answered', async () => {
    // A fault on the last attempt stops the reading, as the worker gives up on it.
    const stopAt = async (task: string) => {
      l.breaking.add(task);
      try {
        const { runId } = await l.api('layla').reading.start.mutate({ projectId: P });
        await l.owner.query("update job set attempts = $1 where subject_id = $2 and kind = 'read_documents'", [MAX_ATTEMPTS - 1, runId]);
        await l.built.worker.drain();
        return (
          await l.owner.query(
            `select r.status, a.status as logged, a.error, a.model, a.input_key from extraction_run r join assistant_action a on a.subject_id = r.id where r.id = $1`,
            [runId],
          )
        ).rows;
      } finally {
        l.breaking.delete(task);
      }
    };
    // Stopped before the first step was answered: Deputy was never asked, so nothing is fingerprinted.
    expect(await stopAt('extract_contract')).toEqual([{ status: 'failed', logged: 'failed', error: 'internal', model: null, input_key: null }]);
    // Stopped after the facts were read: the documents were sent, so their fingerprint is logged with the model.
    const later = await stopAt('find_issues');
    expect(later).toEqual([{ status: 'failed', logged: 'failed', error: 'internal', model: FIXTURE_MODEL, input_key: expect.stringMatching(/^[0-9a-f]{64}$/) }]);
  });
});

describe('a share asked for by hand before its delivery', () => {
  it('is the payment of that delivery once it is accepted: its request stands, and no other is drafted', async () => {
    const taskId = planId('handover');
    const handed = () => l.api('layla').acceptance.forTask.query({ taskId });
    const before = (await handed()).delivery!;
    await l.api('layla').acceptance.remove.mutate({ id: before.id, version: before.version });
    const warranty = await instalment(l, 'End of the warranty period');
    const event = await l.api('layla').payments.fromEvent.mutate({ projectId: P, payFactId: warranty.id, on: '2027-03-01', note: 'The warranty period ended.' });
    if (!event.ok) throw new Error(event.problem);
    const given = await l.api('hana').acceptance.deliver.mutate({ taskId, deliveredOn: '2027-03-10', reviewRuleId: null, payFactId: warranty.id });
    // It goes on as it was: the database lets it be approved and sent beside the delivery.
    await l.api('layla').outgoing.approve.mutate({ id: event.id, version: (await managerDoc('layla', event.id)).version });
    const accepted = await l.api('hana').acceptance.record.mutate({ id: given.id, version: given.version, answer: { kind: 'accepted', on: '2027-03-10', evidence: 'email', note: null } });
    expect(accepted.payment).toEqual({ ok: true, id: null });
    expect((await l.api('layla').dates.prepare.mutate({ projectId: P })).waiting.map((x) => x.acceptanceId)).not.toContain(given.id);
    expect((await handed()).delivery).toMatchObject({ status: 'accepted', request: { id: event.id, status: 'approved' }, unrequested: null });
    expect((await l.api('layla').acceptance.forProject.query({ projectId: P })).deliveries.find((d) => d.id === given.id)).toMatchObject({ request: { id: event.id, status: 'approved' } });
    // Cancelled after the delivery, it is the project manager's own word: none is made in its place until they ask.
    await l.api('layla').outgoing.cancel.mutate({ id: event.id, version: (await managerDoc('layla', event.id)).version });
    await l.api('layla').dates.prepare.mutate({ projectId: P });
    const { sequence } = await managerDoc('layla', event.id);
    expect((await handed()).delivery).toMatchObject({ request: null, unrequested: { acceptanceId: given.id, cancelled: sequence, problem: null } });
  });
});

describe('what the project manager notes of a payment', () => {
  it('is told to nobody its request was sent to, on any page', async () => {
    const NOTE = 'Salma told me on the phone.';
    const signature = (await l.owner.query<{ id: string; version: number }>("select id, version from contract_item where project_id = $1 and fields->>'trigger' = 'Signature' and review_status = 'rejected' order by reviewed_at desc", [P])).rows[0]!;
    const opened = await l.api('layla').reading.review.mutate({ action: 'reopen', itemId: signature.id, version: signature.version });
    await l.api('layla').reading.review.mutate({ action: 'confirm', itemId: signature.id, version: opened.version });
    const event = await l.api('layla').payments.fromEvent.mutate({ projectId: P, payFactId: signature.id, on: '2026-12-01', note: NOTE });
    if (!event.ok) throw new Error(event.problem);
    const { version } = await l.api('layla').outgoing.approve.mutate({ id: event.id, version: (await managerDoc('layla', event.id)).version });
    await l.api('layla').outgoing.markSent.mutate({ id: event.id, version, sentOn: TODAY, share: ['sponsor'] });
    expect((await managerDoc('layla', event.id)).kept).toBe(NOTE);

    for (const who of ['salma', 'omar'] as const) {
      const api = l.api(who);
      const told = new Map<string, unknown>([
        ['the request', await getDoc(who, event.id)],
        ['today', await api.today.project.query({ projectId: P })],
        ['matters', await api.matters.list.query({ projectId: P })],
        ['what they were sent', await api.reports.list.query({ projectId: P, view: 'sent' })],
        ['search', await api.search.find.query({ projectId: P, query: 'phone', browse: [] })],
      ]);
      for (const space of ['today', 'plan', 'run'] as const) told.set(`what changed on ${space}`, await api.since.list.query({ projectId: P, space }));
      expect([...told].filter(([, answer]) => JSON.stringify(answer).includes('on the phone')).map(([page]) => `${who}: ${page}`)).toEqual([]);
      expect([who, JSON.stringify(told.get('the request')).includes('10% of the fee: Signature')]).toEqual([who, true]);
    }
    // The client finds it on their Today until they have opened it, by the name of its share.
    const { matters } = await l.api('salma').matters.list.query({ projectId: P });
    expect(matters.flatMap((m) => (m.kind === 'given' ? [m.paper.title] : []))).toContain('10% of the fee: Signature');
  });
});

describe('the worker', () => {
  it('refuses a job of a kind it does not know, and hands it to no runner', async () => {
    const constraint = (await l.owner.query("select pg_get_constraintdef(oid) as def from pg_constraint where conname = 'job_kind_check'")).rows[0].def;
    await l.owner.query('alter table job drop constraint job_kind_check');
    try {
      const charterRun = (await l.owner.query("select id from plan_run where project_id = $1 and kind = 'draft' order by created_at limit 1", [P])).rows[0].id;
      const job = (
        await l.owner.query("insert into job (id, org_id, kind, subject_id, requested_by) values (app.uuidv7(), $1, 'no_such_kind', $2, $3) returning id", [
          DEMO.org,
          charterRun,
          DEMO.users.layla.id,
        ])
      ).rows[0].id;
      vi.mocked(runPlanJob).mockClear();
      const calls = l.calls.length;
      expect(await l.built.worker.runOnce()).toBe(true);
      expect(vi.mocked(runPlanJob)).not.toHaveBeenCalled();
      expect(l.calls.length).toBe(calls);
      expect((await l.owner.query('select status, last_error from job where id = $1', [job])).rows[0]).toEqual({ status: 'failed', last_error: UNKNOWN_KIND });
      expect(l.logs.some((line) => line.includes('"event":"job.unknown_kind"') && line.includes('"kind":"no_such_kind"') && line.includes(job))).toBe(true);
      await l.owner.query('delete from job where id = $1', [job]);
    } finally {
      await l.owner.query(`alter table job add constraint job_kind_check ${constraint}`);
    }
  });
});

describe('the logs', () => {
  it('hold no words of the contract, and no figure from it', () => {
    const logged = l.logs.join('');
    expect(l.logs.some((line) => line.includes('"event":"outgoing.export"'))).toBe(true);
    expect(logged).not.toContain('4,800,000');
    expect(logged).not.toContain('960,000');
    for (const clause of [...CONTRACT, ...ANNEX]) {
      // Every run of 13 characters (longer than 12) of every passage.
      for (let i = 0; i + 13 <= clause.text.length; i++) expect(logged.includes(clause.text.slice(i, i + 13)), clause.clauseRef ?? '').toBe(false);
    }
  });
});
