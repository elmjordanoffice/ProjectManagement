/**
 * What Charter and plans says of a plan beside its own words (docs/plan-set.md sections 1, 3 and 4): what
 * it lacks, that the work has started, whose text it is, and what the project's records say today of the
 * dates and rhythms it gives, on the demo project of 10 March 2027: the contract gives two dates for the testing release and
 * two rhythms for reports, and the solution design's date has passed. A draft shows each in its row, on
 * the page and in its files; an approved version stays word for word as approved, with the notes beside
 * it on the page only. The contract is read with the HAND-WRITTEN end-to-end answers, never model output.
 */
import { createHash } from 'node:crypto';
import { strFromU8, unzipSync } from 'fflate';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import type { PlanKind } from '@almodeer/domain';
import { FIXTURE, insertRegisterFixture } from '../../../packages/db/test/registers-fixture';
import { planId } from '../../../packages/db/seed/plan';
import { fact, P, readAndConfirm, startLiving, stopLiving, type Living, type Who } from './living-setup';

let l: Living;
const plan = (who: Who, kind: PlanKind) => l.api(who).plans.get.query({ projectId: P, kind, language: 'en' });
/** The words of a version's Word file. */
async function wordsOf(versionId: string, language: 'en' | 'ar' = 'en'): Promise<string> {
  const { url } = await l.api('layla').plans.export.mutate({ versionId, format: 'docx', language });
  const res = await l.built.app.fetch(new Request(`http://localhost:8787${url}`));
  expect(res.status).toBe(200);
  const xml = strFromU8(unzipSync(new Uint8Array(await res.arrayBuffer()))['word/document.xml']!);
  return (xml.match(/<w:t[ >][^<]*<\/w:t>/g) ?? []).map((t) => t.replace(/<[^>]+>/g, '')).join(' ').replace(/[\u2066-\u2069\u00a0]/g, (c) => (c === '\u00a0' ? ' ' : ''));
}

beforeAll(async () => {
  l = await startLiving();
  await insertRegisterFixture(l.owner);
  await readAndConfirm(l);
  await l.api('layla').plans.draft.mutate({ projectId: P, kinds: ['charter', 'scope', 'schedule'], language: 'en' });
  await l.built.worker.drain();
}, 180_000);

afterAll(() => stopLiving(l));

describe('the plan set at a glance', { timeout: 120_000 }, () => {
  it('names what the scope statement lacks, the count its own second opinion gives, and which section is not complete', async () => {
    const list = await l.api('layla').plans.list.query({ projectId: P });
    if (!list.visible) throw new Error('hidden');
    const scope = list.plans.find((p) => p.kind === 'scope')!;
    expect(scope.current!.summary.deliverablesWithoutAcceptance).toBe(5);
    expect(scope.gaps).toEqual([{ code: 'deliverable_without_acceptance', section: 'deliverables', count: 5 }]);
    expect(list.plans.find((p) => p.kind === 'charter')!.gaps).toEqual([]);
  });

  it('says that the work has started, on the day the kick-off was held, on the plans’ page and the kickoff’s', async () => {
    const list = await l.api('layla').plans.list.query({ projectId: P });
    expect(list.visible && list.started).toEqual({ on: '2027-01-21' });
    const kickoff = await l.api('layla').kickoff.state.query({ projectId: P });
    expect(kickoff.visible && kickoff.started).toEqual({ on: '2027-01-21' });
  });

  it('says nothing of a kick-off that is still ahead, though other work has started', async () => {
    const started = async () => {
      const kickoff = await l.api('layla').kickoff.state.query({ projectId: P });
      return kickoff.visible && kickoff.started;
    };
    const named = (name: string) => l.owner.query<{ id: string; name: string }>('select id, name from plan_task where project_id = $1 and duration = 0 and name = $2', [P, name]).then((r) => r.rows[0]!);
    const call = (id: string, name: string) => l.owner.query('update plan_task set name = $2 where id = $1', [id, name]);
    const [held, ahead] = [await named('Project kick-off'), await named('Go-live')];
    await call(held.id, 'Contract signed');
    // The Schedule has no kick-off of its own: the work has started, on no day the page could give for one.
    expect(await started()).toEqual({ on: null });
    await call(ahead.id, 'Kick-off');
    expect(await started()).toBeNull();
    await call(ahead.id, ahead.name);
    await call(held.id, held.name);
    expect(await started()).toEqual({ on: '2027-01-21' });
  });

  it('says a hand-written version is hand-written, to everyone who reads it', async () => {
    const charter = (await plan('layla', 'charter')).version!;
    expect(charter.handWritten).toBe(true);
    await l.api('layla').plans.approve.mutate({ versionId: charter.id, rowVersion: charter.rowVersion, withoutReview: true });
    expect((await plan('yousef', 'charter')).version!.handWritten).toBe(true);
    // A new version copied from it still holds the same hand-written text.
    const { versionId } = await l.api('layla').plans.newVersion.mutate({ documentId: (await plan('layla', 'charter')).documentId! });
    expect((await plan('layla', 'charter')).version).toMatchObject({ id: versionId, handWritten: true });
  });
});

describe('a draft plan’s dates', { timeout: 120_000 }, () => {
  it('mark the testing release with both of the contract’s dates, the design whose date has passed as late, and a day off with the working day before it', async () => {
    const schedule = await plan('layla', 'schedule');
    const marks = schedule.marks.map((m) => (m.kind === 'two_dates' ? [m.kind, m.name, m.due, m.source, m.other.date, m.other.source] : m.kind === 'late' ? [m.kind, m.name, m.due, m.days] : m.kind === 'day_off' ? [m.kind, m.name, m.due, m.off.by] : [m.kind]));
    expect(marks).toEqual([
      ['late', 'Solution design accepted', '2027-03-07', 3],
      ['day_off', 'Integration complete', '2027-04-30', '2027-04-29'],
      ['two_dates', 'Release for user acceptance testing', '2027-06-15', 'Clause 4.3', '2027-06-22', 'Annex B, M4'],
    ]);
    const charter = await plan('layla', 'charter');
    expect(charter.marks.map((m) => [m.kind, m.section])).toEqual([
      ['two_dates', 'deliverables'],
      ['day_off', 'milestones'],
      ['two_dates', 'milestones'],
    ]);
    expect((await plan('layla', 'scope')).marks.map((m) => [m.kind, m.section])).toEqual([['two_dates', 'deliverables']]);
  });

  it('and say so in the file, in English and in Arabic', async () => {
    const { version } = await plan('layla', 'schedule');
    const english = await wordsOf(version!.id);
    expect(english).toContain('Due 15 June 2027 (Clause 4.3) or 22 June 2027 (Annex B, M4); the contract gives two dates');
    expect(english).toContain('3 days late');
    const arabic = await wordsOf(version!.id, 'ar');
    expect(arabic).toContain('وفي العقد موعدان');
  });

  it('an approved version keeps its words, in its content and its file, with the marks beside it on the page', async () => {
    const draft = (await plan('layla', 'schedule')).version!;
    await l.api('layla').plans.approve.mutate({ versionId: draft.id, rowVersion: draft.rowVersion, withoutReview: true });
    const stored = async () => createHash('sha256').update((await l.owner.query('select content::text as c from plan_version where id = $1', [draft.id])).rows[0].c).digest('hex');
    const before = await stored();
    const approved = await plan('layla', 'schedule');
    expect(approved.version).toMatchObject({ status: 'approved', content: draft.content });
    expect(approved.marks.map((m) => m.kind)).toEqual(['late', 'day_off', 'two_dates']);
    // The team reads the approved version with the same notes beside it.
    expect((await plan('yousef', 'schedule')).marks.map((m) => m.kind)).toEqual(['late', 'day_off', 'two_dates']);
    expect((await plan('omar', 'schedule')).marks.map((m) => m.kind)).toEqual(['late', 'day_off', 'two_dates']);
    const file = await wordsOf(draft.id);
    expect(file).not.toContain('two dates');
    expect(file).not.toContain('days late');
    expect(await stored()).toBe(before);
  });

  it('hold one date once the contradiction is settled', async () => {
    const uat = (await l.api('layla').plan.get.query({ projectId: P })).tasks.find((t) => t.id === planId('m4'))!;
    await l.api('layla').plan.updateTask.mutate({ taskId: uat.id, version: uat.version, altDeadline: null });
    expect((await plan('layla', 'charter')).marks.map((m) => m.kind)).toEqual(['day_off']);
    expect((await plan('layla', 'schedule')).marks.map((m) => m.kind)).toEqual(['late', 'day_off']);
  });

  it('hold in the contract’s column what the contract says and nothing else, on the page and in the file', async () => {
    const manager = l.api('layla');
    // The clause says "ready by 15 May 2027", a Saturday, and the Project plan's task is due on Thursday 13 May; the other day is the manager's own.
    await manager.plan.addTask.mutate({ projectId: P, name: 'Hosting handed over', milestone: true, deadline: '2027-05-13' });
    const hosting = (await manager.plan.get.query({ projectId: P })).tasks.find((t) => t.name === 'Hosting handed over')!;
    await manager.plan.updateTask.mutate({ taskId: hosting.id, version: hosting.version, deadlineSource: 'Annex B, B.5' });
    await manager.plan.addTask.mutate({ projectId: P, name: 'Team day held', milestone: true, deadline: '2027-06-01' });
    const { versionId } = await manager.plans.newVersion.mutate({ documentId: (await plan('layla', 'schedule')).documentId! });
    const draft = await plan('layla', 'schedule');
    expect(draft).toMatchObject({ version: { id: versionId }, scheduleOutOfDate: true });
    await manager.plans.refreshMilestones.mutate({ versionId, rowVersion: draft.version!.rowVersion });
    const now = await plan('layla', 'schedule');
    expect(now.scheduleOutOfDate).toBe(false);
    const section = now.version!.content.sections.milestones;
    if (section?.block !== 'table') throw new Error('a table');
    const given = new Map(section.rows.map((r) => [r.cells.milestone, r.cells.contract]));
    // The kick-off's task has no due date, and the contract's own M1 gives its day.
    expect(['Project kick-off', 'Hosting handed over', 'Team day held', 'Go-live'].map((name) => given.get(name))).toEqual(['2027-01-17', '2027-05-15', '', '2027-08-31']);
    expect(now.marks).toContainEqual(expect.objectContaining({ kind: 'day_off', name: 'Hosting handed over', due: '2027-05-15', off: { on: '2027-05-15', by: '2027-05-13', holiday: false } }));
    const english = await wordsOf(versionId);
    expect(english).toContain('15 May 2027 (a Saturday, so by 13 May)');
    expect(english).toMatch(/Team day held\s+None given/);
    expect(await wordsOf(versionId, 'ar')).toContain('لم يُحدَّد');
  });
});

describe('a communication plan’s rhythms', { timeout: 120_000 }, () => {
  const link = async (key: 'report' | 'steering', words: string) => {
    const f = await fact(l, 'obligation', words);
    const item = (await l.api('layla').communication.items.query({ projectId: P })).items.find((i) => i.id === FIXTURE.message(key))!;
    await l.api('layla').communication.update.mutate({
      id: item.id,
      version: item.version,
      item: {
        what: item.what, audiencePartyId: DEMO.partyClient, audienceGroup: null, purpose: null, frequency: item.frequency, channel: null, ownerPersonId: item.owner?.id ?? null,
        namedPersonIds: [], kind: 'report', language: 'en', obligationFactId: f.id, sharing: item.sharing,
      },
    });
  };

  it('are not given as settled while the contract gives two and the question is open', async () => {
    await link('report', 'written progress report');
    await link('steering', 'steering committee');
    const p = await plan('layla', 'communication');
    const both = [
      { rhythm: 'Every two weeks', source: 'Clause 6.2' },
      { rhythm: 'Monthly', source: 'Annex B' },
    ];
    const marks = [...p.marks].sort((a, b) => b.entryId.localeCompare(a.entryId));
    expect(marks.map((m) => [m.kind, m.section, m.entryId, m.kind === 'open_rhythm' && m.rhythms.map((r) => ({ ...r, source: r.source?.startsWith('Annex B') ? 'Annex B' : r.source }))])).toEqual([
      ['open_rhythm', 'plan', FIXTURE.message('report'), both],
      ['open_rhythm', 'plan', FIXTURE.message('steering'), both],
    ]);
    expect(await wordsOf(p.version!.id)).toContain('Not settled: the contract gives');
  });

  it('are given alone once the question is settled', async () => {
    const finding = (await l.api('layla').reading.findings.query({ projectId: P })).find((f) => f.title === 'Two reporting rhythms')!;
    await l.api('layla').reading.setFinding.mutate({ findingId: finding.id, version: finding.version, status: 'resolved', note: 'Two reports: one in writing, one in the committee.' });
    expect((await plan('layla', 'communication')).marks).toEqual([]);
  });

  it('are not given as settled when the contract is read again and the question comes back, though its facts have other ids', async () => {
    await l.api('layla').reading.start.mutate({ projectId: P });
    await l.built.worker.drain();
    expect((await plan('layla', 'communication')).marks.map((m) => m.entryId).sort()).toEqual([FIXTURE.message('report'), FIXTURE.message('steering')].sort());
  });
});
