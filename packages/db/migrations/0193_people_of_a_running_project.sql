-- People and companies come onto a project that is running, and what was mistyped is put right.
--
-- New project alone added anybody. Once it was made, a vendor could never come onto it, somebody without an account could
-- never be named, and a name or an address typed wrong on the first day stayed. Now a manager adds a company and a person on
-- Team, corrects them, and takes back what was just added for as long as nothing has been given to them.

-- The managers alone, and one that isn't theirs reads as none.
create function app.person_to_change(p_person uuid) returns public.person
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pe public.person;
begin
  select * into pe from public.person where id = p_person and org_id = app.org_id() for update;
  if pe.id is null or not app.party_visible(pe.party_id) then raise exception 'person not found' using errcode = 'P0002'; end if;
  if not app.manages_project(pe.project_id) then
    raise exception 'only the project''s managers change its people' using errcode = '42501';
  end if;
  return pe;
end $$;

create function app.party_to_change(p_party uuid) returns public.party
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pa public.party;
begin
  select * into pa from public.party where id = p_party and org_id = app.org_id() for update;
  if pa.id is null or not app.party_visible(pa.id) then raise exception 'party not found' using errcode = 'P0002'; end if;
  if not app.manages_project(pa.project_id) then
    raise exception 'only the project''s managers change its parties' using errcode = '42501';
  end if;
  return pa;
end $$;

-- One company, one party: whoever adds or renames one meanwhile waits here and then finds it.
create function app.check_company_name(p_project uuid, p_name text, p_but uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if length(p_name) not between 1 and 200 then raise exception 'invalid party' using errcode = '23514'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_project::text || 'party:' || lower(p_name), 0));
  if exists (select 1 from public.party x where x.project_id = p_project and lower(btrim(x.name)) = lower(p_name) and x.id is distinct from p_but) then
    raise exception 'companyHere' using errcode = '22023';
  end if;
end $$;

-- Another company that takes part: a vendor or a partner. The client is one of the project's own details.
create function app.add_company(p_project uuid, p_name text, p_kind party_kind) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_id uuid := app.uuidv7();
begin
  if not app.can_see_project(p_project) then raise exception 'project not found' using errcode = 'P0002'; end if;
  if not app.manages_project(p_project) then
    raise exception 'only the project''s managers add its parties' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('vendor', 'partner') then raise exception 'invalid party' using errcode = '23514'; end if;
  perform app.check_company_name(p_project, v_name, null);
  insert into public.party (id, org_id, project_id, name, kind) values (v_id, app.org_id(), p_project, v_name, p_kind);
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), app.org_id(), p_project, app.user_id(), 'party.add', 'party', v_id, jsonb_build_object('kind', p_kind));
  return v_id;
end $$;

-- A company's name, on the version the manager saw. The client's is one of the project's details, which are the project
-- manager's alone (app.update_project_details).
create function app.correct_company(p_party uuid, p_version integer, p_name text) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pa public.party := app.party_to_change(p_party);
  v_name text := btrim(coalesce(p_name, ''));
begin
  if pa.kind = 'client' and not app.is_project_manager(pa.project_id) then
    raise exception 'only the project manager changes the project''s details' using errcode = '42501';
  end if;
  if pa.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if v_name = pa.name then return pa.version; end if;
  perform app.check_company_name(pa.project_id, v_name, pa.id);
  update public.party set name = v_name, updated_at = now(), version = version + 1 where id = pa.id returning version into pa.version;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pa.org_id, pa.project_id, app.user_id(), 'party.correct', 'party', pa.id, jsonb_build_object('changed', jsonb_build_array('name')));
  return pa.version;
end $$;

-- An address is one person's. The lock is app.accept_invitation's. Somebody who left a side of the project can come back to it
-- from another one: they are found where they are named now, and what they did before stays under who they were then.
create function app.check_address(p_project uuid, p_party uuid, p_email text, p_but uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if length(p_email) > 254 or p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'invalid person' using errcode = '23514'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_project::text || 'person:' || p_email, 0));
  if exists (select 1 from public.person x where x.project_id = p_project and lower(x.email) = p_email and x.id is distinct from p_but
               and (x.party_id = p_party or x.user_id is null or app.has_account(x.id))) then
    raise exception 'duplicate person' using errcode = '23505';
  end if;
end $$;

-- As migration 0079, with that rule.
create or replace function app.add_person(p_project uuid, p_party uuid, p_name text, p_role_title text, p_email text) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pa public.party;
  v_name text := btrim(coalesce(p_name, ''));
  v_title text := nullif(btrim(coalesce(p_role_title, '')), '');
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_id uuid := app.uuidv7();
begin
  select * into pa from public.party where id = p_party and project_id = p_project and org_id = app.org_id();
  if pa.id is null or not app.can_see_project(p_project) then raise exception 'party not found' using errcode = 'P0002'; end if;
  if not app.manages_project(p_project) then
    raise exception 'only the project''s managers add its people' using errcode = '42501';
  end if;
  if length(v_name) not between 1 and 200 or length(coalesce(v_title, '')) > 200 then raise exception 'invalid person' using errcode = '23514'; end if;
  if v_email is not null then perform app.check_address(p_project, pa.id, v_email, null); end if;
  insert into public.person (id, org_id, project_id, party_id, name, role_title, email)
  values (v_id, pa.org_id, p_project, pa.id, v_name, v_title, v_email);
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pa.org_id, p_project, app.user_id(), 'person.add', 'person', v_id, jsonb_build_object('party', pa.id));
  return v_id;
end $$;

-- An invitation works for one address. Somebody who has another now can't open the one that was sent, and whoever has the
-- old one is not who was meant, so it stops working. Whether there was one.
create function app.withdraw_from(p_project uuid, p_email text) returns boolean
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  update public.invitation set revoked_at = now()
  where project_id = p_project and email = p_email and accepted_at is null and revoked_at is null and expires_at > now();
  return found;
end $$;

-- A person's name, title and address, on the version the manager saw. The name and the address of somebody with an account
-- are their own. `withdrew`: an invitation to the old address has stopped working.
create function app.correct_person(p_person uuid, p_version integer, p_name text, p_role_title text, p_email text)
returns table (row_version integer, withdrew boolean)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pe public.person := app.person_to_change(p_person);
  v_name text := btrim(coalesce(p_name, ''));
  v_title text := nullif(btrim(coalesce(p_role_title, '')), '');
  v_email text := nullif(lower(btrim(coalesce(p_email, ''))), '');
  v_had text := nullif(lower(btrim(coalesce(pe.email, ''))), '');
  v_changed text[] := '{}';
begin
  if pe.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if length(v_name) not between 1 and 200 or length(coalesce(v_title, '')) > 200 then raise exception 'invalid person' using errcode = '23514'; end if;
  if v_name <> pe.name then v_changed := array_append(v_changed, 'name'); end if;
  if v_title is distinct from pe.role_title then v_changed := array_append(v_changed, 'roleTitle'); end if;
  if v_email is distinct from v_had then v_changed := array_append(v_changed, 'email'); end if;
  if cardinality(v_changed) = 0 then return query select pe.version, false; return; end if;
  if pe.user_id is not null and v_changed && array['name', 'email'] then raise exception 'theirOwn' using errcode = '22023'; end if;
  withdrew := false;
  if 'email' = any (v_changed) then
    if v_email is not null then perform app.check_address(pe.project_id, pe.party_id, v_email, pe.id); end if;
    withdrew := v_had is not null and app.withdraw_from(pe.project_id, v_had);
  end if;
  update public.person set name = v_name, role_title = v_title, email = v_email, updated_at = now(), version = version + 1
  where id = pe.id returning version into row_version;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pe.org_id, pe.project_id, app.user_id(), 'person.correct', 'person', pe.id, jsonb_build_object('changed', to_jsonb(v_changed)));
  return next;
end $$;

-- Somebody the project names is invited, by whoever may invite: the address the invitation goes to is theirs from then on,
-- so that accepting it finds them (app.accept_invitation).
create function app.address_person(p_person uuid, p_email text) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pe public.person;
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_had text;
begin
  select * into pe from public.person where id = p_person and org_id = app.org_id() for update;
  if pe.id is null or not app.party_visible(pe.party_id) then raise exception 'person not found' using errcode = 'P0002'; end if;
  if not app.runs_project(pe.project_id) then raise exception 'not allowed to invite them' using errcode = '42501'; end if;
  v_had := nullif(lower(btrim(coalesce(pe.email, ''))), '');
  if v_email is not distinct from v_had then return; end if;
  if pe.user_id is not null then raise exception 'theirOwn' using errcode = '22023'; end if;
  perform app.check_address(pe.project_id, pe.party_id, v_email, pe.id);
  if v_had is not null then perform app.withdraw_from(pe.project_id, v_had); end if;
  update public.person set email = v_email, updated_at = now(), version = version + 1 where id = pe.id;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pe.org_id, pe.project_id, app.user_id(), 'person.correct', 'person', pe.id, jsonb_build_object('changed', jsonb_build_array('email')));
end $$;

-- Whether anything on the project names a person or a party: every column the database holds to it, every list of ids and
-- everything kept as JSON, as the catalogue has them, so that a table added later is looked at too. What only records what
-- was done or read, and the project manager's own prompts about somebody, which go with them, give nobody anything.
create function app.named_anywhere(p_in regclass, p_project uuid, p_id uuid) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  c record;
  v_found boolean;
begin
  for c in
    select t.relname as in_table, format('x.%I = $2', own.attname) as names
    from pg_constraint k
    join pg_class t on t.oid = k.conrelid
    cross join lateral unnest(k.conkey, k.confkey) as at(own, theirs)
    join pg_attribute own on own.attrelid = k.conrelid and own.attnum = at.own
    join pg_attribute theirs on theirs.attrelid = k.confrelid and theirs.attnum = at.theirs
    where k.contype = 'f' and k.confrelid = p_in and theirs.attname = 'id'
    union all
    select t.relname, format(case when a.atttypid = 'uuid[]'::regtype then '$2 = any (x.%I)' else 'strpos(x.%I::text, $2::text) > 0' end, a.attname)
    from pg_class t join pg_attribute a on a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped
    where t.relnamespace = 'public'::regnamespace and t.relkind = 'r' and a.atttypid in ('uuid[]'::regtype, 'jsonb'::regtype)
  loop
    continue when c.in_table in ('audit_event', 'last_seen', 'people_prompt');
    continue when not exists (select 1 from pg_attribute a where a.attrelid = format('public.%I', c.in_table)::regclass and a.attname = 'project_id');
    execute format('select exists (select 1 from public.%I x where x.project_id = $1 and %s)', c.in_table, c.names) into v_found using p_project, p_id;
    if v_found then return true; end if;
  end loop;
  return false;
end $$;

-- Takes back somebody who was just added, with the invitation made for them, as long as they have been given nothing and
-- nobody has the link.
create function app.take_back_person(p_person uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pe public.person := app.person_to_change(p_person);
begin
  if pe.user_id is not null then raise exception 'alreadyJoined' using errcode = '22023'; end if;
  if exists (select 1 from public.invitation i where i.project_id = pe.project_id and i.email = lower(pe.email) and i.created_at >= pe.created_at and i.handed_on is not null) then
    raise exception 'linkHandedOn' using errcode = '22023';
  end if;
  if app.named_anywhere('public.person', pe.project_id, pe.id) then raise exception 'givenSomething' using errcode = '22023'; end if;
  delete from public.invitation i
  where i.project_id = pe.project_id and i.email = lower(pe.email) and i.created_at >= pe.created_at and i.accepted_at is null;
  delete from public.person where id = pe.id;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pe.org_id, pe.project_id, app.user_id(), 'person.take_back', 'person', pe.id, jsonb_build_object('party', pe.party_id));
end $$;

-- And a company that was just added, once nobody comes from it.
create function app.take_back_company(p_party uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pa public.party := app.party_to_change(p_party);
begin
  if pa.kind not in ('vendor', 'partner') then raise exception 'the client and our own side stay' using errcode = '42501'; end if;
  if exists (select 1 from public.person where party_id = pa.id) then raise exception 'othersFromThere' using errcode = '22023'; end if;
  if app.named_anywhere('public.party', pa.project_id, pa.id) then raise exception 'companyGiven' using errcode = '22023'; end if;
  delete from public.party where id = pa.id;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pa.org_id, pa.project_id, app.user_id(), 'party.take_back', 'party', pa.id, jsonb_build_object('kind', pa.kind));
end $$;

-- Whoever has the project open reads its people again when somebody comes onto it, joins, is corrected or goes.
create trigger person_notify after insert or update or delete on person for each row execute function app.notify_plan();
create trigger party_notify after insert or update or delete on party for each row execute function app.notify_plan();

-- Our own side of a project is for our own people ---------------------------------------------------------
--
-- What a guest reads is what their party reads (app.guest_party): its work with owners, days and progress, and its people's
-- check-ins with how sure they are. An invitation that left our side out was refused to a guest (migration 0141), and one
-- that named it was not. A guest who accepted it read all of that of our own people.

-- As migration 0142. A guest never stands for us: one who is on our side by any way stands for nobody, and reads the
-- project's name and our list of people, as every guest does, and nothing of our work.
create or replace function app.guest_party(p uuid) returns uuid
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v uuid;
begin
  select case when pa.kind = 'internal' then '00000000-0000-0000-0000-000000000000' else pa.id end into v
  from public.project_member pm join public.party pa on pa.id = pm.party_id
  where pm.project_id = p and pm.user_id = app.user_id() and pm.org_id = app.org_id() and pm.access_ended_at is null
    and (app.org_role() = 'guest' or pm.role in ('client_rep', 'vendor_rep'));
  return v;
end $$;

-- As migration 0082. Somebody who came back from another side has the account there, and no longer as who they were before.
create or replace function app.has_account(p_person uuid) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  return exists (
    select 1 from public.person pe
    join public.project pr on pr.id = pe.project_id
    join public.project_member pm on pm.project_id = pe.project_id and pm.user_id = pe.user_id and coalesce(pm.person_id, pe.id) = pe.id
    where pe.id = p_person and pe.org_id = app.org_id() and app.can_see_project(pe.project_id)
      and (pm.access_ended_at is null or pr.archived_at is not null));
end $$;

-- As migration 0192, refusing a guest on our side also where the invitation names it.
create or replace function app.accept_invitation(p_invitation uuid) returns uuid
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  inv public.invitation;
  v_email text;
  v_name text;
  v_verified boolean;
  v_existing org_role;
  v_inviter org_role;
  v_party uuid;
  v_person uuid;
  rank constant org_role[] := array['guest', 'member', 'portfolio_lead', 'admin', 'owner']::org_role[];
begin
  if app.user_id() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select email, email_verified, name into v_email, v_verified, v_name from public.app_user where id = app.user_id();
  select * into inv from public.invitation where id = p_invitation for update;
  -- An unconfirmed address reads as no invitation at all, so nothing about it is revealed.
  if inv.id is null or inv.email <> v_email or not coalesce(v_verified, false) then
    raise exception 'invitation not found' using errcode = 'P0002';
  end if;
  if inv.accepted_at is not null or inv.revoked_at is not null or inv.expires_at <= now() then
    raise exception 'invitation no longer valid' using errcode = '22023';
  end if;

  perform set_config('app.org_id', inv.org_id::text, true);

  select role into v_existing from public.membership where org_id = inv.org_id and user_id = app.user_id();
  if v_existing is null then
    insert into public.membership (id, org_id, user_id, role) values (app.uuidv7(), inv.org_id, app.user_id(), inv.org_role);
  elsif array_position(rank, inv.org_role) > array_position(rank, v_existing) then
    -- Client and vendor representatives are guests (docs/prd.md 3.1). Raising one to member would
    -- also widen what they see on the project where they represent the client or vendor.
    if exists (select 1 from public.project_member pm
               where pm.org_id = inv.org_id and pm.user_id = app.user_id() and pm.role in ('client_rep', 'vendor_rep')) then
      raise exception 'a client or vendor representative stays a guest' using errcode = '42501';
    end if;
    -- Only an owner or administrator raises someone's organisation role, as they would in the
    -- members list. Anyone else's invitation adds the person to the project and nothing more.
    select role into v_inviter from public.membership where org_id = inv.org_id and user_id = inv.invited_by;
    if v_inviter in ('owner', 'admin') then
      update public.membership set role = inv.org_role, updated_at = now(), version = version + 1
      where org_id = inv.org_id and user_id = app.user_id();
    end if;
  end if;

  if inv.project_id is not null then
    v_party := inv.party_id;
    if v_party is null then
      select id into v_party from public.party
      where project_id = inv.project_id and kind = 'internal' order by created_at limit 1;
      if v_party is null then raise exception 'project has no internal party' using errcode = '23502'; end if;
    end if;
    -- Our own side is for our own people alone, whether the invitation names it or leaves it out.
    if exists (select 1 from public.party where id = v_party and kind = 'internal')
       and exists (select 1 from public.membership where org_id = inv.org_id and user_id = app.user_id() and role = 'guest') then
      raise exception 'a guest needs the party they come from' using errcode = '22023';
    end if;
    -- As app.add_person locks: whoever adds the same address meanwhile finds this one.
    perform pg_advisory_xact_lock(hashtextextended(inv.project_id::text || 'person:' || v_email, 0));
    select id into v_person from public.person
    where project_id = inv.project_id and party_id = v_party and (user_id = app.user_id() or user_id is null and lower(email) = v_email)
    order by user_id is null, created_at limit 1;
    if v_person is null then
      v_person := app.uuidv7();
      insert into public.person (id, org_id, project_id, party_id, name, email, user_id)
      values (v_person, inv.org_id, inv.project_id, v_party, left(coalesce(nullif(btrim(v_name), ''), v_email), 200), v_email, app.user_id());
    else
      update public.person set user_id = app.user_id(), updated_at = now(), version = version + 1
      where id = v_person and user_id is null;
    end if;
    insert into public.project_member (id, org_id, project_id, user_id, role, party_id, person_id)
    values (app.uuidv7(), inv.org_id, inv.project_id, app.user_id(), inv.project_role, v_party, v_person)
    on conflict (project_id, user_id) do update
      set role = excluded.role, party_id = excluded.party_id,
          person_id = excluded.person_id,
          access_ended_at = null,
          updated_at = now(), version = project_member.version + 1;
  end if;

  update public.invitation set accepted_at = now(), accepted_by = app.user_id() where id = inv.id;
  return inv.org_id;
end $$;

-- As migration 0082. Whom restoring a project may bring back with it: the guests of the parties that they come from.
create or replace function app.archived_guests(p uuid)
returns table (user_id uuid, name text, party_id uuid, party_name text, role project_role)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select pm.user_id, u.name, pm.party_id, pa.name, pm.role
  from public.project_member pm join public.app_user u on u.id = pm.user_id join public.party pa on pa.id = pm.party_id and pa.kind <> 'internal'
  where pm.project_id = p and pm.access_ended_at is not null and app.can_see_project(p)
    and (app.is_project_manager(p) or app.org_role() in ('owner', 'admin'))
  order by u.name
$$;

-- As migration 0190, bringing back none but those.
create or replace function app.restore_project(p uuid, p_note text, p_guests uuid[], p_manager uuid) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr record;
  v_event uuid := app.uuidv7();
  v_back uuid[];
  v_manager uuid;
  v_current uuid;
  v_joins boolean := false;
  v_ours uuid;
  v_person uuid;
  u public.app_user;
begin
  select * into pr from public.project where id = p and org_id = app.org_id() for update;
  if pr.id is null or not app.can_see_project(p) then raise exception 'project not found' using errcode = 'P0002'; end if;
  if app.is_project_manager(p) then
    v_manager := null;
  elsif app.org_role() in ('owner', 'admin') then
    if p_manager is null then raise exception 'managerNeeded' using errcode = '22023', detail = 'An owner or admin names the project manager.'; end if;
    -- Whoever is being removed, or made a guest, at this moment is either gone before they are looked at, or stays until this is done.
    perform 1 from public.membership m where m.org_id = pr.org_id and m.user_id = p_manager for share;
    select r.user_id, r.joins into v_manager, v_joins from app.restore_managers(p) r where r.user_id = p_manager;
    if v_manager is null then
      raise exception 'managerNotOnProject' using errcode = '22023',
        detail = 'The project manager is named from the people on our side of the project, or from the members of the organisation where nobody of our side is left on it.';
    end if;
  else
    raise exception 'only the project manager, an owner or an admin restores a project' using errcode = '42501';
  end if;
  if pr.archived_at is null then raise exception 'notArchived' using errcode = '22023'; end if;
  if nullif(btrim(p_note), '') is null then raise exception 'reasonNeeded' using errcode = '22023'; end if;
  perform app.open_archive_writes();
  update public.project set archived_at = null, archived_on = null, archived_by = null, phase = 'closing', updated_at = now(), version = version + 1 where id = p;
  with back as (
    update public.project_member pm set access_ended_at = null
    where pm.project_id = p and pm.user_id = any (coalesce(p_guests, '{}')) and pm.user_id in (select g.user_id from app.archived_guests(p) g)
    returning pm.user_id)
  select coalesce(array_agg(user_id), '{}') into v_back from back;
  if v_manager is not null then
    select pm.user_id into v_current from public.project_member pm where pm.project_id = p and pm.role = 'manager' limit 1;
    if v_current is distinct from v_manager then
      update public.project_member set role = 'co_manager' where project_id = p and user_id = v_current;
    end if;
    if v_joins then
      select id into v_ours from public.party where project_id = p and kind = 'internal' order by created_at limit 1;
      if v_ours is null then raise exception 'project has no internal party' using errcode = '23502'; end if;
      select * into u from public.app_user where id = v_manager;
      select id into v_person from public.person
      where project_id = p and party_id = v_ours and (user_id = u.id or user_id is null and lower(email) = lower(u.email))
      order by user_id is null, created_at limit 1;
      if v_person is null then
        v_person := app.uuidv7();
        insert into public.person (id, org_id, project_id, party_id, name, email, user_id) values (v_person, pr.org_id, p, v_ours, u.name, u.email, u.id);
      else
        update public.person set user_id = u.id, updated_at = now(), version = version + 1 where id = v_person and user_id is null;
      end if;
      insert into public.project_member (id, org_id, project_id, user_id, role, party_id, person_id)
      values (app.uuidv7(), pr.org_id, p, v_manager, 'manager', v_ours, v_person)
      on conflict (project_id, user_id) do update
        set role = excluded.role, party_id = excluded.party_id, person_id = excluded.person_id, access_ended_at = null,
            updated_at = now(), version = project_member.version + 1;
    elsif v_current is distinct from v_manager then
      update public.project_member set role = 'manager' where project_id = p and user_id = v_manager;
    end if;
  end if;
  insert into public.project_archive_event (id, org_id, project_id, event, by_user, on_day, note, guests, manager_user)
  values (v_event, pr.org_id, p, 'restored', app.user_id(), app.project_day(p), btrim(p_note), v_back, v_manager);
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pr.org_id, p, app.user_id(), 'project.restore', 'project', p,
          jsonb_build_object('guests', cardinality(v_back), 'named_manager', v_manager is not null, 'manager_joined', v_joins));
  perform app.close_archive_writes();
  return v_event;
end $$;

-- What is there already. An archived project is written under archiving's own grant, for this transaction only. Where there
-- is nothing of the kind, nothing is written and nothing said.
select app.open_archive_writes();
do $$
declare
  m record;
  v_withdrawn integer;
  v_ended integer := 0;
  v_left integer := 0;
begin
  -- Open invitations that would do it stop working. One from an owner or an administrator to somebody of their own makes
  -- them a member of the organisation, and is what brings a guest onto our side.
  update public.invitation i set revoked_at = now()
  where i.project_id is not null and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
    and (i.party_id is null or exists (select 1 from public.party pa where pa.id = i.party_id and pa.kind = 'internal'))
    and (i.org_role = 'guest'
         or exists (select 1 from public.membership g join public.app_user u on u.id = g.user_id where g.org_id = i.org_id and g.role = 'guest' and u.email = i.email)
            and not exists (select 1 from public.membership b where b.org_id = i.org_id and b.user_id = i.invited_by and b.role in ('owner', 'admin')));
  get diagnostics v_withdrawn = row_count;

  -- Whoever joined that way has no access any more, as a guest has none to a project that is archived. Who they are, the work
  -- they were given and all that they wrote stay. A project keeps somebody to run it: the last who manages it stays too, and
  -- of several the one who came first. Those who manage it come before those who help them.
  for m in
    select pm.id, pm.org_id, pm.project_id, pm.user_id, pm.role
    from public.project_member pm
    join public.party pa on pa.id = pm.party_id and pa.kind = 'internal'
    join public.membership g on g.org_id = pm.org_id and g.user_id = pm.user_id and g.role = 'guest'
    where pm.access_ended_at is null
    order by pm.project_id, pm.role <> 'manager', pm.created_at desc, pm.id desc
  loop
    if m.role in ('manager', 'co_manager') and not exists (
      select 1 from public.project_member o
      where o.project_id = m.project_id and o.id <> m.id and o.access_ended_at is null
        and (o.role = 'manager' or o.role = 'co_manager' and m.role = 'co_manager')
    ) then
      v_left := v_left + 1;
      raise warning 'A guest of the organisation is the only one who runs this project, on our own side of it, and was left there. An owner or an administrator can make them a member.'
        using detail = jsonb_build_object('project', m.project_id, 'role', m.role)::text;
      continue;
    end if;
    update public.project_member set access_ended_at = now(), updated_at = now(), version = version + 1 where id = m.id;
    insert into public.audit_event (id, org_id, project_id, action, subject_type, subject_id, details)
    values (app.uuidv7(), m.org_id, m.project_id, 'project_member.end_access', 'project_member', m.id, jsonb_build_object(
      'user_id', m.user_id, 'role', m.role,
      'why', 'This person is a guest of the organisation and was put on our own side of the project, where they could read our people''s work and check-ins. A guest comes from their own company, so their access to this project has ended. Their work and everything they wrote stay, with their name. An owner or an administrator can invite them to the project again, which makes them a member of the organisation; or a manager can add them from the company they come from.'));
    v_ended := v_ended + 1;
  end loop;

  if v_withdrawn + v_ended + v_left > 0 then
    raise warning 'Guests of an organisation stood on our own side of a project, or were invited to it. How many lost that access, how many invitations were withdrawn, and how many were left because nobody else runs the project:'
      using detail = jsonb_build_object('ended', v_ended, 'withdrawn', v_withdrawn, 'left', v_left)::text;
  end if;
end $$;
select app.close_archive_writes();

revoke execute on all functions in schema app from public;
grant execute on function
  app.add_company(uuid, text, party_kind),
  app.correct_company(uuid, integer, text),
  app.correct_person(uuid, integer, text, text, text),
  app.address_person(uuid, text),
  app.take_back_person(uuid),
  app.take_back_company(uuid)
  to almodeer_app;
