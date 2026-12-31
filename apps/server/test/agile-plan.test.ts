/**
 * Work in sprints in the plan (docs/delivery-and-agile.md sections 5.3, 7.1 and 17.1), on Wadi Ghaim
 * refill app as its fixture plays it to Wednesday 10 March 2027: the Schedule with Build as one block of
 * its ten planned sprints, scheduled by the engine with its links, and the work after it moving with it;
 * each item in a sprint dated by its sprint and never moved by links; items in no sprint off the
 * Schedule and counted; the sprint lane; the Qamar patient portal's Schedule as it was. Then a top-level
 * row marked "Runs in sprints" and back, and "Add sprints until {date}" on a project in Sprints.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { readXlsx } from '@almodeer/documents';
import { messages } from '@almodeer/i18n';
import { renderPlanPdfHtml } from '../src/transfer/planExport';
import { code } from './helpers';
import { playedWadiGhaim, type Played } from './wadi-ghaim-setup';

let t: Played;
const refused = (e: unknown) => ['FORBIDDEN', 'NOT_FOUND'].includes(code(e) ?? '');

beforeAll(async () => {
  t = await playedWadiGhaim();
}, 180_000);

afterAll(async () => {
  await t?.close();
});

const plan = (who: Parameters<Played['api']>[0] = 'layla', projectId = t.wg.project) => t.api(who).plan.get.query({ projectId });

describe('the Schedule of a Mixed project (section 17.1)', () => {
  it('draws Build as one block of its ten planned sprints, and the work after it from where the block ends', async () => {
    const p = await plan();
    const build = p.tasks.find((x) => x.id === t.wg.tasks.build)!;
    expect(build).toMatchObject({ inSprints: true, plannedSprints: 10, start: '2027-01-17', finish: '2027-06-03', sprintDated: false });
    const train = p.tasks.find((x) => x.id === t.wg.tasks.train)!;
    expect(train.start).toBe('2027-06-06');
    const roll = p.tasks.find((x) => x.name === 'Roll out to the branches')!;
    expect(roll.finish).toBe('2027-07-15');
    expect(p.keyDate).toMatchObject({ name: 'Rollout complete', deadline: '2027-07-29', planned: '2027-07-15' });
  });

  it('dates each item in a sprint by its sprint, under its epic, and leaves items in no sprint off the Schedule', async () => {
    const p = await plan();
    const reorder = p.tasks.find((x) => x.name === 'Reorder a refill from the prescription history')!;
    expect(reorder).toMatchObject({ kind: 'story', sprintDated: true, start: '2027-02-28', finish: '2027-03-11', estimate: 5, progress: 'done' });
    expect(p.agile!.sprints.find((s) => s.id === reorder.sprintId)).toMatchObject({ number: 4, state: 'active' });
    // In a running sprint an item is never behind: the burndown answers for the sprint (section 17.2).
    const hours = p.tasks.find((x) => x.name === 'Show each branch’s opening hours')!;
    expect(hours.progress).toBe('on_track');
    // An epic spans its items' sprints.
    const epic = p.tasks.find((x) => x.id === reorder.parentId)!;
    expect(epic).toMatchObject({ kind: 'epic', summary: true, sprintDated: true });
    expect(epic.start <= reorder.start && epic.finish >= reorder.finish).toBe(true);
    // The build pipeline is in no sprint: not on the Schedule, and counted with the rest of the backlog not yet planned.
    expect(p.tasks.some((x) => x.name === 'Set up the build pipeline')).toBe(false);
    expect(p.agile!.notInSprint).toBeGreaterThan(0);
    expect(p.agile).toMatchObject({ approach: 'hybrid', sprintWeeks: 2, estimates: 'points', runsSprints: true });
  });

  it('marks the milestone each release delivers with the release and its points done of its scope, as the backlog’s release bars count them', async () => {
    const p = await plan();
    const page = await t.api('layla').backlog.page.query({ projectId: t.wg.project });
    const first = p.agile!.releases.find((r) => r.milestoneId === t.wg.tasks.firstRelease)!;
    expect(first).toMatchObject({ number: 1, name: null, unit: 'points' });
    const bar = page.bars.find((b) => b.release.number === 1)!;
    expect([first.done, first.scope]).toEqual([bar.done, bar.scope]);
    expect(first.scope).toBeGreaterThan(first.done);
    expect(p.tasks.find((x) => x.id === t.wg.tasks.firstRelease)!.milestone).toBe(true);
  });

  it('plans the milestone each release delivers on the release’s planned date, before its due date, so none reads as late', async () => {
    const p = await plan();
    const at = (id: string) => p.tasks.find((x) => x.id === id)!;
    // First release accepted where Release 1 is planned, the end of Sprint 6; Full release accepted where Release 2 is, the end of Sprint 10.
    expect(at(t.wg.tasks.firstRelease)).toMatchObject({ milestone: true, finish: '2027-04-08', deadlineMissed: false });
    expect(at(t.wg.tasks.fullRelease)).toMatchObject({ milestone: true, finish: '2027-06-03', deadlineMissed: false });
    expect(at(t.wg.tasks.rolloutComplete)).toMatchObject({ milestone: true, finish: '2027-07-15', deadlineMissed: false });
    for (const id of [t.wg.tasks.firstRelease, t.wg.tasks.fullRelease, t.wg.tasks.rolloutComplete]) expect(at(id).progress).not.toBe('late');
    // The milestone keeps "as soon as possible" as its own: the release holds it, not a date written on the task.
    expect(at(t.wg.tasks.firstRelease).constraint).toEqual({ type: 'ASAP', date: null });
    expect(p.counts.late).toBe(0);
  });

  it('gives a team member the same figures as the project manager: nothing late, no commitment stuck, a day before Sprint 4 ends', async () => {
    for (const who of ['layla', 'lina'] as const) {
      const p = await plan(who);
      expect(p.agile).not.toBeNull();
      expect(p.counts.late).toBe(0);
      expect(p.keyDate).toMatchObject({ name: 'Rollout complete', planned: '2027-07-15', late: false });
      const c = await t.api(who).commitments.list.query({ projectId: t.wg.project });
      expect(c.commitments.filter((x) => !x.kept && (x.overdue || x.reasons.length > 0))).toEqual([]);
    }
  });

  it('has the client’s product owner wait on what is shared with them and they accept, and the project manager on the rest (section 17.2)', async () => {
    const waits = async (who: 'layla' | 'lina' | 'omar') => {
      const [p, { commitments }] = await Promise.all([plan(who), t.api(who).commitments.list.query({ projectId: t.wg.project })]);
      const open = p.tasks.filter((x) => x.sprintId === t.wg.sprints[4] && x.kind !== 'epic' && x.status !== 'done').map((x) => commitments.find((c) => c.taskId === x.id)!);
      return open.map((c) => [c.name, c.waitingSource, ...c.waiting.map((id) => p.people.find((x) => x.id === id)!.name)]);
    };
    const all = (...said: string[]) => ['Choose a branch for pick-up', 'Pharmacist approves or queries a refill', 'Show each branch’s opening hours'].map((name) => [name, ...said]);
    for (const who of ['layla', 'lina', 'omar'] as const) expect((await waits(who)).sort()).toEqual(all('product_owner', 'Reem Khatib'));
    // What the client can’t read, nobody of theirs waits on.
    const { shares } = await t.api('layla').backlog.page.query({ projectId: t.wg.project });
    const share = shares.find((s) => s.partyId === t.wg.partyClient && s.subject === 'release')!;
    await t.api('layla').backlog.unshare.mutate({ projectId: t.wg.project, shareId: share.id });
    try {
      expect((await waits('layla')).sort()).toEqual(all('manager', 'Layla Haddad'));
    } finally {
      await t.api('layla').backlog.share.mutate({ projectId: t.wg.project, partyId: share.partyId, subject: 'release', id: share.subjectId });
    }
  });

  it('moves a release’s milestone with the release’s planned date, and leaves it where its links or its clause put it once the release has none', async () => {
    const r1 = (await t.api('layla').releases.get.query({ projectId: t.wg.project, number: 1 })).release;
    const set = async (plannedOn: string | null, version: number) =>
      (await t.api('layla').releases.update.mutate({ projectId: t.wg.project, releaseId: r1.id, version, name: r1.name, milestoneId: t.wg.tasks.firstRelease, plannedOn })).version;
    const finish = async () => (await plan()).tasks.find((x) => x.id === t.wg.tasks.firstRelease)!.finish;
    let version = await set('2027-04-22', r1.version);
    try {
      expect(await finish()).toBe('2027-04-22');
      version = await set(null, version);
      // With no planned date and no link, a milestone stands on the date its clause gives, as any milestone does.
      expect(await finish()).toBe('2027-04-29');
    } finally {
      await set('2027-04-08', version);
    }
    expect(await finish()).toBe('2027-04-08');
  });

  it('keeps an item where its sprint is whatever its links say, and the sprint lane holds the ten sprints in order', async () => {
    const p = await plan('omar');
    expect(p.agile!.runsSprints).toBe(false);
    expect(p.agile!.sprints.map((s) => [s.number, s.state])).toEqual([
      [1, 'closed'],
      [2, 'closed'],
      [3, 'closed'],
      [4, 'active'],
      [5, 'planned'],
      [6, 'planned'],
      [7, 'planned'],
      [8, 'planned'],
      [9, 'planned'],
      [10, 'planned'],
    ]);
    for (const item of p.tasks.filter((x) => x.sprintDated && x.kind !== 'epic' && x.sprintId)) {
      const s = p.agile!.sprints.find((x) => x.id === item.sprintId)!;
      expect([item.start, item.finish]).toEqual([s.startsOn, s.endsOn]);
    }
  });

  it('leaves the Qamar patient portal’s Schedule exactly as it was, with no sprint in it', async () => {
    const q = await plan('layla', DEMO.project);
    expect(q.agile).toBeNull();
    expect(q.tasks.every((x) => x.kind === 'task' && !x.sprintDated && !x.inSprints && x.sprintId === null && x.estimate === null)).toBe(true);
  });

  it('moves no item in a sprint when unfinished work moves to after today', async () => {
    const preview = await t.api('layla').plan.moveUnfinishedPreview.query({ projectId: t.wg.project });
    const items = new Set((await plan()).tasks.filter((x) => x.sprintDated).map((x) => x.id));
    expect(preview.moved.filter((m) => items.has(m.taskId))).toEqual([]);
    expect(preview.updates.filter((u) => items.has(u.taskId))).toEqual([]);
    expect(preview.closeFirst).toEqual([]);
  });

  it('names a running sprint past its last day, to be closed first so its unfinished items move with it', async () => {
    const pinned = t.env.ALMODEER_TODAY!;
    t.day('2027-03-14');
    try {
      const preview = await t.api('layla').plan.moveUnfinishedPreview.query({ projectId: t.wg.project });
      expect(preview.closeFirst).toEqual([{ number: 4, name: null }]);
    } finally {
      t.day(pinned);
    }
    // The Qamar patient portal runs no sprint.
    expect((await t.api('layla').plan.moveUnfinishedPreview.query({ projectId: DEMO.project })).closeFirst).toEqual([]);
  });
});

describe('the Schedule’s files (section 17.1)', () => {
  const download = (url: string) => t.built.app.fetch(new Request(`http://localhost:8787${url}`));

  it('give each row its kind, sprint and estimate in Excel, with the lane of sprints on a sheet of its own, in each language', async () => {
    const p = await plan();
    for (const language of ['en', 'ar'] as const) {
      const { url } = await t.api('omar').transfer.planExportLink.mutate({ projectId: t.wg.project, format: 'xlsx', language, from: null, to: null, zoom: 'months', critical: false, baseline: false });
      const read = readXlsx(new Uint8Array(await (await download(url)).arrayBuffer()));
      if (!read.ok) throw new Error(read.reason);
      const m = messages(language);
      const sw = m.agilePlan.schedule;
      const rows = read.sheets[0]!.rows.map((r) => r.map((c) => c.value));
      expect(rows[0]!.slice(3, 7)).toEqual([m.transfer.columns.name, sw.exportKind, sw.exportSprint, sw.exportEstimate]);
      const reorder = p.tasks.find((x) => x.name === 'Reorder a refill from the prescription history')!;
      expect(rows[reorder.row]!.slice(3, 7)).toEqual([reorder.name, m.agile.kinds.story, language === 'en' ? 'Sprint 4' : 'الدورة 4', 5]);
      const build = p.tasks.find((x) => x.id === t.wg.tasks.build)!;
      expect(rows[build.row]![5]).toBe(language === 'en' ? 'A block of 10 sprints' : 'كتلة من 10 دورات');
      const lane = read.sheets[1]!;
      expect(lane.name).toBe(sw.lane);
      expect(lane.rows.map((r) => r.map((c) => c.value)).slice(0, 5)).toEqual([
        [sw.exportSprint, sw.exportStarts, sw.exportEnds, sw.exportState, sw.exportPhase],
        [language === 'en' ? 'Sprint 1' : 'الدورة 1', { date: '2027-01-17' }, { date: '2027-01-28' }, sw.states.closed, 'Build'],
        [language === 'en' ? 'Sprint 2' : 'الدورة 2', { date: '2027-01-31' }, { date: '2027-02-11' }, sw.states.closed, 'Build'],
        [language === 'en' ? 'Sprint 3' : 'الدورة 3', { date: '2027-02-14' }, { date: '2027-02-25' }, sw.states.closed, 'Build'],
        [language === 'en' ? 'Sprint 4' : 'الدورة 4', { date: '2027-02-28' }, { date: '2027-03-11' }, sw.states.active, 'Build'],
      ]);
    }
  });

  it('draw the lane of sprints above the rows in the PDF, with the kind, sprint and estimate columns, and none of it for the Qamar patient portal', async () => {
    const p = await plan();
    const options = { language: 'en' as const, from: null, to: null, zoom: 'months' as const, critical: false, baseline: false };
    const html = renderPlanPdfHtml({ snapshot: p, project: { name: 'Wadi Ghaim refill app', code: 'WGR', client: 'Wadi Ghaim Pharmacies' }, lateWork: 0, finish: null }, options);
    expect(html).toContain('class="lane"');
    expect(html).toContain('>Sprints</td>');
    expect(html).toContain('>Estimate</th>');
    // At this zoom a sprint's box has room for its number, and a closed sprint is filled in ink.
    const lane = html.slice(html.indexOf('<svg class="lane"'), html.indexOf('</svg>', html.indexOf('<svg class="lane"')));
    expect(lane.match(/<rect /g)).toHaveLength(10);
    expect(lane).toContain('>4</text>');
    const q = await plan('layla', DEMO.project);
    const qamar = renderPlanPdfHtml({ snapshot: q, project: { name: 'Qamar patient portal', code: 'QPP', client: 'Qamar Hospital' }, lateWork: 0, finish: null }, options);
    expect(qamar).not.toContain('class="lane"');
    expect(qamar).not.toContain('>Estimate<');
  });
});

describe('the backlog’s "Export to Excel" (section 6.2)', () => {
  const download = (url: string) => t.built.app.fetch(new Request(`http://localhost:8787${url}`));
  const sheet = async (who: Parameters<Played['api']>[0], language: 'en' | 'ar' = 'en') => {
    const { url } = await t.api(who).backlogExport.link.mutate({ projectId: t.wg.project, language });
    const res = await download(url);
    expect(res.status).toBe(200);
    const read = readXlsx(new Uint8Array(await res.arrayBuffer()));
    if (!read.ok) throw new Error(read.reason);
    return read.sheets[0]!.rows.map((r) => r.map((c) => c.value));
  };

  it('gives the managers, the team lead and the sponsor every item in the backlog’s order, with the columns the design lists', async () => {
    const page = await t.api('layla').backlog.page.query({ projectId: t.wg.project });
    for (const who of ['layla', 'hana', 'yousef', 'omar'] as const) {
      const rows = await sheet(who);
      expect(rows[0]).toEqual(['Kind', 'Name', 'Epic', 'Estimate', 'Sprint', 'Release', 'Column', 'Owner', 'Acceptance criteria', 'State']);
      const all = [...(page.groups.current?.items ?? []), ...(page.groups.next?.items ?? []), ...page.groups.notInSprint, ...page.groups.done];
      expect(rows.length - 1).toBe(all.length);
      const reorder = rows.find((r) => r[1] === 'Reorder a refill from the prescription history')!;
      expect(reorder).toEqual(['Story', 'Reorder a refill from the prescription history', 'Refill ordering', 5, 'Sprint 4', 'Release 1', 'Done', 'Tariq Habib', expect.any(String), 'Done']);
      expect(rows.find((r) => r[1] === 'Set up the build pipeline')!.slice(4, 6)).toEqual([null, null]);
    }
    const ar = await sheet('layla', 'ar');
    expect(ar[0]).toEqual(['النوع', 'الاسم', 'المحور', 'التقدير', 'الدورة', 'الإصدار', 'العمود', 'المسؤول', 'معايير القبول', 'الحالة']);
    expect(ar.find((r) => r[1] === 'Reorder a refill from the prescription history')!.slice(4, 6)).toEqual(['الدورة 4', 'الإصدار 1']);
  });

  it('gives the client’s product owner only the items shared with their party, with estimates and no epic or column', async () => {
    const shared = await t.api('reem').backlog.shared.query({ projectId: t.wg.project });
    const rows = await sheet('reem');
    expect(rows[0]).toEqual(['Kind', 'Name', 'Estimate', 'Sprint', 'Release', 'Owner', 'Acceptance criteria', 'State']);
    expect(rows.slice(1).map((r) => r[1])).toEqual(shared.items.map((i) => i.name));
    expect(rows.some((r) => r[1] === 'Set up the build pipeline')).toBe(false);
    expect(rows.slice(1).every((r) => r[4] === 'Release 1')).toBe(true);
  });

  it('is refused to a team member who does not lead the team, an observer and anyone off the project, and a link used by someone else finds nothing', async () => {
    for (const who of ['lina', 'observer', 'maha', 'salma'] as const) {
      await expect(t.api(who).backlogExport.link.mutate({ projectId: t.wg.project, language: 'en' })).rejects.toSatisfy(refused);
    }
    const { url } = await t.api('layla').backlogExport.link.mutate({ projectId: t.wg.project, language: 'en' });
    expect((await download(url.replace(/s=[^&]+/, 's=altered'))).status).toBe(403);
    expect((await download(`/api/projects/${DEMO.project}/backlog/export?l=en`)).status).toBe(403);
  });
});

describe('a client report’s parts (section 17.5)', () => {
  it('offers the managers the burndown and the releases’ likely dates for the client’s report alone, each left out until added', async () => {
    const page = async (id: string) => {
      const p = await t.api('layla').reports.get.query({ projectId: t.wg.project, id, locale: 'en' });
      if (p.view !== 'manager') throw new Error('Layla manages the project');
      return p;
    };
    const forClient = await t.api('layla').reports.create.mutate({ projectId: t.wg.project, kind: 'client_progress', audience: 'client', partyId: t.wg.partyClient, language: 'en' });
    const client = await page(forClient.id);
    expect(client.parts).toEqual({ offered: ['burndown', 'forecast'], added: [] });
    const forTeam = await t.api('layla').reports.create.mutate({ projectId: t.wg.project, kind: 'weekly_status', language: 'en' });
    expect((await page(forTeam.id)).parts.offered).toEqual([]);
    const withBurndown = await t.api('hana').reports.setParts.mutate({ id: forClient.id, version: client.version, add: ['burndown'], remove: [] });
    const flagged = await page(forClient.id);
    expect(flagged.parts.added).toEqual(['burndown']);
    expect(flagged.flagged.blocks).toContain('sprints');
    await t.api('layla').reports.setParts.mutate({ id: forClient.id, version: withBurndown.version, add: [], remove: ['burndown'] });
    expect((await page(forClient.id)).flagged.blocks).not.toContain('sprints');
    // The parts are the managers' to choose: the sponsor reads no draft.
    await expect(t.api('omar').reports.setParts.mutate({ id: forClient.id, version: withBurndown.version + 1, add: ['forecast'], remove: [] })).rejects.toThrow();
  });
});

describe('the plan set’s Schedule on a project with sprints (section 17.8)', () => {
  /** A milestone fact the project manager confirmed, so the plan set can be drafted: Wadi Ghaim's fixture reads no contract. */
  const confirmFact = async (projectId: string) => {
    await t.owner.query(
      `insert into contract_item (id, org_id, project_id, kind, fields, origin, review_status, reviewed_by, reviewed_at)
       values (app.uuidv7(), $1, $2, 'milestone', $3, 'manual', 'confirmed', $4, now())`,
      [DEMO.org, projectId, JSON.stringify({ title: 'Rollout complete', date: '2027-07-29', dateRule: null }), DEMO.users.layla.id],
    );
  };

  it('keeps the name Schedule on a Mixed project and gains "Releases and sprints", composed from the records', async () => {
    await confirmFact(t.wg.project);
    await t.api('layla').plans.draft.mutate({ projectId: t.wg.project, kinds: ['schedule'], language: 'en' });
    const page = await t.api('layla').plans.get.query({ projectId: t.wg.project, kind: 'schedule' });
    expect(page).toMatchObject({ sprints: true, releasePlan: false });
    const section = page.version!.content.sections.releases;
    if (section?.block !== 'table') throw new Error('a table');
    expect(section.rows.map((r) => r.cells)).toEqual([
      { release: 'Release 1', milestone: 'First release accepted', due: '2027-04-29', planned: '2027-04-08', sprints: 'Sprints 1 to 6', scope: '96 points' },
      { release: 'Release 2', milestone: 'Full release accepted', due: '2027-07-01', planned: '2027-06-03', sprints: 'Sprints 7 to 10', scope: '60 points' },
    ]);
    // Neither release is planned after its milestone's due date, so the second opinion's new check finds nothing.
    await t.api('layla').plans.challenge.mutate({ versionId: page.version!.id });
    const reviewed = await t.api('layla').plans.get.query({ projectId: t.wg.project, kind: 'schedule' });
    expect(reviewed.points.filter((p) => p.code === 'release_late')).toEqual([]);
    const list = await t.api('layla').plans.list.query({ projectId: t.wg.project });
    if (!list.visible) throw new Error('Layla sees the plans');
    expect(list.plans.find((p) => p.kind === 'schedule')).toMatchObject({ sprints: true, releasePlan: false });
    expect(list.plans.find((p) => p.kind === 'charter')).toMatchObject({ releasePlan: false });
  });

  it('flags a release planned after its milestone’s due date in the second opinion, certain from the records', async () => {
    const page = await t.api('layla').plans.get.query({ projectId: t.wg.project, kind: 'schedule' });
    const v = page.version!;
    const section = v.content.sections.releases;
    if (section?.block !== 'table') throw new Error('a table');
    const late = { ...section, rows: section.rows.map((r, i) => (i === 0 ? { ...r, cells: { ...r.cells, planned: '2027-05-06' } } : r)) };
    await t.api('layla').plans.editSection.mutate({ versionId: v.id, rowVersion: v.rowVersion, section: 'releases', value: late });
    await t.api('layla').plans.challenge.mutate({ versionId: v.id });
    const reviewed = await t.api('layla').plans.get.query({ projectId: t.wg.project, kind: 'schedule' });
    expect(reviewed.points.filter((p) => p.code === 'release_late').map((p) => [p.section, p.subject])).toEqual([['releases', 'Release 1']]);
  });

  it('names the Schedule of a project in Sprints its release plan, and gives the Qamar patient portal no section of sprints', async () => {
    const made = await t.api('layla').newProject.create.mutate({
      name: 'Pharmacy loyalty card',
      code: 'PLC',
      client: 'Wadi Ghaim Pharmacies',
      ourParty: null,
      startsOn: '2027-03-14',
      finishesOn: '2027-06-30',
      template: 'sprints',
      approach: 'sprints',
      managerId: null,
      clientPart: 'our_side',
      people: [],
      language: 'en',
    });
    const list = await t.api('layla').plans.list.query({ projectId: made.projectId });
    if (!list.visible) throw new Error('Layla sees the plans');
    expect(list.plans.find((p) => p.kind === 'schedule')).toMatchObject({ sprints: true, releasePlan: true });
    const qamar = await t.api('layla').plans.list.query({ projectId: DEMO.project });
    if (!qamar.visible) throw new Error('Layla sees the plans');
    expect(qamar.plans.every((p) => !p.sprints && !p.releasePlan)).toBe(true);
    const schedule = await t.api('layla').plans.get.query({ projectId: DEMO.project, kind: 'schedule' });
    expect(Object.keys(schedule.version?.content.sections ?? {})).not.toContain('releases');
  });
});

describe('a phase that runs in sprints, marked on its task sheet (section 5.3)', () => {
  it('marks an empty top-level row of a Mixed project with its planned sprints, laid across it from its start, and takes them away again', async () => {
    // After Build, whose sprints run to 3 June 2027: a project's sprints never share a day (decision E50).
    const added = await t.api('layla').plan.addTask.mutate({ projectId: t.wg.project, name: 'Pharmacy kiosk pilot', duration: 5, start: '2027-08-01' });
    // Only the managers mark a phase: the team lead runs sprints, not the plan's shape.
    await expect(t.api('yousef').sprints.phase.mutate({ projectId: t.wg.project, taskId: added.id, version: added.version, plannedSprints: 2 })).rejects.toSatisfy(refused);
    const marked = await t.api('hana').sprints.phase.mutate({ projectId: t.wg.project, taskId: added.id, version: added.version, plannedSprints: 2 });
    let p = await plan();
    const pilot = p.tasks.find((x) => x.id === added.id)!;
    expect(pilot).toMatchObject({ inSprints: true, plannedSprints: 2, duration: 20 });
    const own = p.agile!.sprints.filter((s) => s.phaseId === added.id);
    expect(own.map((s) => s.state)).toEqual(['planned', 'planned']);
    expect([pilot.start, own[0]!.startsOn]).toEqual(['2027-08-01', '2027-08-01']);
    // One more planned sprint lengthens the block by a sprint.
    const three = await t.api('layla').sprints.phase.mutate({ projectId: t.wg.project, taskId: added.id, version: marked.version, plannedSprints: 3 });
    p = await plan();
    expect(p.tasks.find((x) => x.id === added.id)).toMatchObject({ plannedSprints: 3, duration: 30 });
    expect(p.agile!.sprints.filter((s) => s.phaseId === added.id)).toHaveLength(3);
    // Back to step by step: its planned sprints go, its length stays for the managers to change.
    await expect(t.api('yousef').sprints.phaseOff.mutate({ projectId: t.wg.project, taskId: added.id, version: three.version })).rejects.toSatisfy(refused);
    await t.api('layla').sprints.phaseOff.mutate({ projectId: t.wg.project, taskId: added.id, version: three.version });
    p = await plan();
    expect(p.tasks.find((x) => x.id === added.id)).toMatchObject({ inSprints: false, plannedSprints: null });
    expect(p.agile!.sprints.filter((s) => s.phaseId === added.id)).toEqual([]);
    await t.api('layla').plan.deleteTasks.mutate({ projectId: t.wg.project, tasks: [{ taskId: added.id, version: p.tasks.find((x) => x.id === added.id)!.version }] });
  });

  it('keeps Build in sprints, since its sprints have started and hold items', async () => {
    const build = (await plan()).tasks.find((x) => x.id === t.wg.tasks.build)!;
    await expect(t.api('layla').sprints.phaseOff.mutate({ projectId: t.wg.project, taskId: build.id, version: build.version })).rejects.toSatisfy((e) => e instanceof Error && e.message === 'phaseHoldsWork');
  });
});

describe('"Add sprints until {date}" on a project in Sprints (section 7.1)', () => {
  it('lays planned sprints back to back up to the day chosen, for the managers and the team lead, and nowhere but a project in Sprints', async () => {
    const made = await t.api('layla').newProject.create.mutate({
      name: 'Pharmacy kiosk app',
      code: 'PKA',
      client: 'Wadi Ghaim Pharmacies',
      ourParty: null,
      startsOn: '2027-03-14',
      finishesOn: '2027-06-30',
      template: 'sprints',
      approach: 'sprints',
      managerId: null,
      clientPart: 'our_side',
      people: [],
      language: 'en',
    });
    const planning = await t.api('layla').sprints.planning.query({ projectId: made.projectId });
    expect(planning.addSprints).toEqual({ weeks: 2, next: { number: 1, startsOn: '2027-03-14' } });
    // The sheet says what the button would add before it is pressed, and nothing is written meanwhile.
    expect((await t.api('layla').sprints.addPreview.query({ projectId: made.projectId, until: '2027-04-30' })).sprints).toEqual([
      { number: 1, startsOn: '2027-03-14', endsOn: '2027-03-25' },
      { number: 2, startsOn: '2027-03-28', endsOn: '2027-04-08' },
      { number: 3, startsOn: '2027-04-11', endsOn: '2027-04-22' },
      { number: 4, startsOn: '2027-04-25', endsOn: '2027-05-06' },
    ]);
    expect((await t.api('layla').sprints.addPreview.query({ projectId: made.projectId, until: '2027-03-10' })).sprints).toEqual([]);
    await expect(t.api('omar').sprints.addPreview.query({ projectId: made.projectId, until: '2027-04-30' })).rejects.toSatisfy(refused);
    // While no day is chosen it says which sprint comes next, and when it starts.
    expect(await t.api('layla').sprints.addPreview.query({ projectId: made.projectId, until: null })).toEqual({ next: { number: 1, startsOn: '2027-03-14' }, sprints: [] });
    const first = await t.api('layla').sprints.addUntil.mutate({ projectId: made.projectId, until: '2027-04-30' });
    expect(first.added).toBe(4);
    const p = await plan('layla', made.projectId);
    expect(p.agile!.sprints.map((s) => [s.number, s.startsOn, s.endsOn])).toEqual([
      [1, '2027-03-14', '2027-03-25'],
      [2, '2027-03-28', '2027-04-08'],
      [3, '2027-04-11', '2027-04-22'],
      [4, '2027-04-25', '2027-05-06'],
    ]);
    // A second call goes on from the week after the last.
    expect((await t.api('layla').sprints.addPreview.query({ projectId: made.projectId, until: '2027-05-09' })).sprints).toEqual([{ number: 5, startsOn: '2027-05-09', endsOn: '2027-05-20' }]);
    expect((await t.api('layla').sprints.addUntil.mutate({ projectId: made.projectId, until: '2027-05-09' })).added).toBe(1);
    expect((await t.api('layla').sprints.planning.query({ projectId: made.projectId })).addSprints?.next).toEqual({ number: 6, startsOn: '2027-05-23' });
    // Once the last one laid out has ended, the next starts with the first week that begins on or after today.
    t.day('2027-06-02');
    expect((await t.api('layla').sprints.planning.query({ projectId: made.projectId })).addSprints?.next).toEqual({ number: 6, startsOn: '2027-06-06' });
    t.day('2027-03-10');
    // A Mixed project lays its sprints by its phases, not by a date.
    await expect(t.api('layla').sprints.addUntil.mutate({ projectId: t.wg.project, until: '2027-12-31' })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    expect((await t.api('yousef').sprints.planning.query({ projectId: t.wg.project })).addSprints).toBeNull();
    await expect(t.api('omar').sprints.addUntil.mutate({ projectId: made.projectId, until: '2027-12-31' })).rejects.toSatisfy(refused);
  });
});
