/**
 * Who is on a project that is running (migration 0193, docs/delivery-and-agile.md section 4.5): its managers add a company and a
 * person, put a name or an address right, take back what was just added while nothing has been given to it, and take somebody off
 * it (migration 0224). Whoever is invited is found by the address they were given, and a guest never lands on our side.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { planId } from '../seed/plan';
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

const P = DEMO.project;
const actAs = (q: Query, user: string, org: string = DEMO.org) => q("select set_config('app.user_id', $1, true), set_config('app.org_id', $2, true), set_config('app.today', '2027-03-10', true)", [user, org]);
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
/** As a manager of the demo project, all of it undone at the end. */
const running = (does: (q: Query) => Promise<void>, who: string = U.layla.id) => owner.as(null, null, async (q) => void (await actAs(q, who), await does(q)));

const one = async (q: Query, text: string, params: unknown[]) => (await q(text, params))[0]!;
const company = async (q: Query, name = 'Nakheel Networks', kind = 'vendor') => (await one(q, 'select app.add_company($1, $2, $3::party_kind) as id', [P, name, kind])).id as string;
const person = async (q: Query, party: string, name = 'Zain Haddad', email: string | null = null) => (await one(q, "select app.add_person($1, $2, $3, 'Network engineer', $4) as id", [P, party, name, email])).id as string;
const personRow = (q: Query, id: string) => q('select name, role_title, email, party_id, version from person where id = $1', [id]);
const invited = async (q: Query, email: string, party: string | null, role = 'vendor_rep', org = 'guest') =>
  (
    await one(
      q,
      "insert into invitation (id, org_id, email, org_role, project_id, project_role, party_id, invited_by, expires_at) values (app.uuidv7(), $1, $2, $3, $4, $5, $6, app.user_id(), now() + interval '14 days') returning id",
      [DEMO.org, email, org, P, role, party],
    )
  ).id as string;
/** Somebody with an account of their own, who has opened no organisation yet. */
const account = async (q: Query, email: string, name: string) => {
  const id = (await one(q, 'insert into auth."user" (id, name, email, email_verified) values (app.uuidv7(), $1, $2, true) returning id', [name, email])).id as string;
  await q('insert into app_user (id, email, name, email_verified) values ($1, $2, $3, true) on conflict (id) do nothing', [id, email, name]);
  return id;
};
const said = (q: Query, action: string) => q('select actor_user_id, subject_id, details from audit_event where action = $1 and project_id = $2 order by at desc, id desc limit 1', [action, P]);

const ADD_COMPANY = "select app.add_company($1, 'Nakheel Networks', 'vendor')";
const ADD_PERSON = "select app.add_person($1, $2, 'Zain Haddad', null, null)";
const CORRECT = 'select * from app.correct_person($1, $2, $3, $4, $5)';
const CORRECT_COMPANY = 'select app.correct_company($1, $2, $3)';
const TAKE_BACK = 'select app.take_back_person($1)';
const TAKE_BACK_COMPANY = 'select app.take_back_company($1)';
const TAKE_OFF = 'select app.take_off_project($1)';

describe('who may change who is on it', () => {
  it('is its managers, and nobody else: not the sponsor, not a guest, not the organisation’s owner who doesn’t run it, and nobody from another organisation', async () => {
    const everything = async (q: Query) => [
      await attempt(q, ADD_COMPANY, [P]),
      await attempt(q, ADD_PERSON, [P, DEMO.partyUs]),
      await attempt(q, CORRECT, [DEMO.people.dana, 1, 'Dana Yasin', 'UX designer', 'dana@sarab.example']),
      await attempt(q, CORRECT_COMPANY, [DEMO.partyVendor, 1, 'Bayan Cloud']),
      await attempt(q, TAKE_BACK, [DEMO.people.lina]),
      await attempt(q, TAKE_BACK_COMPANY, [DEMO.partyVendor]),
      await attempt(q, TAKE_OFF, [DEMO.people.tariq]),
    ];
    for (const who of [U.yousef, U.omar, U.salma, U.rami, U.faris, U.noura]) {
      const refusals = await app.as(who.id, DEMO.org, everything);
      expect(refusals.every((r) => /managers|not found/.test(r ?? 'allowed')), `${who.name}: ${JSON.stringify(refusals)}`).toBe(true);
    }
    expect((await app.as(OTHER.pm.id, OTHER.org, everything)).every((r) => /not found/.test(r ?? 'allowed'))).toBe(true);
    for (const who of [U.layla, U.hana]) {
      const [added, person_, corrected, renamed] = await app.as(who.id, DEMO.org, everything);
      expect([who.name, added, person_, corrected, renamed]).toEqual([who.name, null, null, null, null]);
    }
  });

  it('is nobody on an archived project', () =>
    running(async (q) => {
      const added = await person(q, DEMO.partyUs);
      const vendor = await company(q);
      await q('select app.open_archive_writes()');
      await q("update project set archived_at = now(), archived_on = '2027-03-10', archived_by = $2 where id = $1", [P, U.layla.id]);
      await q('select app.close_archive_writes()');
      for (const [text, params] of [
        [ADD_COMPANY.replace('Nakheel', 'Other'), [P]],
        [ADD_PERSON, [P, DEMO.partyUs]],
        [CORRECT, [added, 1, 'Zain Hadad', null, null]],
        [CORRECT_COMPANY, [vendor, 1, 'Nakheel']],
        [TAKE_BACK, [added]],
        [TAKE_BACK_COMPANY, [vendor]],
        [TAKE_OFF, [DEMO.people.yousef]],
      ] as const)
        expect([text, await attempt(q, text, [...params])]).toEqual([text, 'projectArchived']);
    }));

  it('reaches what is behind the functions through them alone', async () => {
    await owner.as(null, null, async (q) => {
      for (const inner of ['person_to_change', 'party_to_change', 'check_company_name', 'check_address', 'withdraw_from', 'named_anywhere'])
        expect([inner, (await one(q, "select has_function_privilege('almodeer_app', oid, 'EXECUTE') as r from pg_proc where pronamespace = 'app'::regnamespace and proname = $1", [inner])).r]).toEqual([inner, false]);
    });
  });
});

describe('another company', () => {
  it('comes onto the project as a vendor or a partner, once by its name, and it is written down who added it', () =>
    running(async (q) => {
      const id = await company(q, '  Nakheel Networks ');
      expect(await q('select name, kind from party where id = $1', [id])).toEqual([{ name: 'Nakheel Networks', kind: 'vendor' }]);
      expect(await said(q, 'party.add')).toEqual([{ actor_user_id: U.layla.id, subject_id: id, details: { kind: 'vendor' } }]);
      expect(await attempt(q, 'select app.add_company($1, $2, $3)', [P, 'nakheel networks', 'partner'])).toBe('companyHere');
      expect(await attempt(q, 'select app.add_company($1, $2, $3)', [P, 'BAYAN hosting', 'vendor'])).toBe('companyHere');
      for (const kind of ['client', 'internal', 'sponsor', null]) expect(await attempt(q, 'select app.add_company($1, $2, $3)', [P, 'Another', kind])).toBe('invalid party');
      expect(await attempt(q, 'select app.add_company($1, $2, $3)', [P, ' ', 'vendor'])).toBe('invalid party');
    }));

  it('is called by its right name from then on, on the version that was seen; the client only by the project manager', () =>
    running(async (q) => {
      expect((await one(q, 'select app.correct_company($1, 1, $2) as v', [DEMO.partyVendor, 'Bayan Cloud'])).v).toBe(2);
      expect(await said(q, 'party.correct')).toEqual([{ actor_user_id: U.layla.id, subject_id: DEMO.partyVendor, details: { changed: ['name'] } }]);
      expect(await attempt(q, CORRECT_COMPANY, [DEMO.partyVendor, 1, 'Bayan'])).toBe('version_conflict');
      expect(await attempt(q, CORRECT_COMPANY, [DEMO.partyVendor, 2, 'Sarab systems'])).toBe('companyHere');
      // Its own name written another way is no second company, and the same name is no change.
      expect(await attempt(q, CORRECT_COMPANY, [DEMO.partyVendor, 2, 'BAYAN Cloud'])).toBeNull();
      expect((await one(q, 'select app.correct_company($1, 3, $2) as v', [DEMO.partyVendor, ' BAYAN Cloud ']).then((r) => r.v))).toBe(3);
      expect(await attempt(q, CORRECT_COMPANY, [DEMO.partyClient, 1, 'Qamar Health'])).toBeNull();
      await actAs(q, U.hana.id);
      expect(await attempt(q, CORRECT_COMPANY, [DEMO.partyClient, 2, 'Qamar'])).toMatch(/project manager/);
    }));
});

describe('a person’s name, title and address', () => {
  it('are put right on the version that was seen, and an address is one person’s', () =>
    running(async (q) => {
      expect(await q(CORRECT, [DEMO.people.dana, 1, ' Dana Yasin ', '', 'Dana.Yasin@Sarab.example'])).toEqual([{ row_version: 2, withdrew: false }]);
      expect(await personRow(q, DEMO.people.dana)).toEqual([{ name: 'Dana Yasin', role_title: null, email: 'dana.yasin@sarab.example', party_id: DEMO.partyUs, version: 2 }]);
      expect(await said(q, 'person.correct')).toEqual([{ actor_user_id: U.layla.id, subject_id: DEMO.people.dana, details: { changed: ['name', 'roleTitle', 'email'] } }]);
      expect(await attempt(q, CORRECT, [DEMO.people.dana, 1, 'Dana', null, null])).toBe('version_conflict');
      expect(await attempt(q, CORRECT, [DEMO.people.dana, 2, 'Dana Yasin', null, 'TARIQ@sarab.example'])).toBe('duplicate person');
      expect(await attempt(q, CORRECT, [DEMO.people.dana, 2, 'Dana Yasin', null, 'not an address'])).toBe('invalid person');
      expect(await attempt(q, CORRECT, [DEMO.people.dana, 2, '  ', null, null])).toBe('invalid person');
      expect(await q(CORRECT, [DEMO.people.dana, 2, 'Dana Yasin', null, 'dana.yasin@sarab.example'])).toEqual([{ row_version: 2, withdrew: false }]);
    }));

  it('are their own once they have an account, but for what they do here', () =>
    running(async (q) => {
      expect(await attempt(q, CORRECT, [DEMO.people.yousef, 1, 'Yusuf Karim', 'Technical lead', 'yousef@sarab.example'])).toBe('theirOwn');
      expect(await attempt(q, CORRECT, [DEMO.people.yousef, 1, 'Yousef Karim', 'Technical lead', 'yousef@other.example'])).toBe('theirOwn');
      expect(await attempt(q, CORRECT, [DEMO.people.yousef, 1, 'Yousef Karim', 'Lead engineer', 'yousef@sarab.example'])).toBeNull();
      expect((await personRow(q, DEMO.people.yousef))[0]).toMatchObject({ role_title: 'Lead engineer', version: 2 });
    }));

  it('take the invitation to the old address with them, so that nobody else opens it', () =>
    running(async (q) => {
      const sent = await invited(q, 'dana@sarab.example', null, 'team', 'member');
      const other = await invited(q, 'tariq@sarab.example', null, 'team', 'member');
      expect(await q(CORRECT, [DEMO.people.dana, 1, 'Dana Yassin', 'UX designer', 'dana.y@sarab.example'])).toEqual([{ row_version: 2, withdrew: true }]);
      expect(await q('select id from invitation where id = any ($1) and revoked_at is null', [[sent, other]])).toEqual([{ id: other }]);
    }));
});

describe('whoever is invited', () => {
  it('is on the project before they accept, and accepting finds them by the address they were invited at, with the work they were given meanwhile', () =>
    running(async (q) => {
      const vendor = await company(q);
      const zain = await person(q, vendor);
      // Named without an address, and invited later at one: it is theirs from then on.
      await q('select app.address_person($1, $2)', [zain, 'Zain@Nakheel.example']);
      const invitation = await invited(q, 'zain@nakheel.example', vendor);
      await q('insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), $1, $2, $3, $4)', [DEMO.org, P, planId('handover'), zain]);
      const user = await account(q, 'zain@nakheel.example', 'Zain Haddad');
      await actAs(q, user, '');
      await q('select app.accept_invitation($1)', [invitation]);
      expect(await q('select person_id, party_id, role from project_member where project_id = $1 and user_id = $2', [P, user])).toEqual([{ person_id: zain, party_id: vendor, role: 'vendor_rep' }]);
      expect(await q('select id from person where project_id = $1 and party_id = $2', [P, vendor])).toEqual([{ id: zain }]);
    }));

  it('is given their address by whoever may invite, never one that is somebody else’s or somebody’s own', async () => {
    const give = "select app.address_person($1, 'somebody@else.example')";
    expect(await app.as(U.faris.id, DEMO.org, (q) => attempt(q, give, [DEMO.people.dana]))).toBeNull();
    for (const who of [U.yousef, U.salma, U.rami, U.noura]) expect(await app.as(who.id, DEMO.org, (q) => attempt(q, give, [DEMO.people.dana]))).toMatch(/not allowed|not found/);
    await running(async (q) => {
      expect(await attempt(q, 'select app.address_person($1, $2)', [DEMO.people.dana, 'tariq@sarab.example'])).toBe('duplicate person');
      expect(await attempt(q, give, [DEMO.people.yousef])).toBe('theirOwn');
      expect(await attempt(q, 'select app.address_person($1, $2)', [DEMO.people.dana, 'Dana@Sarab.example'])).toBeNull();
      expect((await personRow(q, DEMO.people.dana))[0]!.version).toBe(1);
    });
  });

  it('never lands on our side as a guest, whether the invitation names it or leaves it out', () =>
    running(async (q) => {
      const user = await account(q, 'auditor@outside.example', 'An Auditor');
      const named = await invited(q, 'auditor@outside.example', DEMO.partyUs, 'observer');
      await actAs(q, user, '');
      expect(await attempt(q, 'select app.accept_invitation($1)', [named])).toMatch(/a guest needs the party/);
      // A guest of the client's, invited as one of ours by a manager, who can't make them a member.
      await actAs(q, U.layla.id);
      const salma = await invited(q, U.salma.email, DEMO.partyUs, 'team', 'member');
      await q("update project_member set role = 'observer' where project_id = $1 and user_id = $2", [P, U.salma.id]);
      await actAs(q, U.salma.id, '');
      expect(await attempt(q, 'select app.accept_invitation($1)', [salma])).toMatch(/a guest needs the party/);
    }));
});

/** The outside auditor, a guest of the organisation, observing the project from one of its sides: put there past every refusal, as somebody could be before. */
const auditor = async (q: Query, party: string, role = 'observer') => {
  const user = await account(q, 'auditor@outside.example', 'An Auditor');
  await q("insert into membership (id, org_id, user_id, role) values (app.uuidv7(), $1, $2, 'guest')", [DEMO.org, user]);
  await q('insert into project_member (id, org_id, project_id, user_id, role, party_id) values (app.uuidv7(), $1, $2, $3, $4, $5)', [DEMO.org, P, user, role, party]);
  return user;
};
/** The same, kept while `does` reads as them under every rule of the app's role, and gone after it. */
async function withAuditor(role: string, does: (user: string) => Promise<void>): Promise<void> {
  const user = await owner.commitAs(U.layla.id, DEMO.org, (q) => auditor(q, DEMO.partyUs, role));
  try {
    await does(user);
  } finally {
    await owner.commitAs(null, null, async (q) => {
      await q('delete from invitation where accepted_by = $1', [user]);
      await q('delete from project_member where user_id = $1', [user]);
      await q('delete from person where user_id = $1', [user]);
      await q('delete from membership where user_id = $1', [user]);
      await q('delete from past_member where user_id = $1', [user]);
      await q('delete from app_user where id = $1', [user]);
      await q('delete from auth."user" where id = $1', [user]);
    });
  }
}

describe('a guest who stands on our side all the same', () => {
  const WORK = 'select name, owners from app.my_party_commitments($1)';
  const SAID = 'select confidence, note from commitment_checkin where project_id = $1';

  it('reads nothing of our people’s work: not their pieces, not what they answered, not how sure they are', () =>
    withAuditor('observer', async (user) => {
      const reads = () =>
        app.as(user, DEMO.org, async (q) => ({
          pieces: (await q(WORK, [P])).length,
          checkIns: (await q(SAID, [P])).length,
          sure: (await q("select 1 from app.my_party_commitments($1) c, jsonb_array_elements(c.owners) o where o ->> 'confidence' is not null", [P])).length,
          links: (await q('select * from app.my_party_links($1)', [P])).length,
        }));
      expect(await reads()).toEqual({ pieces: 0, checkIns: 0, sure: 0, links: 0 });
      // The same person, from the party they come from, reads none of it either while they only observe, or sponsor, the project.
      const as = (role: string) => owner.commitAs(null, null, (q) => q('update project_member set party_id = $1, role = $3 where user_id = $2', [DEMO.partyClient, user, role]));
      await as('observer');
      expect(await reads()).toEqual({ pieces: 0, checkIns: 0, sure: 0, links: 0 });
      await as('sponsor');
      expect(await reads()).toMatchObject({ pieces: 0, checkIns: 0, sure: 0 });
      // Whoever represents that party reads its own work and answers.
      await as('client_rep');
      expect(await reads()).toMatchObject({ pieces: 12, checkIns: 1, sure: 1 });
    }));

  it('isn’t brought back there with an archived project, and is by no list offered', () =>
    running(async (q) => {
      const [ours, theirs] = [await auditor(q, DEMO.partyUs), U.salma.id];
      await q('select app.open_archive_writes()');
      await q("update project set phase = 'closing', archived_at = now(), archived_on = '2027-03-10', archived_by = $2 where id = $1", [P, U.layla.id]);
      await q('update project_member set access_ended_at = now() where project_id = $1 and user_id = any ($2)', [P, [ours, theirs]]);
      await q('select app.close_archive_writes()');
      expect(await q('select user_id from app.archived_guests($1)', [P])).toEqual([{ user_id: theirs }]);
      await q("select app.restore_project($1, 'More work came in', $2, null)", [P, [ours, theirs]]);
      expect(await q('select user_id from project_member where project_id = $1 and access_ended_at is not null', [P])).toEqual([{ user_id: ours }]);
    }));

  it('comes back from their own company, as somebody new there, and what they were before stays as it was', () =>
    running(async (q) => {
      const user = await auditor(q, DEMO.partyUs);
      const before = await person(q, DEMO.partyUs, 'An Auditor', 'auditor@outside.example');
      await q('update person set user_id = $1 where id = $2', [user, before]);
      await q('update project_member set person_id = $1 where user_id = $2', [before, user]);
      await q('insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), $1, $2, $3, $4)', [DEMO.org, P, planId('handover'), before]);
      const again = "select app.add_person($1, $2, 'An Auditor', null, 'auditor@outside.example') as id";
      // While they are there they are one person.
      expect(await attempt(q, again, [P, DEMO.partyClient])).toBe('duplicate person');
      await q('update project_member set access_ended_at = now() where user_id = $1', [user]);
      expect(await attempt(q, again, [P, DEMO.partyUs])).toBe('duplicate person');
      const now = (await one(q, again, [P, DEMO.partyClient])).id as string;
      const invitation = await invited(q, 'auditor@outside.example', DEMO.partyClient, 'observer');
      await actAs(q, user, '');
      await q('select app.accept_invitation($1)', [invitation]);
      expect(await q('select person_id, party_id, access_ended_at from project_member where user_id = $1', [user])).toEqual([{ person_id: now, party_id: DEMO.partyClient, access_ended_at: null }]);
      await actAs(q, U.layla.id);
      expect(await q('select id, app.has_account(id) as here from person where id = any ($1) order by id = $2 desc', [[before, now], before])).toEqual([{ id: before, here: false }, { id: now, here: true }]);
      expect(await q('select task_id from task_assignment where person_id = $1', [before])).toEqual([{ task_id: planId('handover') }]);
    }));

  it('comes back as one of ours once an owner or an administrator invites them, with all they had', () =>
    running(async (q) => {
      const user = await auditor(q, DEMO.partyUs, 'team');
      const them = await person(q, DEMO.partyUs, 'An Auditor', 'auditor@outside.example');
      await q('update person set user_id = $1 where id = $2', [user, them]);
      await q('update project_member set person_id = $1, access_ended_at = now() where user_id = $2', [them, user]);
      await actAs(q, U.maha.id);
      const invitation = await invited(q, 'auditor@outside.example', DEMO.partyUs, 'team', 'member');
      await actAs(q, user, '');
      await q('select app.accept_invitation($1)', [invitation]);
      expect(await q('select role from membership where org_id = $1 and user_id = $2', [DEMO.org, user])).toEqual([{ role: 'member' }]);
      expect(await q('select person_id, access_ended_at from project_member where user_id = $1', [user])).toEqual([{ person_id: them, access_ended_at: null }]);
      await actAs(q, U.layla.id);
      expect((await one(q, 'select app.has_account($1) as here', [them])).here).toBe(true);
    }));
});

describe('taking back what was just added', () => {
  it('takes the person and then the company, with the invitation nobody has yet', () =>
    running(async (q) => {
      const vendor = await company(q);
      const zain = await person(q, vendor, 'Zain Haddad', 'zain@nakheel.example');
      await invited(q, 'zain@nakheel.example', vendor);
      expect(await attempt(q, TAKE_BACK_COMPANY, [vendor])).toBe('othersFromThere');
      await q(TAKE_BACK, [zain]);
      await q(TAKE_BACK_COMPANY, [vendor]);
      expect(await q('select 1 from person where id = $1 union all select 1 from party where id = $2 union all select 1 from invitation where email = $3', [zain, vendor, 'zain@nakheel.example'])).toEqual([]);
      expect(await said(q, 'person.take_back')).toEqual([{ actor_user_id: U.layla.id, subject_id: zain, details: { party: vendor } }]);
      expect(await said(q, 'party.take_back')).toEqual([{ actor_user_id: U.layla.id, subject_id: vendor, details: { kind: 'vendor' } }]);
      // The same person and company can be added again.
      expect(await attempt(q, ADD_COMPANY, [P])).toBeNull();
    }));

  it('leaves an invitation that was there before them', () =>
    running(async (q) => {
      const before = await invited(q, 'zain@nakheel.example', DEMO.partyVendor);
      await q("update invitation set created_at = now() - interval '1 hour' where id = $1", [before]);
      await q(TAKE_BACK, [await person(q, DEMO.partyVendor, 'Zain Haddad', 'zain@nakheel.example')]);
      expect(await q('select id from invitation where id = $1 and revoked_at is null', [before])).toHaveLength(1);
    }));

  it('is refused once somebody has the link, or has joined, or has been given anything', () =>
    running(async (q) => {
      const vendor = await company(q);
      const zain = await person(q, vendor, 'Zain Haddad', 'zain@nakheel.example');
      const invitation = await invited(q, 'zain@nakheel.example', vendor);
      await q('update invitation set handed_on = now() where id = $1', [invitation]);
      expect(await attempt(q, TAKE_BACK, [zain])).toBe('linkHandedOn');
      expect(await attempt(q, TAKE_BACK, [DEMO.people.yousef])).toBe('alreadyJoined');

      const nada = await person(q, DEMO.partyUs, 'Nada Aziz');
      const gives: [string, string, unknown[]][] = [
        ['a task', 'insert into task_assignment (id, org_id, project_id, task_id, person_id) values (app.uuidv7(), $1, $2, $3, $4)', [DEMO.org, P, planId('handover'), nada]],
        ['a letter in the matrix', "insert into raci_assignment (id, org_id, project_id, subject_kind, task_id, person_id, letter, state, origin, created_by, confirmed_by, confirmed_at) values (app.uuidv7(), $1, $2, 'task', $3, $4, 'I', 'confirmed', 'manager', app.user_id(), app.user_id(), now())", [DEMO.org, P, planId('handover'), nada]],
        ['a place in a list of people', "insert into register_entry (id, org_id, project_id, kind, title, named_person_ids, status, raised_on, fields, state, origin, confirmed_by, confirmed_at, created_by) values (app.uuidv7(), $1, $2, 'lesson', 'Ask for the approval in writing.', array[$3::uuid], 'open', '2027-02-01', '{\"whatHappened\": \"It waited.\", \"learned\": null, \"nextTime\": \"Ask earlier.\"}', 'confirmed', 'manager', app.user_id(), now(), app.user_id())", [DEMO.org, P, nada]],
        ['a place in what is kept as JSON', "insert into plan_baseline (id, org_id, project_id, saved_by, tasks) values (app.uuidv7(), $1, $2, app.user_id(), jsonb_build_object('one', jsonb_build_object('owners', jsonb_build_array($3::text))))", [DEMO.org, P, nada]],
      ];
      for (const [what, text, params] of gives) {
        await q('savepoint given');
        await q(text, params);
        expect([what, await attempt(q, TAKE_BACK, [nada])]).toEqual([what, 'givenSomething']);
        await q('rollback to savepoint given');
      }
      expect(await attempt(q, TAKE_BACK, [nada])).toBeNull();

      const partner = await company(q, 'Third Company', 'partner');
      await q('update plan_task set owed_to_party_id = $1 where id = $2', [partner, planId('handover')]);
      expect(await attempt(q, TAKE_BACK_COMPANY, [partner])).toBe('companyGiven');
      expect(await attempt(q, TAKE_BACK_COMPANY, [DEMO.partyClient])).toMatch(/stay/);
      expect(await attempt(q, TAKE_BACK_COMPANY, [DEMO.partyUs])).toMatch(/stay/);
    }));

  it('looks wherever the database holds a person or a party: each such table says which project it is', () =>
    owner.as(null, null, async (q) => {
      const without = await q(
        `select distinct t.relname as name from pg_constraint k join pg_class t on t.oid = k.conrelid
         where k.contype = 'f' and k.confrelid in ('person'::regclass, 'party'::regclass)
           and not exists (select 1 from pg_attribute a where a.attrelid = t.oid and a.attname = 'project_id' and not a.attisdropped)`,
      );
      expect(without).toEqual([]);
    }));
});

describe('the page that is open', () => {
  it('hears that somebody came, was corrected or went', async () => {
    const listener = await owner.as(null, null, (q) => q("select tgname, tgrelid::regclass::text as at from pg_trigger where tgname in ('person_notify', 'party_notify', 'project_member_notify') order by 1"));
    expect(listener).toEqual([{ tgname: 'party_notify', at: 'party' }, { tgname: 'person_notify', at: 'person' }, { tgname: 'project_member_notify', at: 'project_member' }]);
  });
});

describe('taking somebody off the project', () => {
  const member = (q: Query, user: string) => q('select role from project_member where project_id = $1 and user_id = $2', [P, user]);
  const joins = async (q: Query, user: string, role: string, name: string) => {
    await q('insert into project_member (id, org_id, project_id, user_id, role, party_id) values (app.uuidv7(), $1, $2, $3, $4, $5)', [DEMO.org, P, user, role, DEMO.partyUs]);
    return (await one(q, 'insert into person (id, org_id, project_id, party_id, name, user_id) values (app.uuidv7(), $1, $2, $3, $4, $5) returning id', [DEMO.org, P, DEMO.partyUs, name, user])).id as string;
  };

  it('ends what whoever has an account reads of it at once, and nothing else of theirs', () =>
    running(async (q) => {
      const has = async () => [(await q('select count(*)::int as n from task_assignment where person_id = $1', [DEMO.people.yousef]))[0]!.n, (await q('select count(*)::int as n from commitment_checkin where person_id = $1', [DEMO.people.yousef]))[0]!.n];
      const before = await has();
      await q(TAKE_OFF, [DEMO.people.yousef]);
      expect(await member(q, U.yousef.id)).toEqual([]);
      expect(await has()).toEqual(before);
      expect(await q('select name from person where id = $1', [DEMO.people.yousef])).toEqual([{ name: 'Yousef Karim' }]);
      expect(await q('select role from membership where org_id = $1 and user_id = $2', [DEMO.org, U.yousef.id])).toEqual([{ role: 'member' }]);
      expect(await said(q, 'person.take_off')).toEqual([{ actor_user_id: U.layla.id, subject_id: DEMO.people.yousef, details: { party: DEMO.partyUs, role: 'team' } }]);
      await actAs(q, U.yousef.id);
      expect((await one(q, 'select app.can_see_project($1) as r', [P])).r).toBe(false);
    }));

  it('takes whoever has no account off altogether while nothing carries their name, with an invitation that was handed on, and says so otherwise', () =>
    running(async (q) => {
      const zain = await person(q, DEMO.partyVendor, 'Zain Haddad', 'zain@nakheel.example');
      const sent = await invited(q, 'zain@nakheel.example', DEMO.partyVendor);
      await q('update invitation set handed_on = now() where id = $1', [sent]);
      // The notice that added them can't undo it any more, and they can be taken off all the same.
      expect(await attempt(q, TAKE_BACK, [zain])).toBe('linkHandedOn');
      await q(TAKE_OFF, [zain]);
      expect(await personRow(q, zain)).toEqual([]);
      expect(await q('select revoked_at is not null as stopped from invitation where id = $1', [sent])).toEqual([{ stopped: true }]);
      expect(await attempt(q, TAKE_OFF, [DEMO.people.dana])).toBe('givenSomething');
      expect(await personRow(q, DEMO.people.dana)).toHaveLength(1);
    }));

  it('leaves it somebody who manages it: nobody takes themselves off, and only a project manager takes another one off', () =>
    running(async (q) => {
      expect(await attempt(q, TAKE_OFF, [DEMO.people.layla])).toBe('notYourself');
      const second = await joins(q, U.noura.id, 'manager', 'Noura');
      await actAs(q, U.hana.id);
      expect(await attempt(q, TAKE_OFF, [DEMO.people.layla])).toMatch(/project manager/);
      expect(await attempt(q, TAKE_OFF, [second])).toMatch(/project manager/);
      await actAs(q, U.layla.id);
      await q(TAKE_OFF, [second]);
      expect(await q("select user_id from project_member where project_id = $1 and role = 'manager'", [P])).toEqual([{ user_id: U.layla.id }]);
      // Who is off it already is nobody's to take off again.
      expect(await attempt(q, TAKE_OFF, [second])).toMatch(/not found/);
    }));

  it('gives the managers back what a sponsor was asked and hasn’t answered, and leaves what they answered', () =>
    running(async (q) => {
      const asked = () => q('select status, asks, asked_at is not null as asked, addressed_to_person_id as of, jsonb_array_length(options) as options, version from decision where id = any ($1) order by status', [ids]);
      const ids = (await q('select id from decision where project_id = $1 and addressed_to_person_id = $2', [P, DEMO.people.omar])).map((r) => r.id as string);
      // He has answered the one he approves, and the other still waits.
      await actAs(q, U.omar.id);
      await q("select app.decide_decision(d.id, d.version, 'approve', null, '{}', null, null, '{}', '2027-03-10') from decision d where d.id = any ($1) and d.asks = 'approve'", [ids]);
      await actAs(q, U.layla.id);
      const before = await asked();
      expect(before.map((r) => [r.status, r.asked])).toEqual([['decided', true], ['open', true]]);
      expect(await attempt(q, 'update decision set addressed_to_person_id = null, asks = null, asked_by = null, asked_at = null where id = any ($1) and status = $2', [ids, 'open'])).toMatch(/stays asked/);
      await q(TAKE_OFF, [DEMO.people.omar]);
      const after = await asked();
      expect(after.filter((r) => r.status === 'decided')).toEqual(before.filter((r) => r.status === 'decided'));
      for (const was of before.filter((r) => r.status === 'open')) expect(after).toContainEqual({ status: 'open', asks: null, asked: false, of: null, options: was.asks === 'decide' ? was.options : 0, version: (was.version as number) + 1 });
    }));
});

describe('one person, one name', () => {
  const ALONG = 'select app.take_my_name_along() as n';
  const named = (q: Query) => q('select id, user_id, name, version from person order by id');
  const rename = (q: Query, user: string, to: string) => q('update app_user set name = $2 where id = $1', [user, to]);
  /** A project like the demo's, for an entry of somebody's on another one. */
  const another = async (q: Query, org: string = DEMO.org) => {
    const [project, party] = [await one(q, 'select app.uuidv7() as id', []), await one(q, 'select app.uuidv7() as id', [])].map((row) => row.id as string);
    await q("insert into project (id, org_id, name, code, starts_on) values ($1, $2, 'Waha app', 'WAP', '2027-01-03')", [project, org]);
    await q("insert into party (id, org_id, project_id, name, kind) values ($1, $2, $3, 'Us', 'internal')", [party, org, project]);
    return { project: project!, party: party! };
  };
  const entry = async (q: Query, at: { project: string; party: string }, user: string, name: string, org: string = DEMO.org) =>
    (await one(q, 'insert into person (id, org_id, project_id, party_id, user_id, name) values (app.uuidv7(), $1, $2, $3, $4, $5) returning id', [org, at.project, at.party, user, name])).id as string;
  const nameOf = async (q: Query, id: string) => (await one(q, 'select name from person where id = $1', [id])).name;

  it('is the account’s, on every project the person is on, whatever a manager had written there, and each project keeps a note of it', () =>
    running(async (q) => {
      const other = await entry(q, await another(q), U.yousef.id, 'Joseph K.');
      const before = await named(q);
      await rename(q, U.yousef.id, 'Yousef K. Karim');
      expect((await q(ALONG))[0]).toEqual({ n: 2 });
      expect(await named(q)).toEqual(before.map((row) => (row.user_id === U.yousef.id ? { ...row, name: 'Yousef K. Karim', version: (row.version as number) + 1 } : row)));
      const notes = await q("select subject_id, details from audit_event where action = 'person.correct' and actor_user_id = $1", [U.yousef.id]);
      expect(new Map(notes.map((note) => [note.subject_id, note.details]))).toEqual(new Map([DEMO.people.yousef, other].map((id) => [id, { changed: ['name'], own: true }])));
      expect((await q(ALONG))[0]).toEqual({ n: 0 });
    }, U.yousef.id));

  it('reaches nobody else’s entry, whoever asks: another member, a guest, or somebody of another organisation', async () => {
    for (const [who, org] of [[U.layla, DEMO.org], [U.omar, DEMO.org], [U.salma, DEMO.org], [OTHER.pm, OTHER.org], [OTHER.pm, DEMO.org]] as const) {
      await owner.as(null, null, async (q) => {
        await rename(q, U.yousef.id, 'Yousef K. Karim');
        await rename(q, who.id, `${who.name} Again`);
        const before = await named(q);
        await actAs(q, who.id, org);
        await q(ALONG);
        const changed = (await named(q)).filter((row, i) => row.name !== before[i]!.name);
        expect(changed.every((row) => row.user_id === who.id && row.name === `${who.name} Again`), who.name).toBe(true);
      });
    }
    await owner.as(null, null, async (q) => void expect(await attempt(q, ALONG)).toMatch(/not signed in/));
  });

  it('leaves an archived project, and an organisation the person has left, as they are', () =>
    running(async (q) => {
      const archived = await another(q);
      const [kept, left] = [await entry(q, archived, U.yousef.id, 'Yousef Karim'), await entry(q, await another(q, OTHER.org), U.yousef.id, 'Yousef Karim', OTHER.org)];
      await q('select app.open_archive_writes()');
      await q("update project set archived_at = now(), archived_on = '2027-03-10', archived_by = $2 where id = $1", [archived.project, U.layla.id]);
      await q('select app.close_archive_writes()');
      await rename(q, U.yousef.id, 'Yousef K. Karim');
      await q(ALONG);
      expect([await nameOf(q, DEMO.people.yousef), await nameOf(q, kept), await nameOf(q, left)]).toEqual(['Yousef K. Karim', 'Yousef Karim', 'Yousef Karim']);
    }, U.yousef.id));
});
