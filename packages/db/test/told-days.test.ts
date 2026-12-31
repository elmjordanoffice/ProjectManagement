/**
 * The day that somebody gives to whoever waits for their work (E182; migration 0208; docs/commitments.md section 5): whoever it
 * was given to reads the day and nothing else of the answer; the sponsor and a guest read none, whatever they are named in; and
 * a day the owner gave in any other way is read by nobody through here.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { planId } from '../seed/plan';
import { Conn, DEMO, OTHER, U, prepareTestDatabase, type Query } from './harness';

let app: Conn;
let owner: Conn;
const P = DEMO.people;
const TODAY = '2027-03-10';
/** Layla's own piece, which Yousef's work waits for. */
const PIECE = planId('m2');

beforeAll(async () => {
  await prepareTestDatabase();
  app = await Conn.open('app');
  owner = await Conn.open('owner');
}, 60_000);
afterAll(async () => {
  await app?.close();
  await owner?.close();
});

const actAs = (q: Query, user: string, org: string = DEMO.org) => q("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [user, org]);
const give = async (q: Query, on: string) => (await q("select checkin_id from app.expect_landing($1, $2, $3::date, null, 'Only Layla reads why.', null, $4::date)", [PIECE, P.layla, on, TODAY]))[0]!.checkin_id as string;
const tell = (q: Query, checkin: string, people: readonly string[]) => q('select app.tell_landing($1, $2::uuid[])', [checkin, people]);
/** What one of the demo's people reads. */
const read = async (q: Query, user: string) => {
  await actAs(q, user);
  return q('select *, expected_on::text from app.told_days($1)', [DEMO.project]);
};
const refused = async (q: Query, run: () => Promise<unknown>, by: RegExp) => {
  await q('savepoint attempt');
  await expect(run()).rejects.toThrow(by);
  await q('rollback to savepoint attempt');
};
/** Layla gives a day to Yousef and Hana, and then `fn` reads it. `as` is whose hands write what no person writes by hand. */
const given = (as: Conn, fn: (q: Query) => Promise<void>) =>
  as.as(U.layla.id, DEMO.org, async (q) => {
    await tell(q, await give(q, '2027-03-20'), [P.yousef, P.hana]);
    await fn(q);
  });

const DAY = [{ task_id: PIECE, expected_on: '2027-03-20' }];

describe('a day given to whoever waits for it', () => {
  it('is read by those it was given to, as the day alone: not how sure its owner is, nor why', () =>
    given(app, async (q) => {
      expect(await read(q, U.yousef.id)).toEqual(DAY);
      expect(await read(q, U.hana.id)).toEqual(DAY);
    }));

  it('is read through here by nobody it wasn’t given to, whoever runs the project included', () =>
    app.as(U.layla.id, DEMO.org, async (q) => {
      await tell(q, await give(q, '2027-03-20'), [P.hana]);
      for (const user of [U.layla.id, U.yousef.id, U.omar.id, U.salma.id, U.rami.id, U.faris.id]) expect(await read(q, user)).toEqual([]);
      await actAs(q, OTHER.pm.id, OTHER.org);
      expect(await q('select * from app.told_days($1)', [DEMO.project])).toEqual([]);
    }));

  it('is none where the owner told it in any other way, before or since', () =>
    app.as(U.layla.id, DEMO.org, async (q) => {
      await give(q, '2027-03-20');
      for (const user of [U.yousef.id, U.hana.id]) expect(await read(q, user)).toEqual([]);
    }));

  it('stands while it is its owner’s last word, and goes with the answer that gave it', () =>
    given(owner, async (q) => {
      // One transaction has one moment, so the first answer is moved back a little for the next to come after it.
      await q("update commitment_checkin set created_at = created_at - interval '1 minute' where task_id = $1", [PIECE]);
      await actAs(q, U.layla.id);
      const next = await give(q, '2027-03-24');
      expect(await read(q, U.yousef.id)).toEqual([]);
      await actAs(q, U.layla.id);
      await tell(q, next, [P.yousef]);
      expect(await read(q, U.yousef.id)).toEqual([{ task_id: PIECE, expected_on: '2027-03-24' }]);
      expect(await read(q, U.hana.id)).toEqual([]);
      await actAs(q, U.layla.id);
      await q('select * from app.take_back_checkin($1, $2::date)', [next, TODAY]);
      // The day before it is the owner's last word again, and whoever was given that one reads it.
      expect(await read(q, U.yousef.id)).toEqual(DAY);
    }));
});

describe('who it is never given to', () => {
  it('not the sponsor: naming them is refused, and whoever becomes the sponsor since reads none', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const day = await give(q, '2027-03-20');
      await refused(q, () => tell(q, day, [P.yousef, P.omar]), /people of our side/);
      expect(await read(q, U.omar.id)).toEqual([]);
    });
    await given(owner, async (q) => {
      await q("update project_member set role = 'sponsor' where project_id = $1 and user_id = $2", [DEMO.project, U.yousef.id]);
      expect(await read(q, U.yousef.id)).toEqual([]);
      expect(await read(q, U.hana.id)).toEqual(DAY);
    });
  });

  it('not a client’s or a vendor’s people: naming them is refused, and whoever goes over to them since reads none', async () => {
    await app.as(U.layla.id, DEMO.org, async (q) => {
      const day = await give(q, '2027-03-20');
      for (const guest of [P.salma, P.rami]) await refused(q, () => tell(q, day, [guest]), /people of our side/);
      for (const user of [U.salma.id, U.rami.id]) expect(await read(q, user)).toEqual([]);
    });
    await given(owner, async (q) => {
      await q('alter table person disable trigger user');
      await q('update person set party_id = $2 where id = $1', [P.yousef, DEMO.partyClient]);
      expect(await read(q, U.yousef.id)).toEqual([]);
    });
  });

  it('not a guest who stands on our side by mistake, whatever part they have', () =>
    given(owner, async (q) => {
      await q('alter table membership disable trigger user');
      await q("update membership set role = 'guest' where org_id = $1 and user_id = $2", [DEMO.org, U.yousef.id]);
      expect(await read(q, U.yousef.id)).toEqual([]);
      expect(await read(q, U.hana.id)).toEqual(DAY);
    }));

  it('not whoever’s part in the project has ended', () =>
    given(owner, async (q) => {
      await q('alter table project_member disable trigger user');
      await q('update project_member set access_ended_at = now() where project_id = $1 and user_id = $2', [DEMO.project, U.yousef.id]);
      expect(await read(q, U.yousef.id)).toEqual([]);
    }));

  it('nor somebody without an account, who reads nothing here, nor the owner themself, nor a stranger to the project', () =>
    app.as(U.layla.id, DEMO.org, async (q) => {
      const day = await give(q, '2027-03-20');
      for (const people of [[P.dana], [P.yousef, P.tariq], [P.layla], [OTHER.person], []]) await refused(q, () => tell(q, day, people), /people of our side/);
    }));
});

describe('what is recorded of its owner', () => {
  it('is that it will miss its day, and that it is likely to keep it where they say so', () =>
    app.as(U.layla.id, DEMO.org, async (q) => {
      const said = async (keeps: string) => {
        const [r] = await q(`select checkin_id from app.expect_landing($1, $2, '2027-03-20', null, null, null, $3::date${keeps})`, [PIECE, P.layla, TODAY]);
        return (await q('select confidence, expected_on::text from commitment_checkin where id = $1', [r!.checkin_id]))[0];
      };
      expect(await said('')).toEqual({ confidence: 'will_miss', expected_on: '2027-03-20' });
      expect(await said(', true')).toEqual({ confidence: 'likely', expected_on: '2027-03-20' });
    }));
});

describe('who gives it', () => {
  it('whoever recorded the day, in the act that recorded it, and only where there is a day', async () => {
    await given(owner, async (q) => {
      const [{ id }] = (await q('select id from commitment_checkin where task_id = $1 and told is not null', [PIECE])) as [{ id: string }];
      await actAs(q, U.hana.id);
      await refused(q, () => tell(q, id, [P.yousef]), /check-in not found/);
      await actAs(q, U.layla.id);
      await q("update commitment_checkin set created_at = created_at - interval '1 minute' where id = $1", [id]);
      await refused(q, () => tell(q, id, [P.yousef]), /check-in not found/);
      const [{ checkin_id: sure }] = (await q("select checkin_id from app.check_in($1, $2, 'sure', null, null, null, $3::date)", [PIECE, P.layla, TODAY])) as [{ checkin_id: string }];
      await refused(q, () => tell(q, sure, [P.yousef]), /people of our side/);
    });
  });

  it('and whom it may be given to is told to whoever reads the plan alone', async () => {
    const may = (user: string) => app.as(user, DEMO.org, async (q) => (await q('select k.name from unnest($1::uuid[], $2::text[]) k(id, name) where app.may_be_told(k.id) order by 1', [Object.values(P), Object.keys(P)])).map((r) => r.name));
    for (const user of [U.layla.id, U.yousef.id, U.omar.id]) expect(await may(user)).toEqual(['hana', 'layla', 'yousef']);
    for (const user of [U.salma.id, U.rami.id]) expect(await may(user)).toEqual([]);
  });

  it('writes nobody’s name by hand', () =>
    app.as(U.layla.id, DEMO.org, async (q) => {
      const day = await give(q, '2027-03-20');
      await refused(q, () => q('update commitment_checkin set told = array[$2::uuid] where id = $1', [day, P.omar]), /permission denied/);
    }));
});
