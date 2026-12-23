/**
 * The board, its columns and limits (docs/delivery-and-agile.md section 9; decision E51), on Wadi
 * Ghaim refill app as its fixture plays it: In review filled to its limit of 3 and past it, never
 * refused, with the burndown moving as items leave Done (journey F9); who moves what; renaming a column
 * and setting its limit; and the items' history written by every move with the pinned day, never by a
 * direct write.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { burndownTitle, columnLimitText, moveQuestion } from '@almodeer/i18n';
import { moveAsks } from '@almodeer/domain';
import { withContext, sql, createDb } from '@almodeer/db';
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

const board = (who: Parameters<Played['api']>[0] = 'yousef') => t.api(who).sprints.board.query({ projectId: t.wg.project });
const cardOf = async (name: string) => (await board()).columns.flatMap((c) => c.items).find((i) => i.name === name)!;
const moveTo = async (who: Parameters<Played['api']>[0], name: string, preset: 'to_do' | 'in_progress' | 'in_review' | 'done') => {
  const card = await cardOf(name);
  return t.api(who).sprints.moveItem.mutate({ projectId: t.wg.project, taskId: card.id, version: card.version, columnId: t.wg.columns[preset] });
};

describe('the board and its limits (journey F9)', () => {
  it('fills In review to its limit, then past it: asked once, never refused, and the column says so', async () => {
    const before = await board();
    const review = before.columns.find((c) => c.preset === 'in_review')!;
    expect(columnLimitText('en', review.count, review.limit)).toBe('1 of 3');
    await moveTo('yousef', 'Choose a branch for pick-up', 'in_review');
    const two = await moveTo('yousef', 'Show each branch’s opening hours', 'in_review');
    expect(two).toMatchObject({ count: 3, limit: 3, state: 'at' });
    expect(columnLimitText('en', two.count, two.limit)).toBe('At its limit: 3 of 3');
    // The screen asks before a fourth: "In review already holds 3, its limit. Move it anyway?"
    expect(moveAsks({ limit: 3 }, 3)).toBe(true);
    expect(moveQuestion('en', 'In review', 3)).toBe('In review already holds 3, its limit. Move it anyway?');
    const four = await moveTo('yousef', 'Reorder a refill from the prescription history', 'in_review');
    expect(four).toMatchObject({ count: 4, limit: 3, state: 'over' });
    expect(columnLimitText('en', four.count, four.limit)).toBe('Over its limit: 4 of 3');
    const after = await board('omar');
    expect(after.columns.find((c) => c.preset === 'in_review')).toMatchObject({ count: 4, state: 'over' });
    // The reorder left Done, so the burndown has 5 more points left.
    const sprint = await t.api('yousef').sprints.current.query({ projectId: t.wg.project });
    expect(burndownTitle('en', sprint.burndown!, sprint.sprint!.endsOn)).toBe('14 points left with 2 working days to go.');
  });

  it('lets a team member move their own items only, and the sponsor none', async () => {
    const card = await cardOf('The refill list shows expired prescriptions');
    expect(card.movable).toBe(true);
    expect((await board('lina')).columns.flatMap((c) => c.items).find((i) => i.name === 'Choose a branch for pick-up')!.movable).toBe(false);
    await expect(moveTo('lina', 'Choose a branch for pick-up', 'done')).rejects.toSatisfy(refused);
    await expect(moveTo('omar', 'Choose a branch for pick-up', 'done')).rejects.toSatisfy(refused);
    expect((await board('omar')).columns.every((c) => c.items.every((i) => !i.movable))).toBe(true);
    const moved = await moveTo('lina', 'The refill list shows expired prescriptions', 'in_progress');
    expect(moved.state).toBe('none');
    await moveTo('lina', 'The refill list shows expired prescriptions', 'done');
  });

  it('writes the items’ history on every move with the pinned day, and refuses a direct write to it', async () => {
    t.day('2027-03-10');
    const rows = await t.owner.query("select count(*)::int as n from item_state where project_id = $1 and on_day = '2027-03-10'", [t.wg.project]);
    expect(rows.rows[0].n).toBe(5);
    const db = createDb(t.pools.app);
    await expect(
      withContext(db, { userId: (await t.owner.query("select id from app_user where email = 'layla@sarab.example'")).rows[0].id, orgId: (await t.owner.query('select org_id from project where id = $1', [t.wg.project])).rows[0].org_id }, (tx) =>
        tx.execute(sql`update item_state set on_day = '2027-01-01' where project_id = ${t.wg.project}`),
      ),
    ).rejects.toThrow();
  });

  it('refuses the board to those who do not read the plan', async () => {
    for (const who of ['reem', 'observer', 'maha', 'salma'] as const) await expect(board(who)).rejects.toSatisfy(refused);
  });
});

describe('columns', () => {
  it('lets the team lead rename a column and set its limit, gives back its preset name, and refuses a team member', async () => {
    const review = (await board()).columns.find((c) => c.preset === 'in_review')!;
    await expect(t.api('lina').sprints.setColumn.mutate({ projectId: t.wg.project, columnId: review.id, version: review.version, name: 'Checking', limit: 2 })).rejects.toSatisfy(refused);
    await expect(t.api('omar').sprints.setColumn.mutate({ projectId: t.wg.project, columnId: review.id, version: review.version, name: 'Checking', limit: 2 })).rejects.toSatisfy(refused);
    const renamed = await t.api('yousef').sprints.setColumn.mutate({ projectId: t.wg.project, columnId: review.id, version: review.version, name: 'Checking', limit: 5 });
    expect((await board()).columns.find((c) => c.id === review.id)).toMatchObject({ name: 'Checking', preset: 'in_review', limit: 5, count: 4, state: 'under' });
    await expect(t.api('yousef').sprints.setColumn.mutate({ projectId: t.wg.project, columnId: review.id, version: review.version, name: null, limit: 3 })).rejects.toSatisfy(
      (e) => code(e) === 'CONFLICT',
    );
    await t.api('yousef').sprints.setColumn.mutate({ projectId: t.wg.project, columnId: review.id, version: renamed.version, name: null, limit: null });
    expect((await board()).columns.find((c) => c.id === review.id)).toMatchObject({ name: null, preset: 'in_review', limit: null, state: 'none' });
    await expect(
      t.api('yousef').sprints.setColumn.mutate({ projectId: t.wg.project, columnId: review.id, version: renamed.version + 1, name: null, limit: 100 }),
    ).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
  });

  it('adds a column after another, removes an empty one, and moves a column’s items to one of its category before removing it', async () => {
    const p = { projectId: t.wg.project };
    const progress = (await board()).columns.find((c) => c.preset === 'in_progress')!;
    await expect(t.api('lina').sprints.addColumn.mutate({ ...p, after: progress.id, name: 'Testing', category: 'in_progress', limit: null })).rejects.toSatisfy(refused);
    const testing = await t.api('yousef').sprints.addColumn.mutate({ ...p, after: progress.id, name: 'Testing', category: 'in_progress', limit: 2 });
    const added = await board();
    expect(added.columns.map((c) => c.name ?? c.preset)).toEqual(['to_do', 'in_progress', 'Testing', 'in_review', 'done']);
    expect(added.columns.find((c) => c.id === testing.id)).toMatchObject({ category: 'in_progress', limit: 2, count: 0 });
    // A column of a category placed where the board would lose its shape is refused: the last stays done.
    const done = added.columns.find((c) => c.preset === 'done')!;
    await expect(t.api('yousef').sprints.addColumn.mutate({ ...p, after: done.id, name: 'Shipped', category: 'in_progress', limit: null })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    // An item moves into it; then a column holding items is refused without a column of its category for them.
    await moveTo('yousef', 'Pharmacist approves or queries a refill', 'in_review');
    const card = await cardOf('Pharmacist approves or queries a refill');
    await t.api('yousef').sprints.moveItem.mutate({ ...p, taskId: card.id, version: card.version, columnId: testing.id });
    await expect(t.api('yousef').sprints.removeColumn.mutate({ ...p, columnId: testing.id, moveTo: null })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    await expect(t.api('yousef').sprints.removeColumn.mutate({ ...p, columnId: testing.id, moveTo: done.id })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
    const removed = await t.api('yousef').sprints.removeColumn.mutate({ ...p, columnId: testing.id, moveTo: t.wg.columns.in_review });
    expect(removed).toEqual({ moved: 1 });
    const after = await board();
    expect(after.columns.map((c) => c.preset)).toEqual(['to_do', 'in_progress', 'in_review', 'done']);
    expect(after.columns.find((c) => c.preset === 'in_review')!.items.map((i) => i.name)).toContain('Pharmacist approves or queries a refill');
    // The last column of a category, or the first or the last, is not removed: the board keeps its shape.
    await expect(t.api('yousef').sprints.removeColumn.mutate({ ...p, columnId: done.id, moveTo: null })).rejects.toSatisfy((e) => code(e) === 'BAD_REQUEST');
  });
});
