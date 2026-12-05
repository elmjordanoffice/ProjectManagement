-- Tenant isolation and access rules, enforced by PostgreSQL row-level security.
-- The app connects as almodeer_app (no BYPASSRLS). Each request runs in a transaction that sets
-- app.user_id and app.org_id with set_config(..., true). Every policy below reads those settings.
-- Helper functions are SECURITY DEFINER (owned by the migration role) so policies can consult
-- memberships without recursing into their own policies.

-- UUIDv7 for rows created inside the database (functions and triggers).
create function app.uuidv7() returns uuid language sql volatile as $$
  select encode(
    set_bit(set_bit(
      overlay(uuid_send(gen_random_uuid())
              placing substring(int8send((extract(epoch from clock_timestamp()) * 1000)::bigint) from 3)
              from 1 for 6),
      52, 1), 53, 1), 'hex')::uuid
$$;

create function app.user_id() returns uuid language sql stable as $$
  select nullif(current_setting('app.user_id', true), '')::uuid
$$;

create function app.org_id() returns uuid language sql stable as $$
  select nullif(current_setting('app.org_id', true), '')::uuid
$$;

create function app.org_role() returns org_role
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select m.role from public.membership m where m.org_id = app.org_id() and m.user_id = app.user_id()
$$;

create function app.my_org_ids() returns setof uuid
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select m.org_id from public.membership m where m.user_id = app.user_id()
$$;

-- The current person's role on a project, only while they are still a member of its organisation.
create function app.project_role(p uuid) returns project_role
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select pm.role
  from public.project_member pm
  join public.membership m on m.org_id = pm.org_id and m.user_id = pm.user_id
  where pm.project_id = p and pm.user_id = app.user_id() and pm.org_id = app.org_id()
$$;

-- For people from outside the organisation: the party they represent on this project.
create function app.guest_party(p uuid) returns uuid
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select pm.party_id
  from public.project_member pm
  where pm.project_id = p and pm.user_id = app.user_id() and pm.org_id = app.org_id()
    and app.org_role() = 'guest'
$$;

create function app.can_see_project(p uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(
    exists (select 1 from public.project pr where pr.id = p and pr.org_id = app.org_id())
    and (app.org_role() in ('owner', 'admin', 'portfolio_lead') or app.project_role(p) is not null),
    false)
$$;

create function app.runs_project(p uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(
    app.can_see_project(p)
    and (app.project_role(p) in ('manager', 'co_manager') or app.org_role() in ('owner', 'admin')),
    false)
$$;

-- Guests see their own party and our side (internal, sponsor), never another outside party.
create function app.party_visible(party uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce((
    select app.can_see_project(pa.project_id)
       and (app.guest_party(pa.project_id) is null
            or pa.id = app.guest_party(pa.project_id)
            or pa.kind in ('internal', 'sponsor'))
    from public.party pa where pa.id = party), false)
$$;

-- 'content': may read the text. 'metadata': may see that it exists (organisation-level viewers
-- without a project role). 'none': invisible.
create function app.document_access(d uuid) returns text
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce((
    select case
      when not app.can_see_project(sd.project_id) then 'none'
      when app.project_role(sd.project_id) is null then 'metadata'
      when app.project_role(sd.project_id) in ('manager', 'co_manager') then 'content'
      when app.org_role() = 'guest' then
        case when app.guest_party(sd.project_id) = any (sd.shared_with_parties) then 'content' else 'none' end
      when app.project_role(sd.project_id) = any (sd.shared_with_roles) then 'content'
      else 'none'
    end
    from public.source_document sd where sd.id = d), 'none')
$$;

create function app.user_visible(u uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select u = app.user_id()
    or (app.org_role() in ('owner', 'admin', 'portfolio_lead', 'member')
        and exists (select 1 from public.membership m where m.org_id = app.org_id() and m.user_id = u))
    or exists (
      select 1 from public.project_member pm
      where pm.user_id = u and pm.org_id = app.org_id()
        and app.can_see_project(pm.project_id) and app.party_visible(pm.party_id))
$$;

-- Row-level security on every tenant table.
alter table app_user enable row level security;
alter table organisation enable row level security;
alter table membership enable row level security;
alter table project enable row level security;
alter table party enable row level security;
alter table person enable row level security;
alter table project_member enable row level security;
alter table invitation enable row level security;
alter table source_document enable row level security;
alter table document_text enable row level security;
alter table passage enable row level security;
alter table audit_event enable row level security;

create policy app_user_select on app_user for select using (app.user_visible(id));
create policy app_user_update on app_user for update using (id = app.user_id()) with check (id = app.user_id());

create policy organisation_select on organisation for select using (id in (select app.my_org_ids()));

create policy membership_select on membership for select using (
  user_id = app.user_id()
  or (org_id = app.org_id() and app.org_role() in ('owner', 'admin', 'portfolio_lead', 'member')));

create policy project_select on project for select using (org_id = app.org_id() and app.can_see_project(id));

create policy party_select on party for select using (org_id = app.org_id() and app.party_visible(id));

create policy person_select on person for select using (org_id = app.org_id() and app.party_visible(party_id));

create policy project_member_select on project_member for select using (
  org_id = app.org_id() and app.party_visible(party_id));

create policy invitation_select on invitation for select using (
  org_id = app.org_id()
  and (app.org_role() in ('owner', 'admin') or (project_id is not null and app.runs_project(project_id))));

create policy invitation_insert on invitation for insert with check (
  org_id = app.org_id()
  and invited_by = app.user_id()
  and accepted_at is null and revoked_at is null and accepted_by is null
  and expires_at > now()
  and (party_id is null or app.party_visible(party_id))
  and (
    app.org_role() in ('owner', 'admin')
    or (project_id is not null
        and app.runs_project(project_id)
        and org_role in ('member', 'guest')
        and (project_role <> 'manager' or app.project_role(project_id) = 'manager'))));

create policy invitation_revoke on invitation for update using (
  org_id = app.org_id()
  and accepted_at is null
  and (app.org_role() in ('owner', 'admin') or (project_id is not null and app.runs_project(project_id))))
  with check (org_id = app.org_id() and accepted_at is null);

create policy source_document_select on source_document for select using (
  org_id = app.org_id() and app.document_access(id) in ('metadata', 'content'));

create policy document_text_select on document_text for select using (
  org_id = app.org_id() and app.document_access(document_id) = 'content');

create policy passage_select on passage for select using (
  org_id = app.org_id() and app.document_access(document_id) = 'content');

create policy audit_event_select on audit_event for select using (
  (org_id = app.org_id() and app.org_role() in ('owner', 'admin'))
  or (org_id is null and actor_user_id = app.user_id()));

-- Audit trail, written by triggers so no code path can skip it.
create function app.audit_row() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  rec record;
  action text;
  details jsonb := '{}';
  v_project uuid;
begin
  if tg_op = 'DELETE' then rec := old; else rec := new; end if;
  action := tg_table_name || '.' || lower(tg_op);
  if tg_table_name = 'membership' then
    details := jsonb_build_object('user_id', rec.user_id, 'role', rec.role);
    if tg_op = 'UPDATE' then details := details || jsonb_build_object('previous_role', old.role); end if;
  elsif tg_table_name = 'project_member' then
    v_project := rec.project_id;
    details := jsonb_build_object('user_id', rec.user_id, 'role', rec.role);
  elsif tg_table_name = 'invitation' then
    v_project := rec.project_id;
    details := jsonb_build_object('org_role', rec.org_role, 'project_role', rec.project_role);
    if tg_op = 'UPDATE' and new.revoked_at is not null and old.revoked_at is null then action := 'invitation.revoke'; end if;
    if tg_op = 'UPDATE' and new.accepted_at is not null and old.accepted_at is null then action := 'invitation.accept'; end if;
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), rec.org_id, v_project, app.user_id(), action, tg_table_name, rec.id, details);
  return null;
end $$;

create trigger membership_audit after insert or update or delete on membership
  for each row execute function app.audit_row();
create trigger project_member_audit after insert or update or delete on project_member
  for each row execute function app.audit_row();
create trigger invitation_audit after insert or update on invitation
  for each row execute function app.audit_row();

-- Operations that cross the row-level rules on purpose, each with its own checks.

-- Creates an organisation with the current person as its owner.
create function app.create_organisation(p_name text, p_kind org_kind) returns uuid
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_org uuid := app.uuidv7();
begin
  if app.user_id() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  insert into public.organisation (id, name, kind) values (v_org, p_name, p_kind);
  insert into public.membership (id, org_id, user_id, role) values (app.uuidv7(), v_org, app.user_id(), 'owner');
  return v_org;
end $$;

-- Invitations waiting for the current person, across organisations.
create function app.my_pending_invitations()
returns table (id uuid, org_id uuid, org_name text, project_id uuid, project_name text,
               org_role org_role, project_role project_role, invited_by_name text, expires_at timestamptz)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select i.id, i.org_id, o.name, i.project_id, p.name, i.org_role, i.project_role, u.name, i.expires_at
  from public.invitation i
  join public.organisation o on o.id = i.org_id
  left join public.project p on p.id = i.project_id
  join public.app_user u on u.id = i.invited_by
  where i.email = (select email from public.app_user where id = app.user_id())
    and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
  order by i.created_at
$$;

-- Accepts an invitation addressed to the current person's verified email. Returns the organisation.
create function app.accept_invitation(p_invitation uuid) returns uuid
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  inv public.invitation;
  v_email text;
  v_existing org_role;
  v_party uuid;
  v_person uuid;
  rank constant org_role[] := array['guest', 'member', 'portfolio_lead', 'admin', 'owner']::org_role[];
begin
  if app.user_id() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select email into v_email from public.app_user where id = app.user_id();
  select * into inv from public.invitation where id = p_invitation for update;
  if inv.id is null or inv.email <> v_email then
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
    update public.membership set role = inv.org_role, updated_at = now(), version = version + 1
    where org_id = inv.org_id and user_id = app.user_id();
  end if;

  if inv.project_id is not null then
    v_party := inv.party_id;
    if v_party is null then
      select id into v_party from public.party
      where project_id = inv.project_id and kind = 'internal' order by created_at limit 1;
      if v_party is null then raise exception 'project has no internal party' using errcode = '23502'; end if;
    end if;
    select id into v_person from public.person
    where project_id = inv.project_id and party_id = v_party and lower(email) = v_email
    order by created_at limit 1;
    if v_person is not null then
      update public.person set user_id = app.user_id(), updated_at = now(), version = version + 1
      where id = v_person and user_id is null;
    end if;
    insert into public.project_member (id, org_id, project_id, user_id, role, party_id, person_id)
    values (app.uuidv7(), inv.org_id, inv.project_id, app.user_id(), inv.project_role, v_party, v_person)
    on conflict (project_id, user_id) do update
      set role = excluded.role, party_id = excluded.party_id,
          person_id = coalesce(project_member.person_id, excluded.person_id),
          updated_at = now(), version = project_member.version + 1;
  end if;

  update public.invitation set accepted_at = now(), accepted_by = app.user_id() where id = inv.id;
  return inv.org_id;
end $$;

-- Called by the sign-in service (auth role) when Better Auth creates or updates a user.
create function app.register_app_user(p_id uuid, p_email text, p_name text) returns void
language sql security definer set search_path = pg_catalog, public, pg_temp as $$
  insert into public.app_user (id, email, name) values (p_id, lower(p_email), p_name)
  on conflict (id) do update set email = excluded.email, name = excluded.name, updated_at = now()
$$;

create function app.record_sign_in(p_user uuid) returns void
language sql security definer set search_path = pg_catalog, public, pg_temp as $$
  insert into public.audit_event (id, org_id, actor_user_id, action, subject_type, subject_id)
  values (app.uuidv7(), null, p_user, 'session.create', 'user', p_user)
$$;

-- Privileges. Functions are not executable by PUBLIC; each role gets exactly what it uses.
revoke all on schema app from public;
revoke execute on all functions in schema app from public;

grant usage on schema app to almodeer_app, almodeer_auth;
grant usage on schema auth to almodeer_auth;
grant select, insert, update, delete on all tables in schema auth to almodeer_auth;
grant execute on function app.register_app_user(uuid, text, text), app.record_sign_in(uuid) to almodeer_auth;

grant execute on function
  app.uuidv7(), app.user_id(), app.org_id(), app.org_role(), app.my_org_ids(), app.project_role(uuid),
  app.guest_party(uuid), app.can_see_project(uuid), app.runs_project(uuid), app.party_visible(uuid),
  app.document_access(uuid), app.user_visible(uuid),
  app.create_organisation(text, org_kind), app.my_pending_invitations(), app.accept_invitation(uuid)
  to almodeer_app;

grant select on app_user, organisation, membership, project, party, person, project_member,
  invitation, source_document, document_text, passage, audit_event to almodeer_app;
grant update (locale, appearance, updated_at) on app_user to almodeer_app;
grant insert on invitation to almodeer_app;
grant update (revoked_at) on invitation to almodeer_app;
