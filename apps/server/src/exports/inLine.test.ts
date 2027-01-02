import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { Busy } from '../line';
import { HEAVY_MB } from '../memory';
import { madeInLine } from './inLine';
import { PAPER_MB } from './render';

/** As many as are made at once, and as many of one person's. */
const ROOM = Math.floor(HEAVY_MB / PAPER_MB);
const settled = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('files made when somebody asks for them', () => {
  const made: string[] = [];
  const ends: (() => void)[] = [];
  const app = new Hono();
  app.use('/api/*', madeInLine);
  app.onError((error, c) => c.json({ error: error instanceof Busy ? 'busy' : 'internal' }, error instanceof Busy ? 503 : 500));
  app.get('*', async (c) => {
    made.push(`${c.req.path}?${c.req.query('u') ?? ''}`);
    await new Promise<void>((resolve) => ends.push(resolve));
    return c.text('made');
  });

  it('are made a few at once by the memory there is, and whoever asks for many keeps nobody else waiting for all of them', async () => {
    const many = Array.from({ length: ROOM + 30 }, () => app.request('/api/projects/1/plan/export?u=layla'));
    await settled();
    expect(made.length).toBeLessThanOrEqual(Math.max(1, Math.floor(ROOM / 2)));
    const others = ['/api/projects/1/reports/2/export?u=hana', '/api/p/first/file', '/api/r/second/file', '/api/p/third/items/4', '/api/closure/5/file?u=omar'].map((path) => app.request(path));
    for (let turn = 0; turn < others.length + 1; turn++) {
      await settled();
      ends.splice(0).forEach((end) => end());
    }
    expect((await Promise.all(others)).map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
    // Whoever asked for more than a person may have waiting was told so, and is given the rest in turns.
    for (let left = ROOM + 30; left > 0; left--) {
      await settled();
      ends.splice(0).forEach((end) => end());
    }
    const answers = (await Promise.all(many)).map((r) => r.status);
    expect(new Set(answers)).toEqual(new Set([200, ...(answers.includes(503) ? [503] : [])]));
    expect(answers.filter((s) => s === 200).length).toBeGreaterThanOrEqual(30);
  }, 30_000);

  it('are not made for somebody who has gone away meanwhile', async () => {
    made.length = 0;
    const away = new AbortController();
    const path = '/api/projects/1/plan/export?u=layla';
    const first = Array.from({ length: ROOM }, () => app.request(path));
    await settled();
    const begun = made.length;
    const gone = app.request(path, { signal: away.signal });
    await settled();
    away.abort();
    for (let turn = 0; turn < ROOM + 2; turn++) {
      await settled();
      ends.splice(0).forEach((end) => end());
    }
    await Promise.all([...first, gone]);
    expect(begun).toBeGreaterThan(0);
    expect(made).toHaveLength(ROOM);
  }, 30_000);

  it('hold up nothing that is not made', async () => {
    made.length = 0;
    const busy = Array.from({ length: ROOM * 2 }, () => app.request('/api/projects/1/plan/export?u=layla'));
    await settled();
    for (const path of ['/api/tasks/1/attachments/2?u=layla', '/api/archive/exports/3?u=layla', '/api/live']) {
      const before = made.length;
      const answer = app.request(path);
      await settled();
      expect(made.length, path).toBe(before + 1);
      ends.pop()!();
      expect((await answer).status).toBe(200);
    }
    for (let turn = 0; turn < ROOM * 2 + 1; turn++) {
      await settled();
      ends.splice(0).forEach((end) => end());
    }
    await Promise.all(busy);
  }, 30_000);
});
