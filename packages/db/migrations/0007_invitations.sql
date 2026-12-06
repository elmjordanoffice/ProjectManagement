-- Invitations and guests, made safe against two mistakes (docs/architecture.md section 4).
--
-- 1. An invitation is listed and accepted only on an email address the sign-in provider confirmed.
--    An invitation goes to an address, so whoever can claim that address unconfirmed (for example
--    through a Microsoft directory whose administrator typed it in) must not inherit it. Better
--    Auth records whether the provider confirmed the address; the sign-in service now passes that
--    through app.register_app_user, and app_user keeps it.
-- 2. Client and vendor representatives who are organisation guests stay guests. Accepting an
--    invitation never raises the organisation role of someone who represents a client or vendor on
--    any project, so a project manager elsewhere in the organisation cannot turn them into a member.
--    Accepting never lowers a role either: a member who accepts a client or vendor invitation stays
--    a member, and point 3 still limits what they see on that project.
-- 3. A representative's view of a project follows their project role, not only their organisation
--    role: whoever represents a client or vendor on a project sees only their own party and ours
--    there, and documents only when shared with their party, whatever their organisation role.

alter table app_user add column email_verified boolean not null default false;

-- People who signed in before this migration keep the confirmation Better Auth already recorded.
update app_user a set email_verified = u.email_verified from auth."user" u where u.id = a.id;

-- Called by the sign-in service (auth role) when Better Auth creates or updates a user.
drop function app.register_app_user(uuid, text, text);
create function app.register_app_user(p_id uuid, p_email text, p_name text, p_email_verified boolean) returns void
language sql security definer set search_path = pg_catalog, public, pg_temp as $$
  insert into public.app_user (id, email, name, email_verified) values (p_id, lower(p_email), p_name, p_email_verified)
  on conflict (id) do update
    set email = excluded.email, name = excluded.name, email_verified = excluded.email_verified, updated_at = now()
$$;

-- For people from outside the organisation, and for anyone representing a client or vendor on this
-- project: the party they represent here.
create or replace function app.guest_party(p uuid) returns uuid
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select pm.party_id
  from public.project_member pm
  where pm.project_id = p and pm.user_id = app.user_id() and pm.org_id = app.org_id()
    and (app.org_role() = 'guest' or pm.role in ('client_rep', 'vendor_rep'))
$$;

-- 'content': may read the text. 'metadata': may see that it exists (organisation-level viewers
-- without a project role). 'none': invisible. Someone who represents a party reads a document only
-- when it is shared with that party.
create or replace function app.document_access(d uuid) returns text
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce((
    select case
      when not app.can_see_project(sd.project_id) then 'none'
      when app.project_role(sd.project_id) is null then 'metadata'
      when app.project_role(sd.project_id) in ('manager', 'co_manager') then 'content'
      when app.guest_party(sd.project_id) is not null then
        case when app.guest_party(sd.project_id) = any (sd.shared_with_parties) then 'content' else 'none' end
      when app.project_role(sd.project_id) = any (sd.shared_with_roles) then 'content'
      else 'none'
    end
    from public.source_document sd where sd.id = d), 'none')
$$;

-- Invitations waiting for the current person, across organisations, once their sign-in has
-- confirmed the address they were sent to.
create or replace function app.my_pending_invitations()
returns table (id uuid, org_id uuid, org_name text, project_id uuid, project_name text,
               org_role org_role, project_role project_role, invited_by_name text, expires_at timestamptz)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select i.id, i.org_id, o.name, i.project_id, p.name, i.org_role, i.project_role, u.name, i.expires_at
  from public.invitation i
  join public.app_user me on me.id = app.user_id() and me.email_verified and me.email = i.email
  join public.organisation o on o.id = i.org_id
  left join public.project p on p.id = i.project_id
  join public.app_user u on u.id = i.invited_by
  where i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
  order by i.created_at
$$;

-- Accepts an invitation addressed to the current person's confirmed email. Returns the organisation.
create or replace function app.accept_invitation(p_invitation uuid) returns uuid
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  inv public.invitation;
  v_email text;
  v_verified boolean;
  v_existing org_role;
  v_party uuid;
  v_person uuid;
  rank constant org_role[] := array['guest', 'member', 'portfolio_lead', 'admin', 'owner']::org_role[];
begin
  if app.user_id() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select email, email_verified into v_email, v_verified from public.app_user where id = app.user_id();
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

revoke execute on all functions in schema app from public;
grant execute on function app.register_app_user(uuid, text, text, boolean) to almodeer_auth;
