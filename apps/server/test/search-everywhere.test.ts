/**
 * One search everywhere through the server's route (docs/knowledge-and-archive.md sections 1.2 item
 * 20, 11 and 17): the same words as every role, on the demo and Qamar lab results app as their fixtures
 * leave them, each result read under its own record's rules, labelled with its project, archived
 * projects after the active ones, the organisation's lessons and the Library, and never more than the
 * person may read.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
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

  it('marks an archived project’s results and puts them after the active ones, at most 50 in all', async () => {
    await s.owner.query('update project set archived_at = now() where id = $1', [s.qlr.project]);
    try {
      const hits = await find('hana', 'hosting');
      const archived = hits.map((h) => h.project?.archived ?? false);
      expect(archived).toContain(true);
      expect(archived.indexOf(true)).toBeGreaterThan(archived.lastIndexOf(false));
      for (const h of hits) if (h.project?.id === s.qlr.project && h.hit.kind !== 'orgLesson') expect(h.project.archived).toBe(true);
      expect((await find('hana', 'the')).length).toBeLessThanOrEqual(EVERYWHERE_LIMIT);
    } finally {
      await s.owner.query('update project set archived_at = null where id = $1', [s.qlr.project]);
    }
  });
});
