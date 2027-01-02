/**
 * The contract's calendar week by week (docs/living-plans.md 4.6 and 6.1): the J1 rules confirmed,
 * the solution design delivered on Wednesday 10 March 2027 with no answer from the client, then the
 * project's today moved to each Wednesday until 5 May 2027. Deputy's reading is replaced by the
 * HAND-WRITTEN end-to-end answers (apps/e2e/fixtures), never model output.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { CalendarRow } from '@almodeer/domain';
import { planId } from '../../../packages/db/seed/plan';
import { code, message } from './helpers';
import { confirmContract, confirmJ1Rules, fact, instalment, P, readAndConfirm, startLiving, stopLiving, type J1, type Living, type Who } from './living-setup';

let l: Living;
let rules: J1;
let delivery: { id: string; version: number };
/** The calendar with every fact confirmed and before any rule is: what each clause reads as, and nothing decided. */
let unsorted: Awaited<ReturnType<typeof page>>;
/** The same once the manager has kept one of the testing release's two dates in the plan, which then has both again. */
let oneKept: Awaited<ReturnType<typeof page>>;
const RELEASE = 'Release for user acceptance testing';
const M2 = planId('m2');

beforeAll(async () => {
  l = await startLiving();
  await readAndConfirm(l);
  await confirmContract(l);
  unsorted = await page();
  const task = (await l.api('layla').plan.get.query({ projectId: P })).tasks.find((t) => t.name === RELEASE)!;
  const settled = await l.api('layla').plan.updateTask.mutate({ taskId: task.id, version: task.version, altDeadline: null });
  oneKept = await page();
  await l.api('layla').plan.updateTask.mutate({ taskId: task.id, version: settled.version, altDeadline: task.altDeadline });
  rules = await confirmJ1Rules(l);
  const forTask = await l.api('hana').acceptance.forTask.query({ taskId: M2 });
  const pay = await instalment(l, 'Acceptance of the solution design document');
  const delivered = await l.api('hana').acceptance.deliver.mutate({ taskId: M2, deliveredOn: '2027-03-10', reviewRuleId: forTask.presetRuleId, payFactId: pay.id });
  delivery = { id: delivered.id, version: delivered.version };
}, 180_000);

afterAll(() => stopLiving(l));

type Groups = Record<string, CalendarRow[]>;
const page = () => l.api('layla').dates.view.query({ projectId: P });
const view = async () => (await page()).groups as Groups;
const ruleRows = (groups: Groups, ruleId: string) =>
  Object.entries(groups).flatMap(([group, rows]) => rows.filter((r) => r.rule?.id === ruleId).map((r) => ({ group, on: r.occurrence?.on ?? null, state: r.occurrence?.state ?? null, remindFrom: r.occurrence?.remindFrom ?? null })));
const reviewRow = (groups: Groups) =>
  Object.entries(groups).flatMap(([group, rows]) => rows.filter((r) => r.source === 'review').map((r) => ({ group, on: r.occurrence?.on, state: r.occurrence?.state })))[0];
const paymentRow = (groups: Groups) =>
  Object.entries(groups).flatMap(([group, rows]) => rows.filter((r) => r.source === 'payment').map((r) => ({ group, on: r.occurrence?.on, state: r.occurrence?.state, remindFrom: r.occurrence?.remindFrom, nonWorking: r.occurrence?.nonWorking })))[0];

/** What stays the same every week: the dates before the rules were confirmed, and the testing release's reminder. */
async function everyWeek(groups: Groups) {
  expect(groups.earlier!.filter((r) => r.source === 'rule').map((r) => [r.rule!.id, r.occurrence!.on])).toEqual([
    [rules['5.1'], '2027-01-17'],
    [rules['5.2'], '2027-02-07'],
    [rules['4.2'], '2027-02-24'],
  ]);
  expect(ruleRows(groups, rules['4.3'])).toEqual([{ group: 'later', on: '2027-06-15', state: 'upcoming', remindFrom: '2027-06-08' }]);
}

describe('the contract’s own dates, as the plan carries them', () => {
  const planRow = (groups: Groups, name: string) => Object.values(groups).flat().find((r) => r.source === 'plan' && r.label === name)!;

  it('gives the plan and What if the contract\u2019s own day behind a date that is the working day before it', async () => {
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    const { tasks } = await l.api('layla').plan.get.query({ projectId: P });
    expect(tasks.filter((t) => t.off).map((t) => [t.name, t.deadline, t.off])).toEqual([['Production environment ready', '2027-05-13', off]]);
    const { plan } = await l.api('layla').whatIf.get.query({ projectId: P, id: null });
    expect(plan.off).toEqual({ [tasks.find((t) => t.off)!.id]: off });
  });

  it('lists every contract date, whoever owes it, with its clause as the source', async () => {
    const groups = await view();
    // A task of 30 days that Bayan Hosting owes us, not a milestone we owe the client.
    expect(planRow(groups, 'Production environment ready')).toMatchObject({ owedBy: 'other', sourceLabel: { kind: 'written', source: 'Annex B, B.5' }, occurrence: { on: '2027-05-13', candidates: null, off: { on: '2027-05-15', by: '2027-05-13', holiday: false } } });
    expect(planRow(groups, 'Go-live')).toMatchObject({ owedBy: 'supplier', sourceLabel: { kind: 'written', source: 'Clause 4.4' }, occurrence: { on: '2027-08-31', off: null } });
    // The contract gives the kick-off no date, so its day is the plan's alone.
    expect(planRow(groups, 'Project kick-off')).toMatchObject({ group: 'earlier', sourceLabel: { kind: 'plan', taskName: 'Project kick-off' } });
    // The date gone by stands apart from those coming up. Its milestone was delivered on 10 March and waits for the client, so nothing about it is passed (E168).
    expect(planRow(groups, 'Solution design accepted')).toMatchObject({ group: 'earlier', occurrence: { on: '2027-03-07', state: 'marked', mark: null, delivered: { on: '2027-03-10', daysAfter: 3, to: 'client' } } });
    expect(groups.coming_up!.every((r) => r.occurrence!.on! >= '2027-03-10')).toBe(true);
  });

  it('gives both dates of the testing release while the contract holds two, and one once it is settled', async () => {
    const issue = (await l.api('layla').reading.findings.query({ projectId: P })).find((f) => f.title === 'Two dates for the testing release')!;
    expect(planRow(unsorted.groups, RELEASE)).toMatchObject({
      issueIds: [issue.id],
      occurrence: {
        on: '2027-06-15', issueIds: [issue.id],
        candidates: [{ date: '2027-06-15', clause: '4.3', document: null, nonWorking: false }, { date: '2027-06-22', clause: 'B.2', document: 'Annex B', nonWorking: false }],
      },
    });
    expect(planRow(oneKept.groups, RELEASE)).toMatchObject({ issueIds: [], occurrence: { on: '2027-06-15', candidates: null, issueIds: [] } });
  });

  it('gives the release one row once its rule is confirmed, with the plan’s task to open from it', async () => {
    const rows = Object.values(await view()).flat().filter((r) => r.label === RELEASE);
    expect(rows.map((r) => [r.source, r.rule?.id, r.planTask?.name])).toEqual([['rule', rules['4.3'], RELEASE]]);
  });

  it('leaves two of its criteria tied to no deliverable, and says which clauses they are', async () => {
    const scope = await l.api('layla').registerPages.deliverables.query({ projectId: P });
    expect(scope.deliverables).toHaveLength(5);
    expect(scope.unattached.map((c) => c.clause).sort()).toEqual(['7.2', '7.3']);
  });

  it('says what an undated clause reads as, and decides nothing by it', async () => {
    const undated = unsorted.groups.needs_a_date.find((r) => r.label === 'Solution design document')!;
    expect(undated).toMatchObject({ needs: 'rule', rule: null, occurrence: null });
    expect(unsorted.reads[undated.fact!.id]).toMatchObject({ on: '2027-02-24' });
    // A proposal is no date gone by: only the plan's own is, before and after.
    expect(unsorted.groups.passed.map((r) => r.label)).toEqual(['Solution design accepted']);
    // A clause that names no day, such as confidentiality, is read as none.
    const standing = unsorted.groups.needs_a_date.find((r) => r.sourceLabel.kind === 'clause' && r.sourceLabel.clause === '13.1')!;
    expect(unsorted.reads[standing.fact!.id]).toBeUndefined();
  });

  it('lists as instalments only the shares and amounts, and the days to pay apart', () => {
    expect(unsorted.instalments).toHaveLength(5);
    expect(unsorted.instalments.map((i) => i.fact.label)).not.toContain('Each valid invoice');
    expect(unsorted.paymentPeriods).toEqual([{ id: expect.any(String), trigger: 'Each valid invoice', days: 45, clause: '8.3' }]);
  });
});

describe('the calendar, week by week', () => {
  it('10 March: Coming up holds the 11 March report; the review of the design ends on 24 March', async () => {
    const groups = await view();
    await everyWeek(groups);
    const coming = await l.api('layla').dates.comingUp.query({ projectId: P });
    expect(coming.rows.some((r) => r.rule?.id === rules['6.2'] && r.occurrence?.on === '2027-03-11' && r.occurrence.state === 'window')).toBe(true);
    expect(reviewRow(groups)).toMatchObject({ on: '2027-03-24', state: 'upcoming' });
    const task = await l.api('layla').acceptance.forTask.query({ taskId: M2 });
    expect(task.delivery).toMatchObject({ reviewDue: '2027-03-24', reviewState: 'open', actions: { countAsAccepted: false, record: true, share: true } });
  });

  it('17 March: the review window, ending 24 March, is open', async () => {
    l.setToday('2027-03-17');
    const groups = await view();
    await everyWeek(groups);
    expect(reviewRow(groups)).toMatchObject({ group: 'coming_up', on: '2027-03-24', state: 'window' });
    expect((await l.api('layla').acceptance.forTask.query({ taskId: M2 })).delivery).toMatchObject({ reviewState: 'open' });
  });

  it('24 March: the review ends today, and counting it as accepted is not offered yet', async () => {
    l.setToday('2027-03-24');
    const groups = await view();
    await everyWeek(groups);
    const task = await l.api('layla').acceptance.forTask.query({ taskId: M2 });
    expect(task.delivery).toMatchObject({ reviewState: 'ends_today', actions: { countAsAccepted: false } });
    await expect(l.api('layla').acceptance.countAsAccepted.mutate({ ...delivery, deemedOn: '2027-03-24' })).rejects.toSatisfy((e) => message(e) === 'reviewNotEnded');
  });

  it('31 March: the project manager counts it as accepted under clause 7.3; the request is composed, approved and sent', async () => {
    l.setToday('2027-03-31');
    await everyWeek(await view());
    const task = await l.api('layla').acceptance.forTask.query({ taskId: M2 });
    expect(task.delivery).toMatchObject({ reviewState: 'ended', actions: { countAsAccepted: true }, silence: { state: 'current', clause: '7.3' } });
    expect(task.delivery!.silence!.quotes.map((q) => q.quote)).toEqual(['the deliverable is deemed accepted']);
    // The co-manager is not offered it, and cannot.
    expect((await l.api('hana').acceptance.forTask.query({ taskId: M2 })).delivery!.actions.countAsAccepted).toBe(false);
    await expect(l.api('hana').acceptance.countAsAccepted.mutate({ ...delivery, deemedOn: '2027-03-31' })).rejects.toSatisfy((e) => message(e) === 'notAllowed');
    // The day must come after the review ended, and no later than today.
    await expect(l.api('layla').acceptance.countAsAccepted.mutate({ ...delivery, deemedOn: '2027-03-24' })).rejects.toSatisfy((e) => message(e) === 'reviewNotEnded');
    await expect(l.api('layla').acceptance.countAsAccepted.mutate({ ...delivery, deemedOn: '2027-04-01' })).rejects.toSatisfy((e) => message(e) === 'dateInFuture');
    const counted = await l.api('layla').acceptance.countAsAccepted.mutate({ ...delivery, deemedOn: '2027-03-31' });
    expect(counted.payment).toMatchObject({ ok: true });
    const id = counted.payment.ok ? counted.payment.id! : '';
    // Opening the Overview again composes nothing more.
    expect(await l.api('layla').dates.prepare.mutate({ projectId: P })).toMatchObject({ composed: 0, waiting: [] });
    const doc = await l.api('layla').outgoing.get.query({ projectId: P, id });
    if (doc.view !== 'manager') throw new Error('manager view');
    const text = doc.doc.sections.flatMap((s) => s.blocks.flatMap((b) => (b.type === 'paragraph' ? [b.text] : [])));
    expect(text).toContain('Counted as accepted on 31 March 2027 under clause 7.3');
    expect(text.some((t) => t.includes('the deliverable is deemed accepted'))).toBe(true);
    const approved = await l.api('layla').outgoing.approve.mutate({ id, version: doc.version });
    const sent = await l.api('layla').outgoing.markSent.mutate({ id, version: approved.version, sentOn: '2027-03-31', share: [], invoiceReceivedOn: '2027-03-31' });
    expect(sent).toMatchObject({ dueOn: '2027-05-15', dueNonWorking: true });
  });

  it('7 and 14 April: nothing changes', async () => {
    for (const on of ['2027-04-07', '2027-04-14']) {
      l.setToday(on);
      const groups = await view();
      await everyWeek(groups);
      expect(paymentRow(groups)).toMatchObject({ group: 'later', on: '2027-05-15', state: 'upcoming', remindFrom: '2027-05-06', nonWorking: true });
      expect(ruleRows(groups, rules['B.3']).find((r) => r.on === '2027-04-30')).toMatchObject({ group: 'later', state: 'upcoming' });
      // The review was answered, so its date is done and moves to Earlier.
      expect(reviewRow(groups)).toMatchObject({ group: 'earlier', on: '2027-03-24', state: 'marked' });
    }
  });

  it('5 May: the 30 April steering report is passed and red until marked; the payment due on 15 May is not yet in its window', async () => {
    l.setToday('2027-05-05');
    const groups = await view();
    await everyWeek(groups);
    expect(ruleRows(groups, rules['B.3']).find((r) => r.on === '2027-04-30')).toMatchObject({ group: 'passed', state: 'passed' });
    // Its window opens on 6 May: five working days before Thursday 13 May, the working day before Saturday 15 May.
    expect(paymentRow(groups)).toMatchObject({ group: 'later', on: '2027-05-15', state: 'upcoming', remindFrom: '2027-05-06' });
    await l.api('layla').dates.mark.mutate({ ruleId: rules['B.3'], occursOn: '2027-04-30', status: 'done' });
    expect(ruleRows(await view(), rules['B.3']).find((r) => r.on === '2027-04-30')).toMatchObject({ state: 'marked' });
    await l.api('layla').dates.unmark.mutate({ ruleId: rules['B.3'], occursOn: '2027-04-30' });
    expect(ruleRows(await view(), rules['B.3']).find((r) => r.on === '2027-04-30')).toMatchObject({ state: 'passed' });
    // Only a date the rule gives can be marked.
    await expect(l.api('layla').dates.mark.mutate({ ruleId: rules['B.3'], occursOn: '2027-04-29', status: 'done' })).rejects.toSatisfy((e) => message(e) === 'invalid');
    // A day that no calendar has is refused before anything is asked of the records.
    for (const occursOn of ['0000-01-01', '9999-12-31', '2027-02-30']) {
      await expect(l.api('layla').dates.mark.mutate({ ruleId: rules['B.3'], occursOn, status: 'done' })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
      await expect(l.api('layla').dates.unmark.mutate({ ruleId: rules['B.3'], occursOn })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    }
  });
});

describe('a duty past its date drafts a lesson (docs/knowledge-and-archive.md section 13.3)', () => {
  it('5 May: opening the project drafts one for the 30 April steering report, never marked done, once, citing its clause', async () => {
    l.setToday('2027-05-05');
    // The registers have started: a manager has recorded a lesson.
    await l.api('layla').registers.create.mutate({
      projectId: P,
      kind: 'lesson',
      entry: { title: 'A single review workshop settles comments faster.', description: null, ownerPersonId: null, namedPersonIds: [], reviewOn: null, sharing: 'internal' },
      fields: { whatHappened: 'The design review ran as one workshop.', learned: null, nextTime: null },
    });
    const drafts = async () => (await l.api('layla').registers.entries.query({ projectId: P, view: 'lessons' })).drafts.filter((d) => d.origin === 'contract_date');
    await l.api('layla').drafting.prepare.mutate({ projectId: P, language: 'en' });
    const steering = (await drafts()).filter((d) => /was due on 30 April 2027 \(Clause B\.3\) and was not marked done by then\.$/.test(d.title));
    expect(steering).toHaveLength(1);
    expect(steering[0]).toMatchObject({ owner: null, refs: [{ kind: 'fact' }] });
    expect((steering[0]!.fields as { costOrSaving?: unknown }).costOrSaving).toBeUndefined();
    const before = (await drafts()).length;
    await l.api('layla').drafting.prepare.mutate({ projectId: P, language: 'en' });
    expect((await drafts()).length).toBe(before);
  });
});

describe('a missed date on a day off, in the reasons of the status', () => {
  it('20 May: gives the contract’s own Saturday to those who read the contract, and the working day alone to the others', async () => {
    l.setToday('2027-05-20');
    const ready = async (who: Who, as: 'read' | 'preview' = 'read') => {
      const status = as === 'read' ? await l.api(who).status.read.query({ projectId: P }) : (await l.api(who).sponsor.home.query({ projectId: P })).status;
      const missed = status!.reasons.flatMap((r) => (r.key === 'contract_date_missed' ? r.items : []));
      return missed.find((i) => i.name === 'Production environment ready');
    };
    const known = { due: '2027-05-13', source: 'Annex B, B.5', other: null };
    const off = { on: '2027-05-15', by: '2027-05-13', holiday: false };
    expect(await ready('layla')).toMatchObject({ ...known, off });
    expect(await ready('omar')).toMatchObject({ ...known, off });
    expect(await ready('layla', 'preview')).toMatchObject({ ...known, off });
    expect(await ready('yousef')).toMatchObject({ ...known, off });
    // The contract kept from the sponsor and the team. The date and its clause stand on the Schedule, which they read; the managers’ preview of the sponsor’s page gives no more than he reads.
    const sharedWith = (roles: string) => l.owner.query(`update source_document set shared_with_roles = $2::project_role[] where project_id = $1 and kind in ('contract', 'annex')`, [P, roles]);
    await sharedWith('{}');
    for (const [who, as] of [['omar', 'read'], ['yousef', 'read'], ['layla', 'preview']] as const) expect(await ready(who, as)).toEqual({ name: 'Production environment ready', ...known, owedToParty: false });
    expect(await ready('layla')).toMatchObject({ off });
    await sharedWith('{team,sponsor}');
  });
});

describe('a date counted from a milestone in the passage an open issue cites', () => {
  it('counts from M5’s own date: the issue in Annex B.2 quotes M4’s date, not M5’s', async () => {
    const counted = (factId: string) =>
      l.api('layla').dates.preview.query({
        projectId: P,
        rule: {
          mode: 'once', label: 'Operations handbook', owedBy: 'supplier', source: 'manager', factId: null, anchor: { kind: 'fact', factId },
          offset: { n: 10, unit: 'working_days', direction: 'after' }, every: null, firstOn: null, untilOn: null, event: null,
          onSilence: 'nothing', silenceFactId: null, remindDays: 5,
        },
      });
    const fromM5 = await counted((await fact(l, 'milestone', 'M5 User acceptance testing complete')).id);
    expect(fromM5.map((o) => ({ on: o.on, candidates: o.candidates, remindFrom: o.remindFrom, issueIds: o.issueIds }))).toEqual([
      { on: '2027-08-17', candidates: null, remindFrom: '2027-08-10', issueIds: [] },
    ]);
    // M4, whose date the issue quotes, still gives both candidates.
    const fromM4 = await counted((await fact(l, 'milestone', 'M4 Release for user acceptance testing')).id);
    expect(fromM4[0]!.candidates!.map((c) => c.date)).toEqual(['2027-06-29', '2027-07-06']);
  });
});
