/**
 * The retrospective as a record (docs/delivery-and-agile.md sections 10.3 and 20; decision E55): notes
 * carry no name for anyone but their author, who sees "Yours" on their own and alone changes or removes
 * them; a "What we will try" note becomes a task in Sprint 5 and a "What held us back" note a draft
 * lesson, each with one tap; the next retrospective opens with last time's tries. The sponsor, the
 * client's representatives and anyone outside the team read none of it, and no response names an
 * author.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, createPool, DEMO } from '@almodeer/db';
import { retroSentenceText } from '@almodeer/i18n';
import { prepareTestDatabase, TEST_DB } from '../../../packages/db/test/harness';
import { roleUrl } from '../../../packages/db/scripts/env';
import { CEREMONY_WORDS, playCeremonies, type Call } from '../../e2e/fixtures/wadi-ghaim-ceremonies';
import { createApp } from '../src/app';
import { loadEnv } from '../src/env';
import { recordSeededStatus } from '../src/status/seed';
import { playWadiGhaim, type WadiGhaimIds } from './fixtures/wadi-ghaim';
import { baseEnv, client as clientFor, code, signIn } from './helpers';

const env = loadEnv({ ...baseEnv, ALMODEER_TODAY: '2027-03-10' });
let pools: { app: pg.Pool; auth: pg.Pool };
let built: ReturnType<typeof createApp>;
let owner: pg.Client;
type Who = 'layla' | 'yousef' | 'omar' | 'lina' | 'reem' | 'salma';
const cookies = {} as Record<Who, string>;
const api = (who: Who) => clientFor(built.app, cookies[who]);
let wg: WadiGhaimIds;

function caller(who: Who): Call {
  return async <T>(procedure: string, input: unknown, kind: 'query' | 'mutation') => {
    const [space, name] = procedure.split('.') as [string, string];
    const node = (api(who) as unknown as Record<string, Record<string, { query: (i: unknown) => Promise<T>; mutate: (i: unknown) => Promise<T> }>>)[space]![name]!;
    return kind === 'query' ? node.query(input) : node.mutate(input);
  };
}

beforeAll(async () => {
  await prepareTestDatabase();
  owner = new pg.Client({ connectionString: roleUrl('owner', TEST_DB) });
  await owner.connect();
  await recordSeededStatus(roleUrl('owner', TEST_DB));
  pools = { app: createPool(baseEnv.DATABASE_URL), auth: createPool(baseEnv.AUTH_DATABASE_URL) };
  wg = await playWadiGhaim({ db: createDb(pools.app), owner: (text, params) => owner.query(text, params) }, 'demo');
  built = createApp(env, pools, { ai: () => ({ available: false, reason: 'off', effort: 'high' }) });
  for (const who of ['layla', 'yousef', 'omar', 'lina', 'reem', 'salma'] as const) cookies[who] = await signIn(built.app, DEMO.users[who].email);
  await playCeremonies({ projectId: wg.project, as: (who) => caller(who), day: (on) => (env.ALMODEER_TODAY = on) });
  env.ALMODEER_TODAY = '2027-03-11';
}, 300_000);

afterAll(async () => {
  await built?.pdf.stop();
  await owner?.end();
  await pools?.app.end();
  await pools?.auth.end();
});

const P = () => ({ projectId: wg.project });
const AUTHORS = [DEMO.users.yousef.id, DEMO.users.lina.id, 'Yousef Karim', 'Lina Farouk', 'author'];

describe('Sprint 4’s retrospective, on 11 March 2027', () => {
  let retrospectiveId = '';
  const notes: Record<string, string> = {};

  it('is recorded by Yousef, and opens with last time’s tries', async () => {
    const page = await api('yousef').retrospective.get.query({ ...P(), number: 4 });
    expect(page.retrospective).toBeNull();
    expect(page.lastTries).toEqual([{ noteId: expect.any(String), text: CEREMONY_WORDS.notes[3][2].text, state: 'not_made' }]);
    retrospectiveId = (await api('yousef').retrospective.save.mutate({ ...P(), sprintId: page.sprint.id, heldOn: '2027-03-11', version: null })).id;
    await expect(api('lina').retrospective.save.mutate({ ...P(), sprintId: page.sprint.id, heldOn: '2027-03-11', version: 1 })).rejects.toThrow();
  });

  it('holds three notes, Lina seeing “Yours” on Lina’s own and no name on any', async () => {
    notes.helped = (await api('lina').retrospective.addNote.mutate({ ...P(), retrospectiveId, list: 'helped', text: 'The stand-up showed the stuck item a day early.' })).id;
    notes.heldBack = (await api('yousef').retrospective.addNote.mutate({ ...P(), retrospectiveId, list: 'held_back', text: 'The branch hours came late from Wadi Ghaim.' })).id;
    notes.tryNext = (await api('yousef').retrospective.addNote.mutate({ ...P(), retrospectiveId, list: 'try', text: 'Ask Wadi Ghaim for the branch hours in planning.' })).id;
    const lina = await api('lina').retrospective.get.query({ ...P(), number: 4 });
    expect(retroSentenceText('en', lina.counts)).toBe('1 helped, 1 held us back, 1 to try.');
    expect(lina.lists.helped.map((n) => [n.text, n.yours])).toEqual([['The stand-up showed the stuck item a day early.', true]]);
    expect(lina.lists.held_back.map((n) => n.yours)).toEqual([false]);
    expect(lina.lists.try.map((n) => n.yours)).toEqual([false]);
    for (const who of ['lina', 'yousef', 'layla'] as const) {
      const page = await api(who).retrospective.get.query({ ...P(), number: 4 });
      const said = JSON.stringify({ lists: page.lists, lastTries: page.lastTries });
      for (const author of AUTHORS) expect(said, who).not.toContain(author);
    }
  });

  it('lets only the author change or remove a note', async () => {
    const page = await api('yousef').retrospective.get.query({ ...P(), number: 4 });
    const linas = page.lists.helped[0]!;
    await expect(api('yousef').retrospective.editNote.mutate({ ...P(), noteId: linas.id, text: 'Changed', version: linas.version })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    await expect(api('yousef').retrospective.removeNote.mutate({ ...P(), noteId: linas.id })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    await api('lina').retrospective.editNote.mutate({ ...P(), noteId: linas.id, text: 'The stand-up showed the stuck item early.', version: linas.version });
  });

  it('makes a “What we will try” note a task in Sprint 5, and a “What held us back” note a draft lesson', async () => {
    const page = await api('yousef').retrospective.get.query({ ...P(), number: 4 });
    expect(page.next).toMatchObject({ number: 5 });
    await expect(api('lina').retrospective.toTask.mutate({ ...P(), noteId: notes.tryNext!, sprintId: page.next!.id, ownerId: null })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN');
    const task = await api('yousef').retrospective.toTask.mutate({ ...P(), noteId: notes.tryNext!, sprintId: page.next!.id, ownerId: wg.people.yousef });
    expect((await owner.query('select name, sprint_id from plan_task where id = $1', [task.taskId])).rows[0]).toEqual({ name: 'Ask Wadi Ghaim for the branch hours in planning.', sprint_id: page.next!.id });
    const lesson = await api('yousef').retrospective.toLesson.mutate({ ...P(), noteId: notes.heldBack! });
    expect((await owner.query('select kind, state, title from register_entry where id = $1', [lesson.entryId])).rows[0]).toEqual({ kind: 'lesson', state: 'draft', title: 'The branch hours came late from Wadi Ghaim.' });
    const after = await api('lina').retrospective.get.query({ ...P(), number: 4 });
    expect(after.lists.try[0]!.became).toMatchObject({ kind: 'task', sprint: 5 });
    expect(after.lists.held_back[0]!.became).toMatchObject({ kind: 'lesson' });
  });

  it('is read by none of the sponsor, the client’s representatives and anyone outside the team', async () => {
    for (const who of ['omar', 'reem', 'salma'] as const) {
      await expect(api(who).retrospective.get.query({ ...P(), number: 4 })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN' || code(e) === 'NOT_FOUND');
      await expect(api(who).retrospective.addNote.mutate({ ...P(), retrospectiveId, list: 'helped', text: 'Mine' })).rejects.toThrow();
    }
  });

  it('keeps the author of a note from every reader of the database but the author', async () => {
    const c = await pools.app.connect();
    try {
      await c.query('begin');
      await c.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users.yousef.id, DEMO.org]);
      await expect(c.query('select author_id from retro_note limit 1')).rejects.toThrow(/permission denied/);
    } finally {
      await c.query('rollback');
      c.release();
    }
  });
});
