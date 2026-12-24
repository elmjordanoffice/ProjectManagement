-- A guest always comes from a named party (docs/prd.md 3.1).
--
-- An invitation without a party puts the person on our own side of the project. For a guest that opened
-- everything our side owes, with owners and progress, because what a guest reads is what their party reads
-- (app.guest_party). The invite sheet always names the party, but the API and this function did not ask for it.
-- So an invitation to a guest names one, and someone who is still a guest once they accept, whatever the
-- invitation asked for, is never put on our side for want of one.

-- Open invitations of that kind stop working; the inviter sends a new one that names the party.
-- One on an archived project, which is read-only, is written under archiving's own grant.
select app.open_archive_writes();
update invitation set revoked_at = now()
where org_role = 'guest' and party_id is null and accepted_at is null and revoked_at is null;
select app.close_archive_writes();

-- Not checked against the invitations already accepted or withdrawn, which nothing changes again.
alter table invitation add constraint invitation_guest_party check (org_role <> 'guest' or party_id is not null) not valid;

create or replace function app.accept_invitation(p_invitation uuid) returns uuid
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  inv public.invitation;
  v_email text;
  v_verified boolean;
  v_existing org_role;
  v_inviter org_role;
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
      -- Our own side is only ever the default for our own people.
      if exists (select 1 from public.membership where org_id = inv.org_id and user_id = app.user_id() and role = 'guest') then
        raise exception 'a guest needs the party they come from' using errcode = '22023';
      end if;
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
