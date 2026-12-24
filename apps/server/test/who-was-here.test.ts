/**
 * What somebody wrote stays, under their name, once they are removed (migration 0186, docs/delivery-and-agile.md section 4.7), on every
 * kind of page that reads the name with the row: the Library, a saved report, a cost, an import, an acceptance. Nobody they couldn't
 * be read by before reads the name now, and they are offered nowhere as somebody to choose. Who reads whose name is held person by
 * person in packages/db/test/past-member.test.ts; this holds the pages to it.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { planId } from '../../../packages/db/seed/plan';
import { ORG_HEADER } from '../src/app';
import { baseEnv, code, signIn } from './helpers';
import { P, startLiving, stopLiving, type Living, type Who } from './living-setup';

const here = path.dirname(fileURLToPath(import.meta.url));
const FINANCE = new Uint8Array(readFileSync(path.join(here, '../../e2e/fixtures/finance-costs.xlsx')));
const REPORT = { measures: ['tasks'], dimensions: [], filters: [], period: { kind: 'relative', which: 'this', unit: 'year' }, sort: null } as const;
let l: Living;

/** Hana imports finance's file into the budget, as the page does. */
async function importCosts() {
  const form = new FormData();
  form.append('file', new Blob([FINANCE]), 'finance-costs.xlsx');
  const res = await l.built.app.fetch(
    new Request(`http://localhost:8787/api/projects/${P}/budget/import`, {
      method: 'POST',
      body: form,
      headers: { cookie: await signIn(l.built.app, DEMO.users.hana.email), [ORG_HEADER]: DEMO.org, origin: baseEnv.APP_ORIGIN },
    }),
  );
  const read = (await res.json()) as { file: { key: string; sha256: string; name: string }; mapping: Record<string, number> };
  const input = { projectId: P, file: read.file, mapping: read.mapping } as Parameters<ReturnType<Living['api']>['budget']['importPreview']['query']>[0];
  await l.api('hana').budget.importApply.mutate({ ...input, choices: { '1': 'leave' } });
  return input;
}

const remove = (who: Who) => l.api('maha').organisation.removeMember.mutate({ userId: DEMO.users[who].id });

/** Every list somebody is chosen from by the role they hold, by name, as those who choose are offered it. */
async function offered() {
  const names = (rows: readonly { name: string }[]) => rows.map((r) => r.name);
  return {
    keepers: names(await l.api('faris').knowledge.keepers.query()),
    projectManagers: names((await l.api('faris').newProject.setup.query()).members),
    members: names((await l.api('faris').organisation.members.query()).members),
    mentioned: names((await l.api('layla').conversation.mentionable.query({ projectId: P, channelId: null })).people),
    sponsors: names(await l.api('layla').decisions.sponsors.query({ projectId: P })),
  };
}

let imported: Awaited<ReturnType<typeof importCosts>>;
let before: Awaited<ReturnType<typeof offered>>;
beforeAll(async () => {
  l = await startLiving();
  // What Hana writes, one of each kind whose list reads her name with the row.
  await l.api('hana').knowledge.save.mutate({
    id: null,
    version: null,
    item: { kind: 'term', title: 'Handover', body: 'The day the client takes the app over.', fields: { english: 'Handover', arabic: 'التسليم' }, tags: [], reviewOn: null, links: [] },
  });
  await l.api('hana').knowledge.save.mutate({
    id: null,
    version: null,
    item: { kind: 'guide', title: 'Booking the training room', body: 'Write to the client’s office a month before.', fields: {}, tags: [], reviewOn: null, links: [] },
  });
  await l.api('hana').customReports.save.mutate({ projectId: P, name: 'This year’s tasks', request: null, query: { ...REPORT, measures: ['tasks'], dimensions: [], filters: [] }, actionId: null });
  imported = await importCosts();
  // And what the client's representative answers.
  await l.api('layla').acceptance.deliver.mutate({ taskId: planId('m2'), deliveredOn: '2027-03-09', reviewRuleId: null, payFactId: null });
  const sent = (await l.api('layla').acceptance.forTask.query({ taskId: planId('m2') })).delivery!;
  await l.api('layla').acceptance.share.mutate({ id: sent.id, version: sent.version });
  const waiting = (await l.api('salma').acceptance.waiting.query({ projectId: P })).find((w) => w.id === sent.id)!;
  await l.api('salma').acceptance.answer.mutate({ id: waiting.id, version: waiting.version, projectId: P, accept: true, note: null });
  before = await offered();
  await remove('hana');
  await remove('omar');
  await remove('salma');
}, 180_000);
afterAll(async () => {
  await stopLiving(l);
});

describe('what somebody wrote, once they are removed', () => {
  it('is in the Library, kept by them, for every member', async () => {
    for (const who of ['faris', 'noura', 'layla'] as const) {
      const item = (await l.api(who).knowledge.library.query()).items.find((i) => i.title === 'Handover');
      expect([who, item?.keeper.name]).toEqual([who, 'Hana Aziz']);
    }
  });

  it('is among the saved reports, and opens', async () => {
    const saved = (await l.api('yousef').customReports.saved.query({ projectId: P })).reports.find((r) => r.name === 'This year’s tasks');
    expect(saved?.owner).toBe('Hana Aziz');
    expect((await l.api('yousef').customReports.open.query({ projectId: P, id: saved!.id })).report.name).toBe('This year’s tasks');
  });

  it('is in the budget: the costs they typed, and their import, which the same file is still told of', async () => {
    const page = await l.api('layla').budget.page.query({ projectId: P });
    const typed = page.costs.filter((c) => c.source === 'typed');
    expect(typed.length).toBeGreaterThan(0);
    expect(new Set(typed.map((c) => c.typedBy))).toEqual(new Set(['Hana Aziz']));
    expect(page.imports.map((i) => [i.fileName, i.importedBy])).toEqual([['finance-costs.xlsx', 'Hana Aziz']]);
    expect((await l.api('layla').budget.importPreview.query(imported)).alreadyImported).toMatchObject({ by: 'Hana Aziz' });
  });

  it('is under the client’s representative’s name where the team reads their answer', async () => {
    const { delivery } = await l.api('layla').acceptance.forTask.query({ taskId: planId('m2') });
    expect(delivery).toMatchObject({ status: 'accepted', answeredBy: 'Salma Rahman' });
  });
});

describe('an item of the Library whose keeper was removed', () => {
  const find = async (who: Who, title: string) => (await l.api(who).knowledge.library.query()).items.find((i) => i.title === title)!;

  it('says so, and nobody can be asked about it', async () => {
    const item = await find('yousef', 'Handover');
    expect([item.keeperLeft, item.canEdit]).toEqual([true, false]);
    await expect(l.api('yousef').knowledge.askKeeper.mutate({ id: item.id, on: true })).rejects.toMatchObject({ message: 'keeperLeft' });
  });

  it('is said to be right, changed and handed on by an owner or admin, and then kept as any other', async () => {
    const guide = await find('faris', 'Booking the training room');
    expect([guide.keeperLeft, guide.canEdit]).toEqual([true, true]);
    await l.api('faris').knowledge.stillRight.mutate({ id: guide.id, version: guide.version });
    expect((await find('faris', guide.title)).lastCheckedOn).toBe('2027-03-10');

    const term = await find('maha', 'Handover');
    const { version } = await l.api('maha').knowledge.save.mutate({
      id: term.id,
      version: term.version,
      item: { kind: 'term', title: 'Handover', body: 'The day the client takes the app over, with its files.', fields: { english: 'Handover', arabic: 'التسليم' }, tags: [], reviewOn: null, links: [] },
    });
    await expect(l.api('maha').knowledge.handOn.mutate({ id: term.id, version, keeperId: DEMO.users.omar.id })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    await l.api('maha').knowledge.handOn.mutate({ id: term.id, version, keeperId: DEMO.users.noura.id });
    expect(await find('noura', 'Handover')).toMatchObject({ keeper: { name: DEMO.users.noura.name }, keeperLeft: false, canEdit: true });
    expect((await l.api('yousef').knowledge.askKeeper.mutate({ id: term.id, on: true })).asked).toMatchObject({ byMe: true });
  });
});

describe('who is offered to choose from', () => {
  it('holds nobody who was removed: a keeper, a project manager, a member, somebody to mention, a sponsor to ask', async () => {
    expect(before.keepers).toEqual(expect.arrayContaining(['Hana Aziz', 'Omar Saleh']));
    expect(before.projectManagers).toEqual(expect.arrayContaining(['Hana Aziz', 'Omar Saleh']));
    expect(before.members).toEqual(expect.arrayContaining(['Hana Aziz', 'Omar Saleh']));
    expect([before.mentioned.includes('Hana Aziz'), before.sponsors]).toEqual([true, ['Omar Saleh']]);
    const gone = new Set(['Hana Aziz', 'Omar Saleh']);
    const rest = Object.fromEntries(Object.entries(before).map(([list, names]) => [list, names.filter((n) => !gone.has(n))]));
    expect(await offered()).toEqual(rest);
  });

  it('has them to invite again, to the organisation and to the project, as anybody who isn’t there', async () => {
    await expect(l.api('maha').organisation.invite.mutate({ email: DEMO.users.hana.email, role: 'member' })).resolves.toMatchObject({ link: expect.stringContaining('/invite/') as string });
    await expect(
      l.api('layla').invitations.create.mutate({ projectId: P, email: DEMO.users.salma.email, orgRole: 'guest', projectRole: 'client_rep', partyId: DEMO.partyClient }),
    ).resolves.toMatchObject({ link: expect.stringContaining('/invite/') as string });
  });
});

describe('whoever was removed', () => {
  it('reads nothing of the organisation or its project', async () => {
    for (const who of ['hana', 'omar', 'salma'] as const) {
      for (const read of [
        () => l.api(who).knowledge.library.query(),
        () => l.api(who).budget.page.query({ projectId: P }),
        () => l.api(who).customReports.saved.query({ projectId: P }),
        () => l.api(who).acceptance.forTask.query({ taskId: planId('m2') }),
        () => l.api(who).projects.list.query(),
      ]) {
        await expect(read()).rejects.toSatisfy((e) => ['FORBIDDEN', 'NOT_FOUND'].includes(code(e) ?? ''));
      }
    }
  });
});

describe('an archived project', () => {
  it('keeps its history and its files under the names of those who are removed after it, and offers none of them to manage it', async () => {
    await l.owner.query("update project set phase = 'closing' where id = $1", [P]);
    await l.api('layla').archive.archive.mutate({ projectId: P, note: 'Closed early for the test.' });
    const reads = async () => ({
      history: await l.api('faris').archive.history.query({ projectId: P }),
      items: await l.api('yousef').archive.items.query({ projectId: P }),
    });
    const [read, sheet] = [await reads(), await l.api('faris').archive.restoreSheet.query({ projectId: P })];
    expect(read.history.map((h) => [h.event, h.by])).toEqual([['archived', 'Layla Haddad']]);
    expect(sheet.managers.map((m) => m.name)).toEqual(['Layla Haddad', 'Yousef Karim']);

    await remove('layla');
    expect(await reads()).toEqual(read);
    expect((await l.api('faris').archive.restoreSheet.query({ projectId: P })).managers.map((m) => m.name)).toEqual(['Yousef Karim']);
    await expect(l.api('layla').archive.items.query({ projectId: P })).rejects.toSatisfy((e) => ['FORBIDDEN', 'NOT_FOUND'].includes(code(e) ?? ''));
  });

  it('is restored once nobody of our side is left on it, and whoever is named joins it as its manager', async () => {
    const sheet = (who: Who) => l.api(who).archive.restoreSheet.query({ projectId: P });
    expect((await sheet('faris')).managerJoins).toBe(false);
    await remove('yousef');
    const members = (await l.api('faris').organisation.members.query()).members.filter((m) => m.role !== 'guest').map((m) => m.name);
    expect((await sheet('faris')).managers.map((m) => m.name).sort()).toEqual([...members].sort());
    expect(await sheet('faris')).toMatchObject({ namesManager: true, managerJoins: true });

    const restore = (managerId: string | null) => l.api('faris').archive.restore.mutate({ projectId: P, note: 'Warranty fix for the results screen.', guests: [], managerId });
    await expect(restore(DEMO.users.yousef.id)).rejects.toMatchObject({ message: 'managerNotOnProject' });
    await restore(DEMO.users.faris.id);
    expect((await l.api('faris').projects.get.query({ projectId: P })).myRole).toBe('manager');

    // He manages it now, so he names nobody when he restores it once more, though he is an owner.
    await l.api('faris').archive.archive.mutate({ projectId: P, note: 'Closed again for the test.' });
    expect(await sheet('faris')).toMatchObject({ namesManager: false, managerJoins: false, managers: [] });
    expect((await sheet('maha')).managers.map((m) => m.name)).toEqual([DEMO.users.faris.name]);
    await restore(null);
    expect((await l.api('faris').projects.get.query({ projectId: P })).archived).toBeNull();
  });
});
