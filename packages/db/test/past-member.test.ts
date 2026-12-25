/**
 * What a person wrote stays under their name once they are gone (migration 0186, docs/delivery-and-agile.md section 4.7): who was in
 * the organisation, or on a project, is kept as their membership or their role ends, and their name is read from then on by whoever
 * could read it before, and by nobody else. Whoever is removed reads nothing, and a deleted project, organisation or person leaves nothing.
 * And an archived project, read-only as it is, doesn't keep a person in the organisation, nor an invitation to it open, and can be
 * restored once nobody of our side is left on it (migration 0190).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AUDITED } from '../seed/demo';
import { Conn, DEMO, OTHER, prepareTestDatabase, U, type Query } from './harness';

let app: Conn;
let owner: Conn;
beforeAll(async () => {
  await prepareTestDatabase();
  app = await Conn.open('app');
  owner = await Conn.open('owner');
}, 60_000);
afterAll(async () => {
  await app?.close();
  await owner?.close();
});

type Person = keyof typeof U;
const EVERYONE = Object.keys(U) as Person[];
const nameOf = (id: string) => EVERYONE.find((p) => U[p].id === id) ?? 'other';

const actAs = (q: Query, user: string, org: string) => q("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true)", [user, org]);

/** Whose names each person reads: everyone of the demo organisation in it, and the other organisation's manager in theirs. */
async function readers(q: Query): Promise<Record<string, string[]>> {
  const seen: Record<string, string[]> = {};
  for (const [reader, id, org] of [...EVERYONE.map((p) => [p, U[p].id, DEMO.org] as const), ['other', OTHER.pm.id, OTHER.org] as const]) {
    await actAs(q, id, org);
    seen[reader] = (await q('select id from app_user where app.user_visible(id)')).map((r) => nameOf(r.id as string)).sort();
  }
  return seen;
}
/** The same readings, but for the person themselves, who reads their own name and nobody else's. */
const without = (seen: Record<string, string[]>, gone: Person) => ({ ...seen, [gone]: [gone] });

const removeMember = async (q: Query, who: Person) => {
  await actAs(q, who === 'faris' ? U.maha.id : U.faris.id, DEMO.org);
  await q('select app.remove_member($1)', [U[who].id]);
};
const past = async (q: Query, who: Person) =>
  (await q('select project_id, party_id from past_member where user_id = $1 order by project_id nulls first', [U[who].id])).map((r) => [r.project_id, r.party_id]);

describe('the name of someone who is gone', () => {
  it.each(EVERYONE.filter((p) => p !== 'faris'))('%s, removed from the organisation, is read by whoever read the name before and by nobody else', (who) =>
    owner.as(null, null, async (q) => {
      const before = await readers(q);
      await removeMember(q, who);
      expect(await readers(q)).toEqual(without(before, who));
      const role = U[who].projectRole;
      const party = who === 'salma' ? DEMO.partyClient : who === 'rami' ? DEMO.partyVendor : DEMO.partyUs;
      expect(await past(q, who)).toEqual([[null, null], ...(role ? [[DEMO.project, party]] : [])]);
    }),
  );

  it('is read as before by the project’s guests too when the person leaves that project alone and is still a member', () =>
    owner.as(null, null, async (q) => {
      const before = await readers(q);
      expect([before.salma!.includes('hana'), before.rami!.includes('hana')]).toEqual([true, true]);
      await q('delete from project_member where project_id = $1 and user_id = $2', [DEMO.project, U.hana.id]);
      const after = await readers(q);
      // Hana, off the project, no longer reads who its guests are but for the organisation's list, which she is still on.
      expect({ ...after, hana: before.hana }).toEqual(before);
      expect(after.hana).toContain('hana');
      expect(await past(q, 'hana')).toEqual([[DEMO.project, DEMO.partyUs]]);
    }),
  );

  it('of a guest off their only project is read by the team, and by another party’s guest no more than it was', () =>
    owner.as(null, null, async (q) => {
      // A guest reads their own side and ours: a second person of the client's, whom Salma reads and Rami doesn't.
      await q("insert into membership (id, org_id, user_id, role) values (app.uuidv7(), $1, $2, 'guest') on conflict (org_id, user_id) do update set role = 'guest'", [DEMO.org, U.reem.id]);
      await q("insert into project_member (id, org_id, project_id, user_id, role, party_id) values (app.uuidv7(), $1, $2, $3, 'client_rep', $4)", [DEMO.org, DEMO.project, U.reem.id, DEMO.partyClient]);
      const reads = async () => {
        const seen = await readers(q);
        return Object.fromEntries((['layla', 'yousef', 'omar', 'salma', 'rami', 'other'] as const).map((p) => [p, seen[p]!.includes('reem')]));
      };
      const before = await reads();
      expect(before).toEqual({ layla: true, yousef: true, omar: true, salma: true, rami: false, other: false });
      await q('delete from project_member where user_id = $1 and project_id = $2', [U.reem.id, DEMO.project]);
      expect(await reads()).toEqual(before);
      await removeMember(q, 'reem');
      expect(await reads()).toEqual(before);
    }),
  );

  it('is never read from another organisation, one the person is in too included', () =>
    owner.as(null, null, async (q) => {
      await q("insert into membership (id, org_id, user_id, role) values (app.uuidv7(), $1, $2, 'member')", [OTHER.org, U.layla.id]);
      await removeMember(q, 'layla');
      // A guest of the other organisation who is on no project there reads neither, and its manager reads Layla as its own member.
      await q("insert into membership (id, org_id, user_id, role) values (app.uuidv7(), $1, $2, 'guest')", [OTHER.org, U.salma.id]);
      await actAs(q, U.salma.id, OTHER.org);
      expect((await q('select app.user_visible($1) as r', [U.layla.id]))[0]!.r).toBe(false);
      await q('delete from membership where org_id = $1 and user_id = $2', [OTHER.org, U.layla.id]);
      await actAs(q, OTHER.pm.id, OTHER.org);
      expect(await q('select app.user_visible($1) as layla, app.user_visible($2) as hana', [U.layla.id, U.hana.id])).toEqual([{ layla: true, hana: false }]);
      await actAs(q, U.salma.id, OTHER.org);
      expect((await q('select app.user_visible($1) as r', [U.layla.id]))[0]!.r).toBe(false);
    }),
  );
});

describe('what is kept of who was here', () => {
  it('takes somebody who comes back and goes again without a word', () =>
    owner.as(null, null, async (q) => {
      for (const time of [1, 2]) {
        await removeMember(q, 'yousef');
        expect([time, await past(q, 'yousef')]).toEqual([time, [[null, null], [DEMO.project, DEMO.partyUs]]]);
        await q("insert into membership (id, org_id, user_id, role) values (app.uuidv7(), $1, $2, 'member')", [DEMO.org, U.yousef.id]);
        await q("insert into project_member (id, org_id, project_id, user_id, role, party_id) values (app.uuidv7(), $1, $2, $3, 'team', $4)", [DEMO.org, DEMO.project, U.yousef.id, DEMO.partyUs]);
      }
    }),
  );

  it('is nothing of a project, a person or an organisation that is deleted, whether they were removed before it or go with it', async () => {
    const all = async (q: Query) => (await q('select user_id, org_id from past_member')).length;
    // The other project, whose manager left it before, and with them still on it.
    for (const left of [true, false]) {
      await owner.as(null, null, async (q) => {
        if (left) await q('delete from project_member where user_id = $1', [OTHER.pm.id]);
        expect(await all(q)).toBe(left ? 1 : 0);
        await q('delete from project where id = $1', [OTHER.project]);
        expect(await all(q)).toBe(0);
      });
    }
    // Somebody of no project whose account goes, and an organisation with everybody in it, as the demo's own replacing deletes it.
    for (const left of [true, false]) {
      await owner.as(null, null, async (q) => {
        for (const [table, trigger] of AUDITED) await q(`alter table ${table} disable trigger ${trigger}`);
        if (left) await q('delete from membership where user_id = any($1)', [[U.lina.id, U.noura.id]]);
        expect(await all(q)).toBe(left ? 2 : 0);
        await q('delete from app_user where id = $1', [U.lina.id]);
        expect(await all(q)).toBe(left ? 1 : 0);
        await q('delete from audit_event where org_id = $1', [DEMO.org]);
        await q('delete from organisation where id = $1', [DEMO.org]);
        expect(await all(q)).toBe(0);
      });
    }
  });

  it('is written by the database alone and read by no role of the app', async () => {
    const auth = await Conn.open('auth');
    try {
      for (const conn of [app, auth]) {
        for (const sql of [
          'select * from past_member',
          `insert into past_member (user_id, org_id) values ('${U.layla.id}', '${DEMO.org}')`,
          'delete from past_member',
        ]) {
          await expect(conn.as(U.faris.id, DEMO.org, (q) => q(sql))).rejects.toThrow(/permission denied/);
        }
      }
    } finally {
      await auth.close();
    }
  });

  it('gives whoever was removed nothing: their own name, and no person, project or row of the organisation', async () => {
    await owner.commitAs(null, null, (q) => removeMember(q, 'hana'));
    await app.as(U.hana.id, DEMO.org, async (q) => {
      expect((await q('select id from app_user')).map((r) => r.id)).toEqual([U.hana.id]);
      for (const table of ['organisation', 'membership', 'project', 'project_member', 'party', 'person', 'plan_task', 'source_document']) {
        expect([table, (await q(`select * from ${table}`)).length]).toEqual([table, 0]);
      }
    });
    // And the person who managed the project beside her still reads her name as the app asks for it.
    await app.as(U.layla.id, DEMO.org, async (q) => {
      expect((await q('select name from app_user where id = $1', [U.hana.id])).map((r) => r.name)).toEqual(['Hana Aziz']);
    });
  });
});

describe('a member who is on an archived project', () => {
  const P = DEMO.project;
  /** Runs one statement in a savepoint and gives its refusal's message, or null when it was allowed. */
  async function attempt(q: Query, text: string, params: unknown[] = []): Promise<string | null> {
    await q('savepoint attempt');
    try {
      await q(text, params);
      await q('release savepoint attempt');
      return null;
    } catch (error) {
      await q('rollback to savepoint attempt');
      return (error as Error).message;
    }
  }
  /** What the project manager and the sponsor read of the archive, its history included. */
  const archive = async () => {
    const items = (who: Person) => app.as(U[who].id, DEMO.org, (q) => q('select * from app.archive_items($1) order by 1, 2', [P]));
    const history = await app.as(U.layla.id, DEMO.org, (q) => q('select e.*, u.name from project_archive_event e join app_user u on u.id = e.by_user where e.project_id = $1 order by e.at', [P]));
    return { layla: await items('layla'), omar: await items('omar'), history };
  };

  /** Invited to the project while it ran: one who hasn't answered, one whose days ran out, and one to the organisation alone. */
  const invited = { open: '01a230a0-0000-7000-8000-00000186aa01', ended: '01a230a0-0000-7000-8000-00000186aa02', organisation: '01a230a0-0000-7000-8000-00000186aa03' };
  /** One of our people on the project's list, not yet linked to who signs in. */
  const LISTED = '01a230a0-0000-7000-8000-00000190cc01';
  const NEW = { id: '01a230a0-0000-7000-8000-00000186bb01', email: 'dana.new@qamar-health.example' };

  beforeAll(async () => {
    await owner.commitAs(null, null, async (q) => {
      await q("update project set phase = 'closing' where id = $1", [P]);
      await q('insert into app_user (id, email, name, email_verified) values ($1, $2, $3, true)', [NEW.id, NEW.email, 'Dana Yassin']);
      for (const [id, project, days] of [[invited.open, P, 14], [invited.ended, P, -1], [invited.organisation, null, 14]] as const) {
        await q(
          `insert into invitation (id, org_id, email, org_role, project_id, project_role, party_id, invited_by, expires_at)
           values ($1, $2, $3, 'member', $4, $5, $6, $7, now() + make_interval(days => $8))`,
          [id, DEMO.org, id === invited.open ? NEW.email : `${id}@qamar-health.example`, project, project && 'team', project && DEMO.partyUs, U.layla.id, days],
        );
      }
    });
    await app.commitAs(U.layla.id, DEMO.org, (q) => q("select app.archive_project($1, 'Closed early for the test.', '{\"items_open\": 2}'::jsonb)", [P]));
  });

  it('is removed, and the archive is open for the end of their project roles and for nothing else', async () => {
    // One that fails on the way leaves the archive shut, whoever goes on in the same transaction.
    await owner.as(U.maha.id, DEMO.org, async (q) => {
      await q("create function pg_temp.fails() returns trigger language plpgsql as $$ begin raise exception 'failed on the way'; end $$");
      await q('create trigger fails after delete on project_member for each row execute function pg_temp.fails()');
      expect(await attempt(q, 'select app.remove_member($1)', [U.yousef.id])).toBe('failed on the way');
      expect(await q('select * from archive_write_grant')).toEqual([]);
      expect(await attempt(q, 'delete from project_member where user_id = $1', [U.yousef.id])).toBe('projectArchived');
    });

    const before = await archive();
    expect([before.layla.length > 0, before.omar.length > 0, before.history.length]).toEqual([true, true, 1]);
    await owner.commitAs(U.maha.id, DEMO.org, async (q) => {
      // Their role in the organisation changes as anybody's.
      expect(await attempt(q, "select app.set_member_role($1, 'portfolio_lead')", [U.yousef.id])).toBeNull();
      // Somebody of the team, and a guest whose access had ended with the archiving.
      for (const gone of [U.yousef.id, U.rami.id]) expect(await attempt(q, 'select app.remove_member($1)', [gone])).toBeNull();
      expect(await q('select user_id from project_member where user_id = any($1)', [[U.yousef.id, U.rami.id]])).toEqual([]);
      expect(await q('select * from archive_write_grant')).toEqual([]);
      for (const change of ['update project set name = name where id = $1', 'delete from project_member where project_id = $1', 'update plan_task set name = name where project_id = $1']) {
        expect([change, await attempt(q, change, [P])]).toEqual([change, 'projectArchived']);
      }
    });
    expect(await archive()).toEqual(before);
    for (const gone of [U.yousef.id, U.rami.id]) {
      await app.as(gone, DEMO.org, async (q) => {
        expect(await q('select * from app.archive_items($1)', [P])).toEqual([]);
        for (const table of ['project', 'project_archive_event', 'source_document', 'passage', 'plan_task', 'person']) expect([table, await q(`select id from ${table}`)]).toEqual([table, []]);
      });
    }
    await app.as(U.omar.id, DEMO.org, async (q) => expect((await q('select name from app_user where id = any($1) order by name', [[U.yousef.id, U.rami.id]])).map((r) => r.name)).toEqual(['Rami Aoun', 'Yousef Karim']));
  });

  it('who manages it can be removed too, and an owner restores it by naming another; nobody who is gone comes back with it', async () => {
    await owner.commitAs(U.maha.id, DEMO.org, (q) => q('select app.remove_member($1)', [U.layla.id]));
    await app.commitAs(U.faris.id, DEMO.org, async (q) => {
      expect((await q('select user_id from app.archived_guests($1)', [P])).map((r) => r.user_id)).toEqual([U.salma.id]);
      expect(await attempt(q, "select app.restore_project($1, 'Warranty fix for the results screen.', '{}'::uuid[], $2)", [P, U.layla.id])).toBe('managerNotOnProject');
      await q("select app.restore_project($1, 'Warranty fix for the results screen.', '{}'::uuid[], $2)", [P, U.omar.id]);
    });
    await app.as(U.omar.id, DEMO.org, async (q) => expect((await q('select app.project_role($1) as r', [P]))[0]!.r).toBe('manager'));
    await app.as(U.layla.id, DEMO.org, async (q) => expect((await q('select app.project_role($1) as r', [P]))[0]!.r).toBeNull());
  });

  it('is restored by an owner or admin where nobody of our side is left on it: whoever is named, themselves or another member, joins it as its manager', async () => {
    await owner.as(null, null, async (q) => {
      const may = async (who: string) => {
        await actAs(q, who, DEMO.org);
        return (await q('select user_id, joins from app.restore_managers($1)', [P])).map((r) => [nameOf(r.user_id as string), r.joins]);
      };
      const restore = (manager: string | null) => attempt(q, "select app.restore_project($1, 'Warranty fix for the results screen.', '{}'::uuid[], $2)", [P, manager]);
      const members = async () =>
        (await q("select m.user_id from membership m join app_user u on u.id = m.user_id where m.org_id = $1 and m.role <> 'guest' order by u.name", [DEMO.org])).map((r) => r.user_id as string);

      await actAs(q, (await q("select user_id from project_member where project_id = $1 and role = 'manager'", [P]))[0]!.user_id as string, DEMO.org);
      await q("select app.archive_project($1, 'Closed early for the test.', '{}'::jsonb)", [P]);
      const ours = (await q("select user_id from project_member where project_id = $1 and access_ended_at is null order by role = 'manager' desc", [P])).map((r) => r.user_id as string);
      // While somebody of our side is on it, they alone are named, and nobody joins.
      expect(new Set((await may(U.faris.id)).map(([name]) => name))).toEqual(new Set(ours.map(nameOf)));
      expect((await may(U.faris.id)).some(([, joins]) => joins)).toBe(false);
      expect(await restore(U.faris.id)).toBe('managerNotOnProject');

      for (const gone of ours) await q('select app.remove_member($1)', [gone]);
      const left = await members();
      for (const who of [U.faris.id, U.maha.id]) expect(await may(who)).toEqual(left.map((id) => [nameOf(id), true]));
      expect(left).toEqual(expect.arrayContaining([U.faris.id, U.maha.id]));
      for (const who of [U.noura.id, U.salma.id, OTHER.pm.id]) expect(await may(who)).toEqual([]);

      await actAs(q, U.maha.id, DEMO.org);
      expect(await restore(null)).toBe('managerNeeded');
      for (const nobody of [U.salma.id, OTHER.pm.id, ours[0]!]) expect([nobody, await restore(nobody)]).toEqual([nobody, 'managerNotOnProject']);
      // Somebody of our side already listed under their address, and not yet as the person who signs in, is that person.
      await q('select app.open_archive_writes()');
      await q('insert into person (id, org_id, project_id, party_id, name, email) values ($1, $2, $3, $4, $5, upper($6))', [LISTED, DEMO.org, P, DEMO.partyUs, U.noura.name, U.noura.email]);
      await q('select app.close_archive_writes()');
      const people = async () => Number((await q('select count(*) as n from person where project_id = $1', [P]))[0]!.n);
      const before = await people();
      for (const [named, person] of [[U.maha.id, null], [U.noura.id, LISTED]] as const) {
        await q('savepoint named');
        expect([named, await restore(named)]).toEqual([named, null]);
        const [member] = await q('select pm.role, pm.party_id, pm.access_ended_at, pm.person_id, pe.user_id from project_member pm join person pe on pe.id = pm.person_id where pm.project_id = $1 and pm.user_id = $2', [P, named]);
        expect(member).toMatchObject({ role: 'manager', party_id: DEMO.partyUs, access_ended_at: null, user_id: named, ...(person ? { person_id: person } : {}) });
        expect(await people()).toBe(before + (person ? 0 : 1));
        expect(await q("select user_id from project_member where project_id = $1 and role = 'manager'", [P])).toEqual([{ user_id: named }]);
        const lines = await q("select action, actor_user_id, details from audit_event where project_id = $1 and action in ('project_member.insert', 'project.restore') order by at desc, cmin::text::bigint desc limit 2", [P]);
        expect(lines.map((r) => [r.action, r.actor_user_id, r.details]).sort()).toEqual([
          ['project.restore', U.maha.id, { guests: 0, named_manager: true, manager_joined: true }],
          ['project_member.insert', U.maha.id, { user_id: named, role: 'manager' }],
        ]);
        expect(await q('select * from archive_write_grant')).toEqual([]);
        await q('rollback to savepoint named');
      }
    });
  });

  it('takes its open invitations with it, each with its line in the audit trail, tells whoever was invited and nobody else, and a restore brings none back', async () => {
    const rows = async () => (await owner.as(null, null, (q) => q('select id from invitation where id = any($1) and revoked_at is not null', [Object.values(invited)]))).map((r) => r.id);
    // The project was archived, and restored, above.
    expect(await rows()).toEqual([invited.open]);
    const lines = await owner.as(null, null, (q) => q("select subject_id, actor_user_id, project_id from audit_event where action = 'invitation.revoke' and subject_id = any($1)", [Object.values(invited)]));
    expect(lines).toEqual([{ subject_id: invited.open, actor_user_id: U.layla.id, project_id: P }]);
    const withdrawn = async (q: Query, id: string) => (await q('select app.invitation_withdrawn($1) as r', [id]))[0]!.r;
    await app.as(NEW.id, null, async (q) => {
      expect(await q('select * from app.my_pending_invitations()')).toEqual([]);
      expect(await attempt(q, 'select app.accept_invitation($1)', [invited.open])).toBe('invitation no longer valid');
      expect([await withdrawn(q, invited.open), await withdrawn(q, invited.ended), await withdrawn(q, invited.organisation)]).toEqual([true, false, false]);
    });
    for (const reader of [U.yousef.id, U.layla.id, OTHER.pm.id]) await app.as(reader, null, async (q) => expect(await withdrawn(q, invited.open)).toBe(false));
    // An address the sign-in hasn't confirmed learns nothing, as it is offered nothing.
    await owner.as(null, null, async (q) => {
      await q('update app_user set email_verified = false where id = $1', [NEW.id]);
      await actAs(q, NEW.id, DEMO.org);
      expect(await withdrawn(q, invited.open)).toBe(false);
    });
  });
});
