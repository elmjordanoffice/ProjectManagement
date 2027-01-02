/**
 * One search everywhere through the server's route (docs/knowledge-and-archive.md sections 1.2 item
 * 20, 11 and 17): the same words as every role, on the demo and Qamar lab results app as their fixtures
 * leave them, each result read under its own record's rules, labelled with its project, archived
 * projects after the active ones, the organisation's lessons and the Library, and never more than the
 * person may read.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { uuidv7 } from '@almodeer/domain';
import { TITLES } from '../../../packages/db/test/registers-fixture';
import { EVERYWHERE_LIMIT, type EverywhereHit } from '../src/routers/search';
import { askSetup, type AskSetup, type Who } from './ask-setup';

let s: AskSetup;

beforeAll(async () => {
  s = await askSetup();
}, 300_000);

afterAll(async () => s?.close());

const find = async (who: Who, query: string) => (await s.api(who).search.everywhere.query({ query })).hits as EverywhereHit[];
const projectsOf = (hits: EverywhereHit[]) => new Set(hits.map((h) => h.project?.name ?? 'Library'));
const words = (h: EverywhereHit) => JSON.stringify(h.hit);

describe('search across all my projects', () => {
  it('gives Layla her project’s records, the organisation’s lessons, the Library and nothing of a project she is not on', async () => {
    const hits = await find('layla', 'hosting');
    expect(projectsOf(hits)).toEqual(new Set(['Qamar patient portal', 'Qamar lab results app', 'Library']));
    expect(hits.some((h) => h.hit.kind === 'library' && h.hit.title === 'Getting a hosting environment approved at Qamar Health Cluster')).toBe(true);
    const qlr = hits.filter((h) => h.project?.name === 'Qamar lab results app');
    // Of Qamar lab results app she finds the organisation's copy of its shared lessons, and nothing else.
    expect(qlr.map((h) => h.hit.kind)).toEqual(qlr.map(() => 'orgLesson'));
    expect(qlr.map((h) => ('title' in h.hit ? h.hit.title : ''))).toContain('Hosting approval took seven weeks, not ten working days.');
    expect(hits.some((h) => h.hit.kind === 'risk' || (h.hit.kind === 'entry' && h.hit.title === TITLES.hosting))).toBe(true);
  });

  it('finds a term by either of its names and gives both, so the reader’s language chooses which is shown', async () => {
    const term = (hits: EverywhereHit[]) => hits.flatMap((h) => (h.hit.kind === 'library' && h.hit.libraryKind === 'term' ? [[h.hit.title, h.hit.fields]] : []));
    const goLive = ['Go-live', { english: 'Go-live', arabic: 'التشغيل' }];
    expect(term(await find('layla', 'التشغيل'))).toEqual([goLive]);
    expect(term(await find('layla', 'Go-live'))).toContainEqual(goLive);
    // Only a term has names of its own.
    expect((await find('layla', 'hosting')).flatMap((h) => (h.hit.kind === 'library' && h.hit.libraryKind !== 'term' ? [h.hit.fields] : [])).every((f) => f === null)).toBe(true);
  });

  it('gives Yousef what he reads on each project, the organisation’s copy of lessons he does not read there, and nothing of the risk he does not read', async () => {
    const hits = await find('yousef', 'hosting');
    expect(hits.some((h) => h.project?.name === 'Qamar lab results app')).toBe(true);
    expect(hits.some((h) => h.hit.kind === 'orgLesson' && h.hit.title.startsWith('Hosting approval took seven weeks'))).toBe(true);
    const scope = await find('yousef', 'scope disputes');
    expect(scope.some((h) => words(h).includes(TITLES.annexA))).toBe(false);
    expect((await find('layla', 'scope disputes')).some((h) => words(h).includes(TITLES.annexA))).toBe(true);
  });

  it('gives the organisation’s leaders without a role names, titles and the organisation’s knowledge only', async () => {
    for (const who of ['faris', 'maha', 'noura'] as const) {
      const hits = [...(await find(who, 'hosting')), ...(await find(who, 'Qamar')), ...(await find(who, 'agreement'))];
      expect(hits.length).toBeGreaterThan(0);
      for (const h of hits) expect([who, ['project', 'title', 'orgLesson', 'library'].includes(h.hit.kind)]).toEqual([who, true]);
    }
  });

  it('gives a member with no role the organisation’s knowledge only, and a guest their own projects only', async () => {
    for (const h of await find('lina', 'hosting')) expect(['orgLesson', 'library'].includes(h.hit.kind)).toBe(true);
    for (const who of ['salma', 'rami'] as const) {
      const hits = [...(await find(who, 'hosting')), ...(await find(who, 'acceptance'))];
      for (const h of hits) expect([who, h.project !== null && !['orgLesson', 'library', 'project', 'title'].includes(h.hit.kind)]).toEqual([who, true]);
    }
    expect((await find('rami', 'acceptance')).every((h) => h.project?.id === DEMO.project)).toBe(true);
  });

  it('finds the files in Qamar lab results app’s archive: the user guide by a word inside it, the certificate by its description, for those who read them', async () => {
    const guide = (await find('yousef', 'released')).filter((h) => h.project?.id === s.qlr.project && words(h).includes('User guide'));
    expect(guide.length).toBeGreaterThan(0);
    expect(guide.map((h) => h.project?.archived)).toEqual(guide.map(() => false));
    expect(guide.map(words).join(' ')).toContain('Results are released after the doctor reviews them.');
    const certificate = (h: EverywhereHit) => h.hit.kind === 'archiveFile' && h.project?.id === s.qlr.project && h.hit.title === 'Acceptance certificate';
    for (const who of ['hana', 'omar', 'salma'] as const) {
      const hits = await find(who, 'signed acceptance certificate');
      expect([who, hits.filter(certificate).map((h) => h.hit)]).toEqual([
        who,
        [expect.objectContaining({ fileKind: 'approval', lifecycle: 'signed', snippet: expect.stringContaining('signed acceptance certificate') })],
      ]);
    }
    // Yousef reads the files shared with the team, and the certificate is not; the leaders without a role find its title only.
    expect((await find('yousef', 'signed acceptance certificate')).some(certificate)).toBe(false);
    for (const who of ['faris', 'noura'] as const) {
      const hits = await find(who, 'acceptance certificate');
      expect([who, hits.some(certificate), hits.some((h) => h.hit.kind === 'title' && h.hit.title === 'Acceptance certificate')]).toEqual([who, false, true]);
    }
  });

  it('shows a document sent and a register entry in their own sentences, never the keys, hashes and dates they are kept with', async () => {
    const machine = /[a-z]_[a-z]|[{}]|\d{4}-\d{2}-\d{2}|[0-9a-f]{16}/;
    const shown = new Set<string>();
    for (const [who, typed] of [['hana', 'agreement signed'], ['hana', 'acceptance'], ['hana', 'arabic'], ['salma', 'agreement signed'], ['omar', 'acceptance'], ['layla', 'hosting']] as const) {
      for (const h of await find(who, typed)) {
        if (h.hit.kind !== 'document' && h.hit.kind !== 'entry') continue;
        shown.add(h.hit.kind);
        expect([who, h.hit.title, h.hit.snippet, machine.test(h.hit.snippet)]).toEqual([who, h.hit.title, h.hit.snippet, false]);
      }
    }
    expect([...shown].sort()).toEqual(['document', 'entry']);
    const [payment] = (await find('hana', 'agreement signed')).filter((h) => h.hit.kind === 'document');
    expect(payment!.hit).toMatchObject({ snippet: 'The agreement was signed.' });
  });

  it('says the project of the record an address names to whoever may read it, and to nobody else that there is one', async () => {
    const at = async (who: Who, id: string) => (await s.api(who).projects.whereIs.query({ id })).projectId;
    const [certificate] = (await find('hana', 'signed acceptance certificate')).filter((h) => h.hit.kind === 'archiveFile' && h.hit.title === 'Acceptance certificate');
    expect(certificate!.project!.id).toBe(s.qlr.project);
    for (const who of ['hana', 'omar', 'salma'] as const) expect([who, await at(who, certificate!.hit.id)]).toEqual([who, s.qlr.project]);
    // Yousef is on that project and may not read the certificate; Layla isn't on it.
    for (const who of ['yousef', 'layla'] as const) expect([who, await at(who, certificate!.hit.id)]).toEqual([who, null]);

    const [risk] = (await find('layla', 'scope disputes')).filter((h) => h.project?.id === DEMO.project && words(h).includes(TITLES.annexA));
    expect([await at('layla', risk!.hit.id), await at('yousef', risk!.hit.id), await at('rami', risk!.hit.id)]).toEqual([DEMO.project, null, null]);

    const message = uuidv7();
    await s.api('layla').conversation.announce.mutate({ projectId: DEMO.project, id: message, words: 'The design review has moved to Sunday.' });
    expect([await at('layla', message), await at('yousef', message), await at('salma', message), await at('rami', message)]).toEqual([DEMO.project, DEMO.project, null, null]);

    const { tasks } = await s.api('layla').plan.get.query({ projectId: DEMO.project });
    expect([await at('layla', tasks[0]!.id), await at('salma', tasks[0]!.id)]).toEqual([DEMO.project, null]);
    expect(await at('layla', uuidv7())).toBeNull();
  });

  it('says it of a document that was sent to somebody, who reads it and not the table it is in', async () => {
    const at = async (who: Who, id: string) => (await s.api(who).projects.whereIs.query({ id })).projectId;
    const { reports } = await s.api('salma').reports.list.query({ projectId: s.qlr.project, view: 'sent' });
    expect(reports.length).toBeGreaterThan(0);
    for (const { id } of reports) expect([await at('hana', id), await at('salma', id), await at('rami', id)]).toEqual([s.qlr.project, s.qlr.project, null]);
  });

  describe('once Hana archives Qamar lab results app', () => {
    beforeAll(async () => {
      await s.api('hana').archive.archive.mutate({ projectId: s.qlr.project, note: 'Closed; CR-2’s signed copy is on its way.' });
    });

    it('marks an archived project’s results and puts them after the active ones, at most 50 in all', async () => {
      const hits = await find('hana', 'hosting');
      const archived = hits.map((h) => h.project?.archived ?? false);
      expect(archived).toContain(true);
      expect(archived.indexOf(true)).toBeGreaterThan(archived.lastIndexOf(false));
      for (const h of hits) if (h.project?.id === s.qlr.project && h.hit.kind !== 'orgLesson') expect(h.project.archived).toBe(true);
      expect((await find('hana', 'the')).length).toBeLessThanOrEqual(EVERYWHERE_LIMIT);
    });

    it('gives Yousef the user guide under Qamar lab results app, marked Archived, by "released" (gate item 9)', async () => {
      const guide = (await find('yousef', 'released')).filter((h) => h.project?.id === s.qlr.project && words(h).includes('User guide'));
      expect(guide.length).toBeGreaterThan(0);
      expect(guide.map((h) => h.project?.archived)).toEqual(guide.map(() => true));
      // Salma's access ended at archiving: she finds nothing of it.
      expect((await find('salma', 'signed acceptance certificate')).some((h) => h.project?.id === s.qlr.project)).toBe(false);
    });
  });
});
