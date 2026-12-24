/**
 * The private milestone review through the routes (docs/foresight.md section 1.2, items 26 to 31): on
 * 10 March 2027 Layla's opening of Today prepares her reviews of Project kick-off (done on 21 January
 * 2027, the day the progress history saw it reach 100%) and Solution design accepted; they hold lists of
 * records and dates naming no one but her; the habit is chosen and the next review opens with it; she
 * deletes one; and no one else reads or prepares one. A record whose name would name someone is kept by
 * its kind and date; a review the database refuses all the same is not tried again; and a holder who has
 * left the project still opens their reviews.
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
      ['Project kick-off', 'done', '2027-01-21', false],
    ]);
    // The page says a milestone "is not done" from the plan as it is, not from the day the review was prepared, and knows what day it is.
    const design = await l.api('layla').privateReview.get.query({ id: list[0]!.id });
    expect([design.milestoneOpen, design.today]).toEqual([true, '2027-03-10']);
    // Each keeps the date its milestone had, so the page can say how late it came, and the next to come is the project manager's alone.
    expect(list.map((r) => r.milestoneDue)).toEqual(['2027-03-07', '2027-01-17']);
    expect(await l.api('layla').privateReview.next.query({ projectId: P })).toEqual({ name: 'Integration complete', on: '2027-04-30', from: '2027-01-10', today: '2027-03-10' });
    expect(await l.api('hana').privateReview.next.query({ projectId: P })).toBeNull();
    await l.owner.query(`update plan_task set status = 'done', percent_complete = 100 where id = $1`, [design.milestoneTaskId]);
    expect((await l.api('layla').privateReview.get.query({ id: list[0]!.id })).milestoneOpen).toBe(false);
    await l.owner.query(`update plan_task set status = 'not_started', percent_complete = 0 where id = $1`, [design.milestoneTaskId]);
    // Project kick-off holds nothing caught early or late and no decision, from the project's start to the day it was done.
    const kickoff = await l.api('layla').privateReview.get.query({ id: list[1]!.id });
    expect([kickoff.periodFrom, kickoff.periodTo, kickoff.facts.early, kickoff.facts.late, kickoff.facts.decisions]).toEqual(['2027-01-10', '2027-01-21', [], [], []]);
  });

  it('holds its sections as lists of records with their dates, and names no one but Layla', async () => {
    const [passed] = await l.api('layla').privateReview.list.query({ projectId: P });
    const review = await l.api('layla').privateReview.get.query({ id: passed!.id });
    expect(review.facts.milestone).toEqual({ taskId: planId('m2'), name: 'Solution design accepted', occasion: 'passed', on: '2027-03-07', due: '2027-03-07' });
    expect(review.facts.from).toBe('2027-01-21');
    // Caught late, as section 14.4 lists them; nothing caught early.
    expect(review.facts.early).toEqual([]);
    expect(review.facts.late.map((f) => [f.kind, f.record.name, f.signOn, f.eventOn])).toEqual([
      ['low_checkin', 'UX design and clickable prototype', '2027-03-04', '2027-02-10'],
      ['overdue_no_sign', 'Write the solution design document', null, '2027-02-14'],
      ['overdue_no_sign', 'Set up development and test environments', null, '2027-02-21'],
      ['overdue_no_sign', 'Client review of the design', null, '2027-02-28'],
      ['contract_date_missed', 'Solution design accepted', null, '2027-03-07'],
    ]);
    expect(Array.isArray(review.facts.early) && Array.isArray(review.facts.late) && Array.isArray(review.facts.decisions)).toBe(true);
    // Layla's decision of 24 February, with no outcome recorded yet.
    expect(review.facts.decisions.map((d) => [d.question, d.decidedOn, d.outcome])).toEqual([['How do we run the client’s design review?', '2027-02-24', null]]);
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

  it('keeps a record whose name would name someone in the organisation by its kind and date, and is made all the same', async () => {
    // A member of the organisation who is on no person list of the project, named in a milestone and an issue.
    await l.owner.query("update plan_task set name = 'Release signed off by Faris Nasser' where id = $1", [planId('m4')]);
    const issue = (
      await l.owner.query<{ id: string }>(
        `insert into register_entry (id, org_id, project_id, kind, title, status, raised_on, fields, state, origin, sharing, confirmed_by, created_by)
         values (app.uuidv7(), $1, $2, 'issue', 'Faris Nasser asked for the interface specification again', 'open', '2027-05-20', '{}', 'confirmed', 'entry', 'internal', $3, $3) returning id`,
        [DEMO.org, P, DEMO.users.layla.id],
      )
    ).rows[0]!.id;
    try {
      l.setToday('2027-06-17');
      const made = await l.api('layla').privateReview.prepare.mutate({ projectId: P });
      expect(made.made).toBeGreaterThan(0);
      const list = await l.api('layla').privateReview.list.query({ projectId: P });
      const release = list.find((r) => r.milestoneTaskId === planId('m4'))!;
      expect([release.milestone, release.milestoneOn]).toEqual([null, '2027-06-15']);
      const review = await l.api('layla').privateReview.get.query({ id: release.id });
      expect(review.facts.milestone.name).toBeNull();
      expect(review.facts.late.find((f) => f.record.id === issue)?.record.name).toBeNull();
      expect(JSON.stringify(review)).not.toContain('Faris');
    } finally {
      l.setToday('2027-03-10');
      await l.owner.query("update plan_task set name = 'Release for user acceptance testing' where id = $1", [planId('m4')]);
      await l.owner.query('delete from register_entry where id = $1', [issue]);
    }
  });

  it('records a review the database refuses all the same as not made, and does not try it again on the next Today', async () => {
    // A person whose whole name is a word every review's facts hold: the database refuses any review, as it should.
    const person = (
      await l.owner.query<{ id: string }>("insert into person (id, org_id, project_id, party_id, name) values (app.uuidv7(), $1, $2, $3, 'early') returning id", [DEMO.org, P, DEMO.partyClient])
    ).rows[0]!.id;
    const marked = async () => (await l.owner.query<{ n: number }>('select count(*)::int as n from private_review_made where owner_user_id = $1', [DEMO.users.layla.id])).rows[0]!.n;
    try {
      l.setToday('2027-08-05');
      const before = await marked();
      expect(await l.api('layla').privateReview.prepare.mutate({ projectId: P })).toEqual({ made: 0 });
      const after = await marked();
      expect(after).toBeGreaterThan(before);
      // The next Today composes nothing again: it is marked as prepared.
      expect(await l.api('layla').privateReview.prepare.mutate({ projectId: P })).toEqual({ made: 0 });
      expect(await marked()).toBe(after);
    } finally {
      l.setToday('2027-03-10');
      await l.owner.query('delete from person where id = $1', [person]);
    }
  });

  it('opens for its holder when they are no longer on the project at all', async () => {
    const [review] = await l.api('layla').privateReview.list.query({ projectId: P });
    const member = (await l.owner.query<Record<string, unknown>>('delete from project_member where project_id = $1 and user_id = $2 returning *', [P, DEMO.users.layla.id])).rows[0]!;
    try {
      expect((await l.api('layla').privateReview.list.query({ projectId: P })).length).toBeGreaterThan(0);
      const opened = await l.api('layla').privateReview.get.query({ id: review!.id });
      expect([opened.id, opened.onProject, opened.archived, opened.milestoneOpen]).toEqual([review!.id, false, false, false]);
    } finally {
      await l.owner.query('insert into project_member select * from json_populate_record(null::project_member, $1)', [JSON.stringify(member)]);
    }
    expect((await l.api('layla').privateReview.get.query({ id: review!.id })).onProject).toBe(true);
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
