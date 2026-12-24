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
    // Removed, it comes back with Undo as it was: Lina's own, with no name on it for the others.
    const before = await api('lina').retrospective.get.query({ ...P(), number: 4 });
    await api('lina').retrospective.removeNote.mutate({ ...P(), noteId: linas.id });
    expect((await api('lina').retrospective.get.query({ ...P(), number: 4 })).lists.helped).toEqual([]);
    await expect(api('yousef').retrospective.putBackNote.mutate({ ...P(), noteId: linas.id })).rejects.toSatisfy((e) => code(e) === 'NOT_FOUND');
    await api('lina').retrospective.putBackNote.mutate({ ...P(), noteId: linas.id });
    expect((await api('lina').retrospective.get.query({ ...P(), number: 4 })).lists).toEqual(before.lists);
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

/**
 * Who reads what of the review and the retrospective, role by role: the page in the app may change, and this may not.
 * What a person wrote in the retrospective reaches the managers and the team of our side alone, whole and without a name.
 */
describe('who reads the review and the retrospective of Sprint 3', () => {
  const OURS = ['layla', 'hana', 'yousef', 'lina'] as const;
  const OTHERS = ['omar', 'reem', 'salma', 'rami', 'maha', 'observer'] as const;
  const refused = (e: unknown) => ['FORBIDDEN', 'NOT_FOUND'].includes(code(e) ?? '');

  it('gives the managers, the team lead and the team every note, and tells nobody whose it is but the one who wrote it', async () => {
    const pages = await Promise.all(OURS.map((who) => api(who).retrospective.get.query({ ...P(), number: 3 })));
    const written = CEREMONY_WORDS.notes[3].map((n) => n.text).sort();
    for (const [i, page] of pages.entries()) {
      const notes = Object.values(page.lists).flat();
      expect(notes.map((n) => n.text).sort(), OURS[i]).toEqual(written);
      // Nothing about a note but these, so none can say who wrote it.
      for (const n of notes) expect(Object.keys(n).sort()).toEqual(['became', 'becomes', 'id', 'text', 'version', 'yours']);
      expect(JSON.stringify([page.lists, page.lastTries])).not.toMatch(/Yousef|Lina|Layla|Hana|author/);
    }
    // "Yours" is true for one reader of each note at most.
    for (const id of Object.values(pages[0]!.lists).flat().map((n) => n.id)) {
      expect(pages.filter((page) => Object.values(page.lists).flat().some((n) => n.id === id && n.yours)).length).toBeLessThanOrEqual(1);
    }
  });

  it('refuses the retrospective to everyone else, by its page, by its notes and by the database', async () => {
    const { retrospective } = await api('layla').retrospective.get.query({ ...P(), number: 3 });
    for (const who of OTHERS) {
      await expect(api(who).retrospective.get.query({ ...P(), number: 3 }), who).rejects.toSatisfy(refused);
      await expect(api(who).retrospective.addNote.mutate({ ...P(), retrospectiveId: retrospective!.id, list: 'helped', text: 'Mine' }), who).rejects.toSatisfy(refused);
    }
    for (const who of ['omar', 'reem', 'salma', 'rami', 'maha'] as const) {
      const c = await t.pools.app.connect();
      try {
        await c.query('begin');
        await c.query("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [DEMO.users[who].id, DEMO.org]);
        expect((await c.query('select id from retro_note where project_id = $1', [wg.project])).rows, who).toEqual([]);
        expect((await c.query('select id from retrospective where project_id = $1', [wg.project])).rows, who).toEqual([]);
      } finally {
        await c.query('rollback');
        c.release();
      }
    }
  });

  it('gives the review to those who read the plan, the sponsor with them, and lets only the managers and the team lead keep it', async () => {
    for (const who of [...OURS, 'omar'] as const) {
      const page = await api(who).sprintReview.get.query({ ...P(), number: 3 });
      expect(page.review, who).not.toBeNull();
      expect(page.can.record, who).toBe(['layla', 'hana', 'yousef'].includes(who));
    }
    for (const who of ['reem', 'salma', 'rami'] as const) await expect(api(who).sprintReview.get.query({ ...P(), number: 3 }), who).rejects.toSatisfy(refused);
  });

  it('holds back the notes from the sponsor on the close sheet, where the team’s are offered as lessons', async () => {
    const { retrospective } = await api('lina').retrospective.get.query({ ...P(), number: 4 });
    const text = 'The test server was down for a day.';
    await api('lina').retrospective.addNote.mutate({ ...P(), retrospectiveId: retrospective!.id, list: 'held_back', text });
    expect((await api('yousef').sprints.closeSheet.query(P())).heldBack.map((n) => n.text)).toEqual([text]);
    expect((await api('omar').sprints.closeSheet.query(P())).heldBack).toEqual([]);
  });
});
