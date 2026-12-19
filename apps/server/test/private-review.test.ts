/**
 * The private milestone review through the routes (docs/foresight.md section 1.2, items 26 to 31): on
 * 10 March 2027 Layla's opening of Today prepares her reviews of Project kick-off and Solution design
 * accepted; they hold lists of records and dates naming no one but her; the habit is chosen and the
 * next review opens with it; she deletes one; and no one else reads or prepares one.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO } from '@almodeer/db';
import { planId } from '../../../packages/db/seed/plan';
import { code } from './helpers';
import { P, startLiving, stopLiving, type Living } from './living-setup';

let l: Living;

beforeAll(async () => {
  l = await startLiving();
  l.setToday('2027-03-10');
}, 120_000);

afterAll(() => stopLiving(l));

describe('the private review', () => {
  it('is prepared when the project manager opens Today: the latest milestone done and the latest passed', async () => {
    expect(await l.api('hana').privateReview.prepare.mutate({ projectId: P })).toEqual({ made: 0 });
    expect(await l.api('layla').privateReview.prepare.mutate({ projectId: P })).toEqual({ made: 2 });
    // Opening Today again makes nothing more.
    expect(await l.api('layla').privateReview.prepare.mutate({ projectId: P })).toEqual({ made: 0 });
    const list = await l.api('layla').privateReview.list.query({ projectId: P });
    expect(list.map((r) => [r.milestone, r.occasion, r.milestoneOn, r.read])).toEqual([
      ['Solution design accepted', 'passed', '2027-03-07', false],
      ['Project kick-off', 'done', '2027-01-17', false],
    ]);
  });

  it('holds its sections as lists of records with their dates, and names no one but Layla', async () => {
    const [passed] = await l.api('layla').privateReview.list.query({ projectId: P });
    const review = await l.api('layla').privateReview.get.query({ id: passed!.id });
    expect(review.facts.milestone).toEqual({ taskId: planId('m2'), name: 'Solution design accepted', occasion: 'passed', on: '2027-03-07' });
    expect(review.facts.from).toBe('2027-01-17');
    expect(Array.isArray(review.facts.early) && Array.isArray(review.facts.late) && Array.isArray(review.facts.decisions)).toBe(true);
    // Layla's decision of 24 February, with no outcome recorded yet.
    expect(review.facts.decisions.map((d) => [d.question, d.decidedOn, d.outcome])).toEqual([["How do we run the client's design review?", '2027-02-24', null]]);
    const text = JSON.stringify(review);
    const people = (await l.owner.query<{ id: string; name: string; user_id: string | null }>('select id, name, user_id from person where org_id = $1', [DEMO.org])).rows;
    for (const p of people.filter((x) => x.user_id !== DEMO.users.layla.id)) {
      expect([p.name, text.includes(p.name) || text.includes(p.id)]).toEqual([p.name, false]);
    }
    for (const u of Object.values(DEMO.users).filter((u) => u.id !== DEMO.users.layla.id)) expect([u.name, text.includes(u.id)]).toEqual([u.name, false]);
    // Lists, never counts: no number of items caught, no ratio, no score.
    expect(text).not.toMatch(/"(count|ratio|score|total)"/);
    expect((await l.api('layla').privateReview.list.query({ projectId: P }))[0]!.read).toBe(true);
  });

  it('is read by no one else, whatever their role, and no one else prepares one', async () => {
    const [review] = await l.api('layla').privateReview.list.query({ projectId: P });
    for (const who of ['hana', 'faris', 'maha', 'noura', 'omar', 'yousef', 'salma', 'rami'] as const) {
      expect([who, await l.api(who).privateReview.list.query({ projectId: P })]).toEqual([who, []]);
      const e = await l.api(who).privateReview.get.query({ id: review!.id }).catch((x: unknown) => x);
      expect([who, code(e)]).toEqual([who, 'NOT_FOUND']);
      const d = await l.api(who).privateReview.remove.mutate({ id: review!.id }).catch((x: unknown) => x);
      expect([who, code(d)]).toEqual([who, 'NOT_FOUND']);
    }
  });

  it('keeps the habit chosen and the own words, and the next review opens with "Last time you chose"', async () => {
    const [passed, kickoff] = await l.api('layla').privateReview.list.query({ projectId: P });
    await l.api('layla').privateReview.save.mutate({ id: kickoff!.id, habitKey: 'checkin_two_weeks_before', habitOwn: null, ownWords: 'Start the design review sooner.' });
    await l.api('layla').privateReview.save.mutate({ id: passed!.id, habitKey: null, habitOwn: 'Ask Salma’s team for dates in writing.', ownWords: null });
    const read = await l.api('layla').privateReview.get.query({ id: kickoff!.id });
    expect([read.habitKey, read.ownWords]).toEqual(['checkin_two_weeks_before', 'Start the design review sooner.']);
    // The next milestone passes: Integration complete on 30 April. Its review opens with the habit chosen last.
    l.setToday('2027-05-03');
    expect(await l.api('layla').privateReview.prepare.mutate({ projectId: P })).toEqual({ made: 1 });
    const [next] = await l.api('layla').privateReview.list.query({ projectId: P });
    const opened = await l.api('layla').privateReview.get.query({ id: next!.id });
    expect(opened.facts.milestone.name).toBe('Integration complete');
    expect(opened.facts.lastHabit).toMatchObject({ key: null, own: 'Ask Salma’s team for dates in writing.' });
    l.setToday('2027-03-10');
  });

  it('is deleted by its holder and gone, and is not prepared again', async () => {
    const before = await l.api('layla').privateReview.list.query({ projectId: P });
    const kickoff = before.find((r) => r.milestone === 'Project kick-off')!;
    await l.api('layla').privateReview.remove.mutate({ id: kickoff.id });
    const e = await l.api('layla').privateReview.get.query({ id: kickoff.id }).catch((x: unknown) => x);
    expect(code(e)).toBe('NOT_FOUND');
    expect(await l.api('layla').privateReview.prepare.mutate({ projectId: P })).toEqual({ made: 0 });
    expect((await l.api('layla').privateReview.list.query({ projectId: P })).some((r) => r.id === kickoff.id)).toBe(false);
  });

  it('is gone with its holder’s membership of the organisation, in the same transaction', async () => {
    // As the organisation's owner removing a member does: the membership ends, and the reviews go with it.
    await l.owner.query('begin');
    try {
      await l.owner.query('delete from project_member where org_id = $1 and user_id = $2', [DEMO.org, DEMO.users.layla.id]);
      await l.owner.query('delete from membership where org_id = $1 and user_id = $2', [DEMO.org, DEMO.users.layla.id]);
      expect((await l.owner.query('select count(*)::int as n from private_review where owner_user_id = $1', [DEMO.users.layla.id])).rows[0].n).toBe(0);
    } finally {
      await l.owner.query('rollback');
    }
    expect((await l.api('layla').privateReview.list.query({ projectId: P })).length).toBeGreaterThan(0);
  });
});
