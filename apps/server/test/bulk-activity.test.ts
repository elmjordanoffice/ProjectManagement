/**
 * Changing several tasks at once, pasting rows from a spreadsheet, redo, and a task's activity
 * (UX-60, UX-55) through the API: who may do each, that each change is one change with an exact
 * undo and redo, how comments name people, and that files on comments reach exactly the people who
 * see the task.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool, DEMO } from '@almodeer/db';
import { createCalendar } from '@almodeer/schedule';
import { planId } from '../../../packages/db/seed/plan';
import { OTHER, prepareTestDatabase } from '../../../packages/db/test/harness';
import { createApp, ORG_HEADER } from '../src/app';
import { loadEnv } from '../src/env';
import { groupChanges } from '../src/routers/tasks';
import { pastedRows, readPastedPlan } from '../src/transfer/planImport';
import { MAX_ATTACHMENT_BYTES } from '../src/uploads';
import { baseEnv, client as clientFor, code, signIn } from './helpers';

const TODAY = '2027-03-10';
const P = DEMO.project;
const WEEK = createCalendar({ workingWeekdays: [0, 1, 2, 3, 4], holidays: [] });

let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
const WHO = ['layla', 'hana', 'yousef', 'omar', 'salma', 'rami'] as const;
type Who = (typeof WHO)[number] | 'other';
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who], who === 'other' ? OTHER.org : DEMO.org);
const plan = () => api('layla').plan.get.query({ projectId: P });
const task = async (key: string) => (await plan()).tasks.find((t) => t.id === planId(key))!;
const refused = (promise: Promise<unknown>) =>
  promise.then(
    () => 'saved',
    (e: unknown) => code(e),
  );

beforeAll(async () => {
  await prepareTestDatabase();
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  built = createApp(loadEnv({ ...baseEnv, ALMODEER_TODAY: TODAY }), pools);
  for (const who of WHO) cookies[who] = await signIn(built.app, DEMO.users[who].email);
  cookies.other = await signIn(built.app, OTHER.pm.email);
}, 90_000);

afterAll(async () => {
  await built?.events.stop();
  await pools?.app.end();
  await pools?.auth.end();
});

describe('changing several tasks at once', () => {
  it('deletes chosen tasks with what is under them in one change, and puts back the same tasks', async () => {
    const before = await plan();
    const chosen = [await task('ux'), await task('design')];
    const tasks = chosen.map((t) => ({ taskId: t.id, version: t.version }));
    for (const who of ['yousef', 'omar', 'salma', 'other'] as const) {
      expect([who, await refused(api(who).plan.deleteTasks.mutate({ projectId: P, tasks }))]).toEqual([who, 'FORBIDDEN']);
    }
    expect(await refused(api('layla').plan.deleteTasks.mutate({ projectId: P, tasks: [{ ...tasks[0]!, version: tasks[0]!.version - 1 }] }))).toBe('CONFLICT');

    const done = await api('layla').plan.deleteTasks.mutate({ projectId: P, tasks });
    // The design phase and its five tasks; "ux" is one of them, so it is not counted twice.
    expect(done.deleted).toBe(6);
    expect((await plan()).tasks.length).toBe(before.tasks.length - 6);
    // Only the person who deleted them puts them back.
    expect(await refused(api('hana').plan.restoreTasks.mutate({ trashId: done.trashId }))).toBe('NOT_FOUND');
    const back = await api('layla').plan.restoreTasks.mutate({ trashId: done.trashId });
    expect(back.tasks.map((t) => t.taskId).sort()).toEqual(tasks.map((t) => t.taskId).sort());
    const after = await plan();
    expect(after.tasks.map((t) => [t.id, t.name, t.start, t.finish])).toEqual(before.tasks.map((t) => [t.id, t.name, t.start, t.finish]));
    expect(after.links.map((l) => l.id).sort()).toEqual(before.links.map((l) => l.id).sort());
    // The redo deletes them again at the versions restored.
    const again = await api('layla').plan.deleteTasks.mutate({ projectId: P, tasks: back.tasks });
    await api('layla').plan.restoreTasks.mutate({ trashId: again.trashId });
  });

  it('shifts tasks to new starts in one change and undoes and redoes it exactly', async () => {
    const before = await plan();
    const [sdd, ux] = [await task('sdd'), await task('ux')];
    const moved = [
      { taskId: sdd.id, version: sdd.version, start: WEEK.addWorkdays(sdd.start, 3) },
      { taskId: ux.id, version: ux.version, start: WEEK.addWorkdays(ux.start, 3) },
    ];
    expect(await refused(api('yousef').plan.setStarts.mutate({ projectId: P, tasks: moved }))).toBe('FORBIDDEN');
    expect(await refused(api('layla').plan.setStarts.mutate({ projectId: P, tasks: [{ ...moved[0]!, taskId: planId('design') }] }))).toBe('BAD_REQUEST');
    const done = await api('layla').plan.setStarts.mutate({ projectId: P, tasks: moved });
    const shifted = await plan();
    expect(shifted.tasks.find((t) => t.id === sdd.id)!.start >= moved[0]!.start).toBe(true);
    expect(shifted.tasks.find((t) => t.id === ux.id)!.start).toBe(moved[1]!.start);

    const undone = await api('layla').plan.restoreMovedWork.mutate({ projectId: P, tasks: done.restore });
    expect((await plan()).tasks.map((t) => [t.id, t.start, t.finish, t.constraint])).toEqual(before.tasks.map((t) => [t.id, t.start, t.finish, t.constraint]));
    const versions = new Map(undone.versions.map((v) => [v.taskId, v.version]));
    await api('layla').plan.setStarts.mutate({ projectId: P, tasks: moved.map((m) => ({ ...m, version: versions.get(m.taskId)! })) });
    expect((await plan()).tasks.map((t) => [t.id, t.start])).toEqual(shifted.tasks.map((t) => [t.id, t.start]));
    const now = await plan();
    await api('layla').plan.restoreMovedWork.mutate({
      projectId: P,
      tasks: done.restore.map((r) => ({ ...r, version: now.tasks.find((t) => t.id === r.taskId)!.version })),
    });
  });

  it('sets the status of several tasks, each only by someone who may, and only at the version seen', async () => {
    const [envs, booking] = [await task('envs'), await task('booking')];
    const tasks = [
      { taskId: envs.id, version: envs.version, status: 'in_progress' as const },
      { taskId: booking.id, version: booking.version, status: 'in_progress' as const },
    ];
    expect(await refused(api('omar').plan.setProgressMany.mutate({ projectId: P, tasks }))).toBe('FORBIDDEN');
    expect(await refused(api('layla').plan.setProgressMany.mutate({ projectId: P, tasks: [tasks[0]!, { ...tasks[1]!, version: 0 }] }))).toBe('CONFLICT');
    // Nothing was saved by the refused change, not even the first task.
    expect((await task('envs')).status).toBe('not_started');
    const done = await api('layla').plan.setProgressMany.mutate({ projectId: P, tasks });
    expect(done.versions.map((v) => v.taskId)).toEqual([envs.id, booking.id]);
    expect([(await task('envs')).status, (await task('booking')).status]).toEqual(['in_progress', 'in_progress']);
    await api('layla').plan.setProgressMany.mutate({ projectId: P, tasks: done.versions.map((v) => ({ ...v, status: 'not_started' as const })) });
  });

  it('links chosen tasks in sequence in one change, refuses a loop, and removes them on undo', async () => {
    const before = await plan();
    const links = [
      { predecessorId: planId('materials'), successorId: planId('handbook') },
      { predecessorId: planId('handbook'), successorId: planId('oldline') },
    ];
    expect(await refused(api('yousef').plan.addLinks.mutate({ projectId: P, links }))).toBe('FORBIDDEN');
    expect(await refused(api('layla').plan.addLinks.mutate({ projectId: P, links: [{ predecessorId: planId('golive'), successorId: planId('handbook') }] }))).toBe('BAD_REQUEST');
    expect(
      await refused(api('layla').plan.addLinks.mutate({ projectId: P, links: [...links, { predecessorId: planId('oldline'), successorId: planId('materials') }] })),
    ).toBe('BAD_REQUEST');
    expect((await plan()).links.length).toBe(before.links.length);
    const done = await api('layla').plan.addLinks.mutate({ projectId: P, links });
    expect((await plan()).links.length).toBe(before.links.length + 2);
    await api('layla').plan.removeLinks.mutate({ projectId: P, links: done.links.map((l) => ({ linkId: l.id, version: l.version })) });
    expect((await plan()).links.map((l) => l.id).sort()).toEqual(before.links.map((l) => l.id).sort());
  });

  it('assigns a person to several tasks in one change, refusing it whole when any task changed since', async () => {
    const [envs, booking] = [await task('envs'), await task('booking')];
    const hana = DEMO.people.hana;
    const add = (t: typeof envs) => ({ taskId: t.id, assignees: [...t.assignees, { personId: hana, allocation: 100 }], expected: t.assignees });
    expect(await refused(api('yousef').plan.assignMany.mutate({ projectId: P, tasks: [add(envs)] }))).toBe('FORBIDDEN');
    expect(await refused(api('layla').plan.assignMany.mutate({ projectId: P, tasks: [add(envs), { ...add(booking), expected: [] }] }))).toBe('CONFLICT');
    expect((await task('envs')).assignees.some((a) => a.personId === hana)).toBe(false);
    await api('layla').plan.assignMany.mutate({ projectId: P, tasks: [add(envs), add(booking)] });
    expect([(await task('envs')).assignees.length, (await task('booking')).assignees.length]).toEqual([envs.assignees.length + 1, booking.assignees.length + 1]);
    await api('layla').plan.assignMany.mutate({
      projectId: P,
      tasks: [envs, booking].map((t) => ({ taskId: t.id, assignees: t.assignees, expected: [...t.assignees, { personId: hana, allocation: 100 }] })),
    });
  });

  it('gives what moving unfinished work did, so the redo makes the same move after the undo', async () => {
    const layla = api('layla');
    const preview = await layla.plan.moveUnfinishedPreview.query({ projectId: P });
    const applied = await layla.plan.moveUnfinished.mutate({ projectId: P, expected: preview.updates.map((u) => ({ taskId: u.taskId, version: u.version })) });
    const moved = await plan();
    const undone = await layla.plan.restoreMovedWork.mutate({ projectId: P, tasks: applied.restore });
    const versions = new Map(undone.versions.map((v) => [v.taskId, v.version]));
    await layla.plan.restoreMovedWork.mutate({ projectId: P, tasks: applied.applied.map((a) => ({ ...a, version: versions.get(a.taskId)! })) });
    expect((await plan()).tasks.map((t) => [t.id, t.start, t.finish, t.duration])).toEqual(moved.tasks.map((t) => [t.id, t.start, t.finish, t.duration]));
    const now = await plan();
    await layla.plan.restoreMovedWork.mutate({ projectId: P, tasks: applied.restore.map((r) => ({ ...r, version: now.tasks.find((t) => t.id === r.taskId)!.version })) });
  });
});

describe('pasting rows from a spreadsheet', () => {
  it('reads cells the way Excel and Google Sheets copy them', () => {
    expect(pastedRows('Design\t5\r\n"Review, ""final""\tline"\t3\n\n\t\n')).toEqual([
      ['Design', '5'],
      ['Review, "final"\tline', '3'],
    ]);
  });

  it('reads rows with a heading as an Excel sheet, and recognises the columns of rows without one', () => {
    const team = ['Yousef Karim', 'Layla Haddad'];
    const headed = readPastedPlan('Task\tDuration\tAssigned to\nDraft the test plan\t4\tYousef Karim\n', WEEK, team);
    expect(headed.ok && headed.plan.tasks.map((t) => [t.name, t.duration, t.people.map((p) => p.name)])).toEqual([['Draft the test plan', 4, ['Yousef Karim']]]);

    const bare = readPastedPlan('1\tDraft the test plan\t4 days\t2027-04-04\tYousef Karim\t50%\n2\tTest plan signed\t0\t2027-04-08\tLayla Haddad\t\n', WEEK, team);
    expect(bare.ok).toBe(true);
    if (!bare.ok) return;
    expect(bare.plan.tasks.map((t) => ({ name: t.name, duration: t.duration, start: t.start, people: t.people.map((p) => p.name), percent: t.percent }))).toEqual([
      { name: 'Draft the test plan', duration: 4, start: '2027-04-04', people: ['Yousef Karim'], percent: 50 },
      { name: 'Test plan signed', duration: 0, start: '2027-04-08', people: ['Layla Haddad'], percent: 0 },
    ]);
    // A single name, as copied from one cell, is one task.
    const one = readPastedPlan('Order the test devices', WEEK, team);
    expect(one.ok && one.plan.tasks.map((t) => t.name)).toEqual(['Order the test devices']);
  });

  it('says why rows cannot be added', () => {
    expect(readPastedPlan('\n\t\n', WEEK, [])).toEqual({ ok: false, error: 'noTasks' });
    expect(readPastedPlan('5\t2027-04-04\n3\t2027-04-08\n', WEEK, [])).toEqual({ ok: false, error: 'noTaskColumn' });
    expect(readPastedPlan(Array.from({ length: 2002 }, (_, i) => `Task ${i}`).join('\n'), WEEK, [])).toEqual({ ok: false, error: 'tooMany' });
  });

  it('is for managers, previews against the plan, and adds the rows after the chosen task at its level as one change', async () => {
    const text = 'Draft the test plan\t4\nReview the test plan\t2\n';
    for (const who of ['yousef', 'omar', 'salma', 'other'] as const) {
      expect([who, await refused(api(who).transfer.readPaste.mutate({ projectId: P, text, afterTaskId: null }))]).toEqual([who, 'FORBIDDEN']);
    }
    expect(await refused(api('layla').transfer.readPaste.mutate({ projectId: P, text, afterTaskId: OTHER.taskA }))).toBe('BAD_REQUEST');

    const before = await plan();
    const read = await api('hana').transfer.readPaste.mutate({ projectId: P, text, afterTaskId: planId('system') });
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(read.preview.counts.tasks).toBe(2);
    expect((await plan()).tasks.length).toBe(before.tasks.length);

    const done = await api('hana').transfer.applyImport.mutate({ projectId: P, plan: read.plan, afterTaskId: planId('system') });
    expect(done.imported).toBe(2);
    const after = await plan();
    const testing = after.tasks.filter((t) => t.parentId === planId('testing')).map((t) => t.name);
    const at = testing.indexOf(before.tasks.find((t) => t.id === planId('system'))!.name);
    expect(testing.slice(at + 1, at + 3)).toEqual(['Draft the test plan', 'Review the test plan']);
    // The tasks that were after it keep their order and their versions.
    const later = before.tasks.filter((t) => t.parentId === planId('testing') && t.row > before.tasks.find((x) => x.id === planId('system'))!.row);
    for (const t of later) expect(after.tasks.find((x) => x.id === t.id)!.version).toBe(t.version);

    await api('hana').transfer.undoImport.mutate({ projectId: P, tasks: done.tasks });
    expect((await plan()).tasks.map((t) => t.id)).toEqual(before.tasks.map((t) => t.id));
  });
});

describe('a task’s activity', () => {
  it('groups rows saved together into one change, and a task put back reads as restored', () => {
    const at = new Date('2027-03-01T10:00:00Z');
    const later = new Date('2027-03-01T11:00:00Z');
    const row = (when: Date, action: string, details: Record<string, unknown> = {}, actor = 'a') => ({ at: when, actor_id: actor, actor_name: actor, action, details });
    const items = groupChanges([
      row(later, 'plan_task.insert'),
      row(at, 'plan_task.update', { changed: ['dates'] }),
      row(at, 'task_link.insert'),
      row(at, 'task_comment.insert'),
      row(at, 'plan_task.update', { changed: ['dates'] }, 'b'),
      row(new Date('2027-03-01T10:30:00Z'), 'plan_task.delete'),
    ]);
    expect(items.map((i) => [i.actorName, i.changes])).toEqual([
      ['a', ['dates', 'linkAdded']],
      ['b', ['dates']],
      ['a', ['deleted']],
      ['a', ['restored']],
    ]);
  });

  it('lists comments, check-ins and changes in the order they happened', async () => {
    const yousef = api('yousef');
    const sdd = await task('sdd');
    await api('layla').plan.updateTask.mutate({ taskId: sdd.id, version: sdd.version, notes: 'Section 5 waits on the interface specification.' });
    await yousef.tasks.addComment.mutate({ taskId: sdd.id, body: 'Sent the interface questions to the hospital.' });
    const { items } = await yousef.tasks.activity.query({ taskId: sdd.id });
    const kinds = new Set(items.map((i) => i.kind));
    expect([...kinds].sort()).toEqual(['change', 'checkin', 'comment']);
    const times = items.map((i) => new Date(i.at).getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(items.at(-1)).toMatchObject({ kind: 'comment', body: 'Sent the interface questions to the hospital.', mine: true });
    expect(items.at(-2)).toMatchObject({ kind: 'change', changes: ['notes'], actorName: 'Layla Haddad' });
    // The client and the vendor see no activity, and another organisation finds no task.
    for (const who of ['salma', 'rami', 'other'] as const) expect([who, await refused(api(who).tasks.activity.query({ taskId: sdd.id }))]).toEqual([who, 'NOT_FOUND']);
  });

  it('a comment names people on the project with "@", and editing it names whoever it names now', async () => {
    const omar = api('omar');
    const { id } = await omar.tasks.addComment.mutate({ taskId: planId('m2'), body: '@Yousef Karim and @Layla Haddad: is @Nobody Here needed? @Layla Haddad again.' });
    const comment = async () => (await omar.tasks.activity.query({ taskId: planId('m2') })).items.find((i) => i.id === id)!;
    const first = await comment();
    expect(first.kind === 'comment' && first.mentions.map((m) => m.name).sort()).toEqual(['Layla Haddad', 'Yousef Karim']);
    await omar.tasks.editComment.mutate({ commentId: id, body: 'Only @Hana Aziz now.' });
    const edited = await comment();
    expect(edited.kind === 'comment' && edited.mentions.map((m) => m.name)).toEqual(['Hana Aziz']);
    expect(await refused(api('yousef').tasks.editComment.mutate({ commentId: id, body: '@Yousef Karim' }))).toBe('NOT_FOUND');
    expect(await refused(omar.tasks.addComment.mutate({ taskId: planId('m2'), body: '   ' }))).toBe('BAD_REQUEST');
  });
});

describe('files on comments', () => {
  const sendFile = async (who: Who, taskId: string, bytes: Uint8Array, name = 'interface-questions.pdf') => {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(bytes)]), name);
    const res = await built.app.fetch(
      new Request(`http://localhost:8787/api/tasks/${taskId}/attachments`, {
        method: 'POST',
        body: form,
        headers: { cookie: cookies[who], [ORG_HEADER]: who === 'other' ? OTHER.org : DEMO.org, origin: baseEnv.APP_ORIGIN },
      }),
    );
    return { status: res.status, body: (await res.json()) as { id?: string; fileName?: string; fileSize?: number; error?: string } };
  };
  const bytes = new TextEncoder().encode('%PDF-1.4 questions for the hospital');

  it('a file waits for its uploader’s comment, then goes to whoever sees the task and nobody else', async () => {
    const sent = await sendFile('yousef', planId('sdd'), bytes);
    expect(sent).toMatchObject({ status: 201, body: { fileName: 'interface-questions.pdf', fileSize: bytes.byteLength } });
    const fileId = sent.body.id!;
    // Not yet sent: nobody else can reach it, and only its uploader can take it back.
    expect(await refused(api('layla').tasks.attachmentLink.mutate({ attachmentId: fileId }))).toBe('NOT_FOUND');
    expect(await refused(api('layla').tasks.addComment.mutate({ taskId: planId('sdd'), body: '', files: [fileId] }))).toBe('BAD_REQUEST');

    await api('yousef').tasks.addComment.mutate({ taskId: planId('sdd'), body: '', files: [fileId] });
    const activity = await api('omar').tasks.activity.query({ taskId: planId('sdd') });
    expect(activity.files.map((f) => f.id)).toContain(fileId);
    expect(activity.items.find((i) => i.kind === 'comment' && i.files.some((f) => f.id === fileId))).toMatchObject({ body: '' });
    expect(await refused(api('yousef').tasks.removeAttachment.mutate({ attachmentId: fileId }))).toBe('NOT_FOUND');

    const { url } = await api('hana').tasks.attachmentLink.mutate({ attachmentId: fileId });
    const res = await built.app.fetch(new Request(`http://localhost:8787${url}`));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('application/octet-stream');
    expect(res.headers.get('content-disposition')).toContain("filename*=UTF-8''interface-questions.pdf");
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(bytes);
    // A link altered to name someone else, or with its signature changed, opens nothing.
    for (const altered of [url.replace(/([?&])u=[^&]+/, `$1u=${DEMO.users.salma.id}`), url.replace(/([?&])s=[^&]+/, '$1s=AAAA')]) {
      expect(altered).not.toBe(url);
      expect((await built.app.fetch(new Request(`http://localhost:8787${altered}`))).status).toBe(403);
    }

    for (const who of ['salma', 'rami', 'other'] as const) {
      expect([who, await refused(api(who).tasks.attachmentLink.mutate({ attachmentId: fileId }))]).toEqual([who, 'NOT_FOUND']);
    }
  });

  it('the client, the vendor and another organisation cannot upload, and a file over the limit is refused', async () => {
    for (const who of ['salma', 'rami', 'other'] as const) expect([who, (await sendFile(who, planId('review'), bytes)).status]).toEqual([who, 403]);
    expect((await sendFile('yousef', planId('sdd'), new Uint8Array(MAX_ATTACHMENT_BYTES + 1))).status).toBe(413);
    expect((await sendFile('yousef', planId('sdd'), new Uint8Array(0))).status).toBe(400);
  });

  it('an unsent file can be taken back, and a file is sent only with a comment on its own task', async () => {
    const first = (await sendFile('yousef', planId('sdd'), bytes)).body.id!;
    expect(await refused(api('yousef').tasks.addComment.mutate({ taskId: planId('ux'), body: 'Wrong task', files: [first] }))).toBe('BAD_REQUEST');
    expect(await api('yousef').tasks.removeAttachment.mutate({ attachmentId: first })).toEqual({ ok: true });
    expect(await refused(api('yousef').tasks.removeAttachment.mutate({ attachmentId: first }))).toBe('NOT_FOUND');
  });
});
