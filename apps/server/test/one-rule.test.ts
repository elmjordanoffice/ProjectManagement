/**
 * One rule for what is late, met and done (docs/architecture.md section 3.19): the Schedule, the commitments, the
 * contract's calendar, the sponsor's home, a report and the client's own page, which never says late, say the same of a milestone, on the
 * seed's projects as they are played, with the day pinned to Wednesday 10 March 2027.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { playedToday, type PlayedToday } from './today-all-setup';

let p: PlayedToday;
beforeAll(async () => {
  p = await playedToday();
}, 900_000);
afterAll(async () => p?.close());

/** What each page says of one milestone of the patient portal. The client is told when it is due and when it was done, and never that it is late. */
async function everyPage(name: string) {
  const projectId = p.ids.qpp;
  const layla = p.api('layla');
  const plan = await layla.plan.get.query({ projectId });
  const task = plan.tasks.find((t) => t.name === name)!;
  const team = await p.api('yousef').plan.get.query({ projectId });
  const commitment = (await layla.commitments.list.query({ projectId })).commitments.find((c) => c.taskId === task.id)!;
  const { groups } = await layla.dates.view.query({ projectId });
  const row = Object.values(groups).flat().find((r) => r.occurrence?.subject?.id === task.id || r.planTask?.id === task.id)!;
  const sponsor = (await p.api('omar').sponsor.home.query({ projectId })).milestones.find((m) => m.name === name)!;
  const client = (await p.api('salma').commitments.party.query({ projectId })).commitments.find((c) => c.taskId === task.id)!;
  return {
    late: [task.late, team.tasks.find((t) => t.id === task.id)!.late, commitment.overdue, row.group === 'passed', sponsor.late],
    clientSaysLate: 'overdue' in client,
    done: [task.status === 'done', team.tasks.find((t) => t.id === task.id)!.status === 'done', commitment.kept, sponsor.done, client.kept],
    doneOn: [task.doneOn, commitment.doneOn, row.occurrence?.mark?.on ?? null, sponsor.doneOn, client.doneOn],
    due: [task.due, commitment.due, row.occurrence?.on, sponsor.due, client.due],
    counts: { late: plan.counts.late, missed: plan.counts.datesMissed },
    task,
  };
}

/** The client's weekly report of the patient portal, its lines in English. */
async function clientReport(): Promise<string[]> {
  const layla = p.api('layla');
  const projectId = p.ids.qpp;
  const partyId = (await p.owner.query<{ id: string }>("select id from party where project_id = $1 and kind = 'client'", [projectId])).rows[0]!.id;
  const { id } = await layla.reports.create.mutate({ projectId, language: 'en', kind: 'client_progress', audience: 'client', partyId } as never);
  const page = await layla.reports.get.query({ projectId, id, locale: 'en' });
  if (page.view !== 'manager') throw new Error('Layla manages the portal');
  await layla.reports.cancel.mutate({ id, version: page.version });
  return page.laid[0]!.blocks.flatMap((b) => b.lines.map((l) => l.text));
}

// First, while the design is still owed: once the client has accepted it, no date of the contract has passed. The status that
// a later day records here is read by none of the milestones after it.
describe('the status of the patient portal', () => {
  const portal = <T extends { projectId: string }>(list: readonly T[]): T => list.find((x) => x.projectId === p.ids.qpp)!;
  /** What every page that says it says, each read by someone who opens that page: the word, and the day it holds since. */
  const everywhere = async () => {
    const projectId = p.ids.qpp;
    const said: [string, string | null, string | null][] = [];
    for (const who of ['layla', 'hana', 'yousef', 'faris', 'noura', 'omar'] as const) {
      const one = portal(await p.api(who).status.finishes.query());
      said.push([`${who}, all projects and the project menu`, one.status, one.since]);
    }
    for (const who of ['layla', 'hana', 'yousef', 'faris', 'noura'] as const) {
      const { shown, since } = await p.api(who).status.read.query({ projectId });
      said.push([`${who}, the project's own page`, shown, since]);
    }
    for (const who of ['omar', 'layla'] as const) {
      const { shown, since } = (await p.api(who).sponsor.home.query({ projectId })).status;
      said.push([`${who}, the sponsor's home`, shown, since]);
    }
    for (const who of ['faris', 'maha', 'noura'] as const) {
      const row = (await p.api(who).portfolio.list.query()).rows.find((r) => r.id === projectId)!;
      const own = (await p.api(who).portfolio.project.query({ projectId })).row;
      said.push([`${who}, the organisation's projects`, row.status, row.since], [`${who}, the project among them`, own.status, own.since]);
    }
    return said;
  };
  const all = async (status: string, since: string) => {
    const said = await everywhere();
    expect(said).toEqual(said.map(([page]) => [page, status, since]));
  };

  it('is one word since one day on every page, on the day the figures were first recorded and once they have held long enough to count', async () => {
    try {
      await all('at_risk', '2027-03-08');
      // Its likely finish has passed the contract's since 10 March, which counts from the tenth working day in a row: the newest forecast decides, on every page at once.
      p.day('2027-04-04');
      const { shown, since } = await p.api('layla').status.read.query({ projectId: p.ids.qpp });
      expect(shown).toBe('off_track');
      await all('off_track', since);
    } finally {
      p.day('2027-03-10');
    }
  });
});

describe('a milestone the contract gives two dates', () => {
  it('is late on every page once the earlier has passed, though the earlier was entered second', async () => {
    const layla = p.api('layla');
    const before = await everyPage('Integration complete');
    expect(before.late).toEqual([false, false, false, false, false]);
    const { version } = await layla.plan.updateTask.mutate({ taskId: before.task.id, version: before.task.version, altDeadline: { date: '2027-03-05', source: 'Clause 4.2' } });
    try {
      const after = await everyPage('Integration complete');
      expect(after.late).toEqual([true, true, true, true, true]);
      expect(after.clientSaysLate).toBe(false);
      expect(after.due).toEqual(Array(5).fill('2027-03-05'));
      expect(after.counts).toEqual({ late: before.counts.late + 1, missed: before.counts.missed + 1 });
      const client = (await p.api('salma').commitments.party.query({ projectId: p.ids.qpp })).commitments.find((c) => c.taskId === before.task.id)!;
      expect(client).toMatchObject({ due: '2027-03-05', otherDue: '2027-04-30', agreed: false });
      // The client's report names both dates and, like every page of theirs, doesn't say that our work is late.
      const report = await clientReport();
      expect(report.filter((l) => l.includes('Late.'))).toEqual([]);
      expect(report.filter((l) => l.startsWith('Integration complete'))).toEqual([
        expect.stringContaining('due 5 March 2027 (Clause 4.2) or 30 April 2027 (Annex B, M3); the contract gives two dates'),
        expect.stringContaining('due 5 March 2027 (Clause 4.2) or 30 April 2027 (Annex B, M3); the contract gives two dates'),
      ]);
    } finally {
      await layla.plan.updateTask.mutate({ taskId: before.task.id, version, altDeadline: null });
    }
  });
});

describe('a milestone its party has accepted', () => {
  it('is done on every page, on the day it was delivered, though nobody has marked it done in the plan', async () => {
    const layla = p.api('layla');
    const name = 'Solution design accepted';
    const open = await everyPage(name);
    // Due 7 March and not done: late for the team and the sponsor, and the client, whom we owe it, reads its date alone.
    expect(open.late).toEqual([true, true, true, true, true]);
    expect(open.clientSaysLate).toBe(false);
    expect(open.done).toEqual([false, false, false, false, false]);
    const { id, version } = await layla.acceptance.deliver.mutate({ taskId: open.task.id, deliveredOn: '2027-03-08', reviewRuleId: null, payFactId: null });
    expect((await everyPage(name)).done).toEqual([false, false, false, false, false]);
    await layla.acceptance.record.mutate({ id, version, answer: { kind: 'accepted', on: '2027-03-09', evidence: 'signed_form', note: null } });
    const met = await everyPage(name);
    expect(met.done).toEqual([true, true, true, true, true]);
    expect(met.late).toEqual([false, false, false, false, false]);
    // Accepted the day after: that day is the client's, said beside it, and never when we were done (E164).
    expect(met.doneOn).toEqual(Array(5).fill('2027-03-08'));
    expect(met.counts).toEqual({ late: open.counts.late - 1, missed: open.counts.missed - 1 });
    // The plan itself still says what was recorded, which marking it done changes, and Today still asks for that.
    expect(met.task.recorded).toEqual({ status: 'not_started', percent: 0 });
    const asked = async (who: 'layla' | 'hana') => (await p.api(who).matters.list.query({ projectId: p.ids.qpp })).matters.flatMap((m) => (m.kind === 'accepted' ? [m.milestone] : []));
    const waits = { taskId: met.task.id, name, acceptedOn: '2027-03-09', deemed: false, version: met.task.version, recorded: { status: 'not_started', percent: 0 } };
    expect(await asked('layla')).toEqual([waits]);
    expect(await asked('hana')).toEqual([waits]);
    const said = (await clientReport()).filter((l) => l.startsWith(name));
    // Its milestone line and its delivery agree, and it is no longer under what we owe.
    expect(said).toEqual(['Solution design accepted: done on 8 March 2027. Accepted.', 'Solution design accepted: delivered 8 March 2027. Accepted on 9 March 2027.']);
    // Marked done, nothing is left to record.
    const marked = await layla.tasks.updateProgress.mutate({ taskId: met.task.id, version: met.task.version, status: 'done' });
    expect((await everyPage(name)).task.recorded).toBeNull();
    expect(await asked('layla')).toEqual([]);
    // Taken back, it stands as the Schedule had it, still accepted, and is asked for again.
    const { version: back } = await layla.tasks.updateProgress.mutate({ taskId: met.task.id, version: marked.version, ...waits.recorded, status: 'not_started' });
    expect((await everyPage(name)).task.recorded).toEqual({ status: 'not_started', percent: 0 });
    expect(await asked('layla')).toEqual([{ ...waits, version: back }]);
    await layla.tasks.updateProgress.mutate({ taskId: met.task.id, version: back, status: 'done' });
  });
});

describe('work finished late', () => {
  it('gives the client the day it was done beside the day it was due', async () => {
    const party = await p.api('salma').commitments.party.query({ projectId: p.ids.qlr });
    expect(party.commitments.find((c) => c.name === 'Go-live')).toMatchObject({ kept: true, due: '2026-09-30', doneOn: '2026-10-28' });
    const { groups } = await p.api('hana').dates.view.query({ projectId: p.ids.qlr });
    const goLive = groups.earlier.find((r) => r.label === 'Go-live')!;
    expect(goLive.occurrence).toMatchObject({ on: '2026-09-30', mark: { status: 'done', on: '2026-10-28' } });
  });
});
