/**
 * A milestone delivered and waiting for its party (E168; docs/architecture.md section 3.19): the status, the plan,
 * Commitments, One Today, the client's own page, the sponsor's home, the portfolio and the reports say the same of
 * it: it is not late, it is not done, and nothing is asked of its owner. The demo has no such milestone, so
 * "Solution design accepted", owed to the client and due on 7 March 2027, is delivered here, through the routes, with
 * the day pinned to Wednesday 10 March 2027, and each test takes its delivery away again.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { DEMO } from '@almodeer/db';
import { playedToday, type Person, type PlayedToday } from './today-all-setup';

const NAME = 'Solution design accepted';
const DUE = '2027-03-07';
const ON_TIME = '2027-03-05';
const LATE = '2027-03-09';

let p: PlayedToday;
let taskId: string;
let P: string;
let reviewRuleId: string;
beforeAll(async () => {
  p = await playedToday();
  P = p.ids.qpp;
  taskId = (await p.api('layla').plan.get.query({ projectId: P })).tasks.find((t) => t.name === NAME)!.id;
  // Clause 7.1's review, which the demo leaves to its manager to confirm: the client answers within 10 working days.
  reviewRuleId = (
    await p.api('layla').dates.save.mutate({
      projectId: P,
      rule: {
        mode: 'on_event', label: 'Review each deliverable', owedBy: 'client', source: 'manager', factId: null, anchor: null,
        offset: { n: 10, unit: 'working_days', direction: 'after' }, every: null, firstOn: null, untilOn: null, event: 'delivery',
        onSilence: 'nothing', silenceFactId: null, remindDays: 5,
      },
    })
  ).id;
}, 900_000);
afterAll(async () => p?.close());

/** The delivery as the task's own sheet reads it. */
const delivery = async () => (await p.api('layla').acceptance.forTask.query({ taskId })).delivery;
afterEach(async () => {
  let d = await delivery();
  // What the client asked for doesn't go with the delivery: an answer Layla wrote down is taken back first.
  if (d?.actions.takeBack === 'answer') {
    await p.api('layla').acceptance.takeBack.mutate({ id: d.id, version: d.version, what: 'answer' });
    d = await delivery();
  }
  if (d) await p.api('layla').acceptance.remove.mutate({ id: d.id, version: d.version });
});

/** Layla records the delivery under the contract's review rule, and asks the client in the app unless told not to. */
async function deliver(on: string, share = true) {
  await p.api('layla').acceptance.deliver.mutate({ taskId, deliveredOn: on, reviewRuleId, payFactId: null });
  const d = (await delivery())!;
  if (share) await p.api('layla').acceptance.share.mutate({ id: d.id, version: d.version });
  return (await delivery())!;
}
async function sendBack(on: string) {
  const d = (await delivery())!;
  await p.api('layla').acceptance.record.mutate({ id: d.id, version: d.version, answer: { kind: 'defects', on, note: 'The export is empty.' } });
}

const statusOf = (who: Person) => p.api(who).status.read.query({ projectId: P });
const portfolioRow = async () => (await p.api('noura').portfolio.list.query({})).rows.find((r) => r.id === P)!;
async function digestOf(who: Person) {
  await p.api(who).today.prepare.mutate({ projectIds: [P], language: 'en' });
  return p.api(who).today.project.query({ projectId: P });
}

/** What each page says of the milestone. */
async function everyPage() {
  const layla = p.api('layla');
  const plan = await layla.plan.get.query({ projectId: P });
  const theirs = await p.api('yousef').plan.get.query({ projectId: P });
  const list = await layla.commitments.list.query({ projectId: P });
  const task = plan.tasks.find((t) => t.id === taskId)!;
  const commitment = list.commitments.find((c) => c.taskId === taskId)!;
  const client = (await p.api('salma').commitments.party.query({ projectId: P })).commitments.find((c) => c.taskId === taskId)!;
  const between = (await p.api('salma').commitments.between.query({ projectId: P })).youAreOwed.find((c) => c.taskId === taskId)!;
  const sponsor = (await p.api('omar').sponsor.home.query({ projectId: P })).milestones.find((m) => m.id === taskId)!;
  return { plan, team: theirs.tasks.find((t) => t.id === taskId)!, task, list, commitment, client, between, sponsor };
}

describe('a contract date met by its delivery', () => {
  it('does not put the status At risk or Off track, and does when the client sends the work back', async () => {
    const before = (await statusOf('layla'))!;
    expect(before.status).toBe('at_risk');
    expect(before.reasons.map((r) => r.key)).toEqual(['contract_date_missed']);

    await deliver(ON_TIME);
    for (const who of ['layla', 'omar', 'yousef'] as const) {
      const now = (await statusOf(who))!;
      expect([who, now.status, now.reasons]).toEqual([who, 'on_track', []]);
    }
    expect(await portfolioRow()).toMatchObject({ status: 'on_track' });

    await sendBack('2027-03-10');
    const back = (await statusOf('layla'))!;
    expect(back.status).toBe('at_risk');
    expect(back.reasons.map((r) => r.key)).toEqual(['contract_date_missed']);
    expect(await portfolioRow()).toMatchObject({ status: 'at_risk' });
  });
});

describe('every page', () => {
  it('says it was delivered on time, and counts it neither late nor done', async () => {
    const open = await everyPage();
    const counted = await portfolioRow();
    expect([open.task.late, open.team.late, open.commitment.overdue, open.between.kept, open.sponsor.late]).toEqual([true, true, true, false, true]);

    const d = await deliver(ON_TIME);
    expect(d.reviewDue).not.toBeNull();
    const now = await everyPage();
    const delivered = { on: ON_TIME, daysAfter: 0 };
    // Whoever reads the plan reads the day, how late that was, and whom it waits for: nothing else of the acceptance.
    expect([now.task.delivered, now.team.delivered, now.commitment.delivered, now.sponsor.delivered]).toEqual(Array(4).fill({ ...delivered, to: 'client' }));
    // The client was asked, so they read the day and by when their answer is due.
    expect([now.client.delivered, now.between.delivered]).toEqual(Array(2).fill({ on: ON_TIME, daysAfter: null, answerBy: d.reviewDue }));
    expect([now.task.late, now.team.late, now.commitment.overdue, now.sponsor.late]).toEqual([false, false, false, false]);
    expect([now.task.status, now.commitment.kept, now.client.kept, now.sponsor.done]).toEqual(['not_started', false, false, false]);
    expect(now.commitment).toMatchObject({ due: DUE, lateBy: 0, reasons: [], heldUp: false });
    expect(now.task).toMatchObject({ behind: false, waiting: false, ready: false, expected: null });

    // Nothing of it is counted, on the plan or in the portfolio's figures, and nobody is asked for it.
    expect(now.plan.counts).toMatchObject({ late: open.plan.counts.late - 1, datesMissed: open.plan.counts.datesMissed - 1, done: open.plan.counts.done });
    const row = await portfolioRow();
    expect(row.counts!.commitmentsOverdue).toBe(counted.counts!.commitmentsOverdue! - 1);
    expect(row.counts!.commitmentsDone).toBe(counted.counts!.commitmentsDone);
    expect([open.list.mine!.focus, now.list.mine!.focus].map((ids) => ids.includes(taskId))).toEqual([true, false]);
    expect(now.list.mine!.next).not.toBe(taskId);
    const today = await digestOf('layla');
    expect(JSON.stringify(today.atRisk)).not.toContain(NAME);

    // What comes after it still waits for it.
    const after = now.plan.links.filter((l) => l.predecessorId === taskId).map((l) => now.plan.tasks.find((t) => t.id === l.successorId)!);
    expect(after.length).toBeGreaterThan(0);
    for (const t of after.filter((x) => x.status === 'not_started')) expect(t.waitingOn, t.name).toContain(taskId);
  });

  it('counts how late it was to the day it was delivered, whatever today is', async () => {
    await deliver(LATE);
    const now = await everyPage();
    const delivered = { on: LATE, daysAfter: 2, to: 'client' };
    expect([now.task.delivered, now.commitment.delivered, now.sponsor.delivered]).toEqual([delivered, delivered, delivered]);
    // How late we were is nobody's to tell the client: they read the day it reached them.
    expect([now.client.delivered, now.between.delivered]).toEqual(Array(2).fill(expect.objectContaining({ on: LATE, daysAfter: null })));
    expect([now.task.late, now.commitment.overdue, now.sponsor.late]).toEqual([false, false, false]);
    // Met after its date: neither missed nor kept, and still no reason for the status.
    expect((await statusOf('layla'))!.reasons).toEqual([]);
    p.day('2027-03-20');
    try {
      const later = await everyPage();
      expect([later.task.delivered, later.commitment.delivered]).toEqual([delivered, delivered]);
      expect([later.task.late, later.commitment.overdue]).toEqual([false, false]);
    } finally {
      p.day('2027-03-10');
    }
  });

  it('is late again from its due date once it is sent back, and tells the client nothing of a delivery they were not asked about', async () => {
    await deliver(ON_TIME, false);
    // Not shared: what the client's page is sent holds no word of a delivery.
    const sent = JSON.stringify([
      await p.api('salma').commitments.party.query({ projectId: P }),
      await p.api('salma').commitments.between.query({ projectId: P }),
      await p.api('salma').search.find.query({ projectId: P, query: NAME }),
    ]);
    expect(sent).toContain(NAME);
    expect(sent).not.toContain('delivered');
    await sendBack('2027-03-10');
    const back = await everyPage();
    expect([back.task.late, back.team.late, back.commitment.overdue, back.sponsor.late]).toEqual([true, true, true, true]);
    expect([back.task.delivered ?? null, back.commitment.delivered ?? null, back.client.delivered ?? null, back.sponsor.delivered ?? null]).toEqual([null, null, null, null]);
    expect(back.commitment.lateBy).toBe(3);
  });

  it('asks the client for their answer, and no longer counts what its owner said before it was delivered', async () => {
    const personId = (await p.api('layla').commitments.list.query({ projectId: P })).myPersonId!;
    await p.api('layla').commitments.checkIn.mutate({ projectId: P, taskId, personId, confidence: 'will_miss', note: 'The review is late.' });
    expect((await everyPage()).commitment.confidence).toBe('will_miss');
    await deliver(ON_TIME);
    const now = await everyPage();
    expect(now.commitment).toMatchObject({ confidence: null, confidenceOn: null, reasons: [] });
    expect((await p.api('salma').acceptance.waiting.query({ projectId: P })).map((a) => a.taskName)).toEqual([NAME]);
    expect((await digestOf('salma')).guest!.deliveries.map((d) => d.taskName)).toEqual([NAME]);
  });
});

/** What lies on the table before the client (packages/domain/src/callBrief.ts `onTheirPage`), held to the client's own page. */
describe('the sheet for a meeting with the client, and the brief for a call', () => {
  const planned = async (name: string) => (await p.api('layla').plan.get.query({ projectId: P })).tasks.find((t) => t.name === name)!;
  /** Each piece of work on it: its day, the contract's other day, and what is said of its delivery. */
  type Said = { on: string | null; or: string | null; delivery: { on: string; answerBy: string | null } | null };

  /** What the client reads of each piece on their own page. */
  async function theirPage(): Promise<Map<string, Said>> {
    const { youOwe, youAreOwed } = await p.api('salma').commitments.between.query({ projectId: P });
    return new Map([...youOwe, ...youAreOwed].map((c) => [c.name, { on: c.due, or: c.otherDue, delivery: c.delivered?.on ? { on: c.delivered.on, answerBy: c.delivered.answerBy } : null }]));
  }
  /** Both papers, one after the other: the sheet of a meeting with them, and the brief for a call. */
  async function ourPapers(): Promise<Map<string, Said>[]> {
    const layla = p.api('layla');
    const partyId = (await layla.commitments.list.query({ projectId: P })).commitments.find((c) => c.taskId === taskId)!.owedToPartyId!;
    const { id: briefId } = await layla.briefs.create.mutate({ projectId: P, with: 'client', partyId, meetsOn: '2027-03-15', language: 'en' });
    try {
      return [(await layla.briefs.get.query({ briefId })).sheet, await layla.briefs.forCall.query({ projectId: P })].map(
        ({ weOwe, theyOwe }) => new Map([...weOwe, ...theyOwe].filter((o) => o.kind === 'task').map((o) => [o.name, { on: o.on, or: o.other?.on ?? null, delivery: o.asked ?? null }])),
      );
    } finally {
      await layla.briefs.delete.mutate({ briefId });
    }
  }

  it('give each piece the day of the client’s own page: the contract’s, both of the contract’s, the one first agreed, and none where that page gives none', async () => {
    const layla = p.api('layla');
    const EXTRA = 'Send the weekly figures';
    // Our plan moves the training by a month; what was agreed with them doesn't move with it. A piece added since has no agreed day.
    const training = await planned('Train forty client staff as trainers');
    const moved = await layla.plan.updateTask.mutate({ taskId: training.id, version: training.version, duration: training.duration + 20 });
    await layla.plan.addTask.mutate({ projectId: P, name: EXTRA, duration: 3 });
    const extra = await planned(EXTRA);
    await layla.plan.updateTask.mutate({ taskId: extra.id, version: extra.version, owedToPartyId: (await layla.commitments.list.query({ projectId: P })).commitments.find((c) => c.taskId === taskId)!.owedToPartyId });
    // Somebody has it: work with no owner is no commitment of ours yet.
    await layla.plan.assign.mutate({ taskId: extra.id, assignees: [{ personId: DEMO.people.yousef, allocation: 100 }], expected: [] });
    try {
      const page = await theirPage();
      const none = { or: null, delivery: null };
      expect([NAME, 'Release for user acceptance testing', training.name, EXTRA].map((name) => page.get(name))).toEqual([
        { on: DUE, ...none },
        { on: '2027-06-15', or: '2027-06-22', delivery: null },
        { on: '2027-07-18', ...none },
        { on: null, ...none },
      ]);
      expect((await planned(training.name)).finish > '2027-07-18').toBe(true);
      for (const paper of await ourPapers()) {
        expect([...paper.keys()]).toEqual(expect.arrayContaining([NAME, 'Release for user acceptance testing', training.name, 'Anonymised test data from the client', EXTRA]));
        for (const [name, said] of paper) expect([name, said]).toEqual([name, page.get(name)]);
      }
    } finally {
      const { version } = await planned(EXTRA);
      await layla.plan.deleteTasks.mutate({ projectId: P, tasks: [{ taskId: extra.id, version }] });
      await layla.plan.updateTask.mutate({ taskId: training.id, version: moved.version, duration: training.duration });
    }
  });

  it('tell of a delivery as the client’s page does: nothing before they are asked, then its day and the last day to answer', async () => {
    const asked = await deliver(LATE, false);
    const before = (await theirPage()).get(NAME);
    expect(before).toEqual({ on: DUE, or: null, delivery: null });
    for (const paper of await ourPapers()) expect(paper.get(NAME)).toEqual(before);
    // The manager alone reads that it was delivered, and that nobody asked them.
    expect((await p.api('layla').briefs.forCallAlone.query({ projectId: P })).delivered).toEqual([{ taskId, name: NAME, on: LATE, asked: null }]);

    await p.api('layla').acceptance.share.mutate({ id: asked.id, version: asked.version });
    const after = (await theirPage()).get(NAME);
    expect(after).toEqual({ on: DUE, or: null, delivery: { on: LATE, answerBy: asked.reviewDue } });
    for (const paper of await ourPapers()) expect(paper.get(NAME)).toEqual(after);
    expect((await p.api('layla').briefs.forCallAlone.query({ projectId: P })).delivered).toEqual([{ taskId, name: NAME, on: LATE, asked: { on: LATE, answerBy: asked.reviewDue } }]);
  });
});

describe('the files and the reports', () => {
  it('say it in the commitments’ spreadsheet and in the client’s report', async () => {
    await deliver(ON_TIME);
    const sheet = async (who: Person) => {
      const { url } = await p.api(who).transfer.commitmentsExportLink.mutate({ projectId: P, language: 'en' });
      const res = await p.built.app.fetch(new Request(new URL(url, 'http://localhost:8787')));
      expect(res.status).toBe(200);
      const files = unzipSync(new Uint8Array(await res.arrayBuffer()));
      return Object.entries(files).filter(([k]) => k.endsWith('.xml')).map(([, v]) => strFromU8(v)).join('\n');
    };
    expect(await sheet('layla')).toContain('Delivered on 5 March 2027, waiting for the client');
    expect(await sheet('salma')).toContain('Delivered on 5 March 2027. Your answer is due by 18 March.');
  });

  it('say it in the client’s report, which gives no day it is expected and says nothing of how late it was', async () => {
    await deliver(LATE);
    const layla = p.api('layla');
    const { id } = await layla.reports.create.mutate({ projectId: P, language: 'both', kind: 'client_progress', audience: 'client', milestoneTaskId: null });
    const page = await layla.reports.get.query({ projectId: P, id, locale: 'en' });
    const lines = page.laid!.map((laid) => laid.blocks.filter((b) => b.key === 'milestones' || b.key === 'we_owe').map((b) => b.lines.map((x) => x.text).find((x) => x.includes(NAME))));
    expect(lines[0]).toEqual([
      'Solution design accepted: due 7 March 2027 (Annex B, M2). Delivered on 9 March 2027, waiting to be accepted.',
      'Solution design accepted: due 7 March 2027 (Annex B, M2). Delivered on 9 March 2027, waiting to be accepted.',
    ]);
    expect(lines[1]![0]).toContain('سُلِّم في 9 مارس 2027، وهو بانتظار القبول.');
    expect(JSON.stringify(page.notes)).not.toContain(NAME);
    await layla.reports.cancel.mutate({ id, version: page.version! });
  });

  it('say it on a card in the team channel and in search', async () => {
    await deliver(ON_TIME);
    const { records: [card] } = await p.api('yousef').conversation.previews.query({ projectId: P, records: [{ type: 'plan_task', id: taskId }] });
    expect(card).toMatchObject({ open: true, name: NAME, overdue: false, delivered: { on: ON_TIME, daysAfter: 0, to: 'client' } });
    // The team finds a commitment by its owner, a client by its name; how the day stood to its date is the team's to read.
    for (const [who, query, daysAfter] of [['yousef', 'Layla', 0], ['salma', NAME, null]] as const) {
      const { hits } = await p.api(who).search.find.query({ projectId: P, query });
      expect(hits.find((h) => h.kind === 'commitment' && h.id === taskId), who).toMatchObject({ overdue: false, delivered: { on: ON_TIME, daysAfter } });
    }
  });
});

describe('the contract’s finish date itself', () => {
  it('gives the day it was delivered wherever the project’s finish is said, and no date still to come', async () => {
    const plan = await p.api('layla').plan.get.query({ projectId: P });
    const key = plan.keyDate!.taskId;
    const moving = async () => (await p.api('layla').plan.moveUnfinishedPreview.query({ projectId: P })).keyDate;
    expect(await moving()).toMatchObject({ name: plan.keyDate!.name, before: plan.keyDate!.planned });
    await p.api('layla').acceptance.deliver.mutate({ taskId: key, deliveredOn: '2027-03-10', reviewRuleId: null, payFactId: null });
    try {
      const delivered = { on: '2027-03-10', daysAfter: 0, to: 'client' };
      const status = (await statusOf('omar'))!;
      expect(status.forecast).toMatchObject({ delivered });
      expect(status.shown).not.toBe('finished');
      expect((await p.api('layla').plan.get.query({ projectId: P })).keyDate).toMatchObject({ late: false, doneOn: null, delivered });
      // Work still planned before today can be moved, and the finish doesn't move with it.
      expect(await moving()).toBeNull();
      expect(await portfolioRow()).toMatchObject({ doneOn: null, deliveredOn: '2027-03-10', deliveredTo: 'client' });
      expect((await p.api('noura').projects.get.query({ projectId: P })).keyDate).toEqual({ done: false, doneOn: null, deliveredOn: '2027-03-10', deliveredTo: 'client' });
      const mine = (await p.api('omar').status.finishes.query()).find((f) => f.projectId === P)!;
      expect(mine.finish).toMatchObject({ delivered, finished: null });
      // The client was not asked yet, and a vendor's page does not hold it: neither is told.
      expect((await p.api('salma').projects.get.query({ projectId: P })).keyDate).toBeNull();
    } finally {
      const { delivery: d } = await p.api('layla').acceptance.forTask.query({ taskId: key });
      await p.api('layla').acceptance.remove.mutate({ id: d!.id, version: d!.version });
    }
    expect((await p.api('noura').projects.get.query({ projectId: P })).keyDate).toEqual({ done: false, doneOn: null });
    expect(await moving()).not.toBeNull();
  });
});
