/**
 * The retrospective as a record (docs/delivery-and-agile.md sections 10.3 and 20; decision E55): notes
 * carry no name for anyone but their author, who sees "Yours" on their own and alone changes or removes
 * them; a "What we will try" note becomes a task in Sprint 5 and a "What held us back" note a draft
 * lesson, each with one tap; the next retrospective opens with last time's tries. The sponsor, the
 * client's representatives and anyone outside the team read none of it, and no response names an
 * author.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { retroSentenceText } from '@almodeer/i18n';
import { CEREMONY_WORDS } from '../scripts/wadi-ghaim-ceremonies';
import { code, message } from './helpers';
import type { WadiGhaimIds } from '../scripts/wadi-ghaim';
import { playedWadiGhaim, type Played, type Who } from './wadi-ghaim-setup';

let t: Played;
const api = (who: Who) => t.api(who);
let wg: WadiGhaimIds;

beforeAll(async () => {
  // Wadi Ghaim played through the routes, with its ceremonies: the reviews and retrospectives of Sprints 1 to 3 and the stand-up of 9 March.
  t = await playedWadiGhaim({ ceremonies: true, seededStatus: true });
  wg = t.wg;
  t.day('2027-03-11');
}, 600_000);

afterAll(async () => {
  await t?.close();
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
    for (const heldOn of ['2027-02-28', '2027-03-10', '2027-03-12']) {
      await expect(api('yousef').retrospective.save.mutate({ ...P(), sprintId: page.sprint.id, heldOn, version: null })).rejects.toSatisfy((e) => message(e) === 'heldOnOutside');
    }
    const saved = await api('yousef').retrospective.save.mutate({ ...P(), sprintId: page.sprint.id, heldOn: '2027-03-11', version: null });
    retrospectiveId = saved.id;
    // Lina, a team member, adds notes and does not keep the record: refused as not allowed, never as changed elsewhere.
    await expect(api('lina').retrospective.save.mutate({ ...P(), sprintId: page.sprint.id, heldOn: '2027-03-11', version: saved.version })).rejects.toSatisfy(
      (e) => code(e) === 'FORBIDDEN' && message(e) === 'notAllowed',
    );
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
    const task = await api('yousef').retrospective.toTask.mutate({ ...P(), noteId: notes.tryNext!, sprintId: page.next!.id, ownerId: wg.people['Yousef Karim']! });
    expect((await t.owner.query('select name, sprint_id from plan_task where id = $1', [task.taskId])).rows[0]).toEqual({ name: 'Ask Wadi Ghaim for the branch hours in planning.', sprint_id: page.next!.id });
    const lesson = await api('yousef').retrospective.toLesson.mutate({ ...P(), noteId: notes.heldBack! });
    expect((await t.owner.query('select kind, state, title from register_entry where id = $1', [lesson.entryId])).rows[0]).toEqual({ kind: 'lesson', state: 'draft', title: 'The branch hours came late from Wadi Ghaim.' });
    const after = await api('lina').retrospective.get.query({ ...P(), number: 4 });
    expect(after.lists.try[0]!.became).toMatchObject({ kind: 'task', sprint: 5 });
    expect(after.lists.held_back[0]!.became).toMatchObject({ kind: 'lesson' });
  });

  it('offers each “What held us back” note not made into anything as a lesson on the close sheet, with no author (docs/knowledge-and-archive.md section 13.3)', async () => {
    // The note made a lesson above is no longer offered.
    expect((await api('yousef').sprints.closeSheet.query(P())).heldBack).toEqual([]);
    const second = (await api('lina').retrospective.addNote.mutate({ ...P(), retrospectiveId, list: 'held_back', text: 'The test devices arrived on the sprint’s last day.' })).id;
    const sheet = await api('yousef').sprints.closeSheet.query(P());
    expect(sheet.heldBack).toEqual([{ id: second, text: 'The test devices arrived on the sprint’s last day.' }]);
    for (const author of AUTHORS) expect(JSON.stringify(sheet.heldBack)).not.toContain(author);
    const lesson = await api('yousef').retrospective.toLesson.mutate({ ...P(), noteId: second });
    expect((await t.owner.query('select state, owner_person_id, named_person_ids, scope from register_entry where id = $1', [lesson.entryId])).rows[0]).toEqual({
      state: 'draft',
      owner_person_id: null,
      named_person_ids: [],
      scope: 'project',
    });
    expect((await api('yousef').sprints.closeSheet.query(P())).heldBack).toEqual([]);
  });

  it('is read by none of the sponsor, the client’s representatives and anyone outside the team', async () => {
    for (const who of ['omar', 'reem', 'salma'] as const) {
      await expect(api(who).retrospective.get.query({ ...P(), number: 4 })).rejects.toSatisfy((e) => code(e) === 'FORBIDDEN' || code(e) === 'NOT_FOUND');
      await expect(api(who).retrospective.addNote.mutate({ ...P(), retrospectiveId, list: 'helped', text: 'Mine' })).rejects.toThrow();
    }
  });

  it('keeps the author of a note from every reader of the database but the author', async () => {
    const c = await t.pools.app.connect();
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
