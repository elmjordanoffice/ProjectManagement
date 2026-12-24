-- What is left waiting on somebody who was removed from the organisation (docs/knowledge-and-archive.md sections 10.5 and 13),
-- from the second reading of the code of 24 December 2026.
--
-- An item of the Library whose keeper had left could be handed on and nothing else: every change of it was refused, because its
-- keeper is no member. And an archived project that nobody of our side was on any more could never be restored: whoever restores
-- it names its manager from the people who are on it.

-- As migration 0088 has it, but whoever keeps an item is looked at only as they come to keep it, so an owner or admin can still
-- say that the item of a keeper who left is right, change it and retire it.
create or replace function app.knowledge_item_row() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if (tg_op = 'INSERT' or new.keeper_id is distinct from old.keeper_id)
     and not exists (select 1 from public.membership m where m.org_id = new.org_id and m.user_id = new.keeper_id and m.role <> 'guest') then
    raise exception 'a keeper is a member of the organisation' using errcode = '23514';
  end if;
  if tg_op = 'INSERT' then
    new.version := 1;
    new.created_at := now();
    new.updated_at := now();
    return new;
  end if;
  if new.kind <> old.kind or new.created_by <> old.created_by or new.created_at <> old.created_at or new.org_id <> old.org_id then
    raise exception 'an item keeps its kind and its author' using errcode = '23514';
  end if;
  if (to_jsonb(new) - 'version' - 'updated_at' - 'updated_by') is distinct from (to_jsonb(old) - 'version' - 'updated_at' - 'updated_by') then
    new.version := old.version + 1;
    new.updated_at := now();
  else
    new.version := old.version;
    new.updated_at := old.updated_at;
  end if;
  return new;
end $$;

-- As migration 0125 has it, but nobody is asked who has left: the ask would stand with no one to meet it. One asked while they
-- were still here stands, and goes to whoever the item is handed on to.
create or replace function app.ask_keeper(p_item uuid, p_on boolean) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  k public.knowledge_item;
begin
  select * into k from public.knowledge_item where id = p_item and org_id = app.org_id() and app.reads_knowledge() for update;
  if k.id is null or k.status <> 'published' then raise exception 'item not found' using errcode = 'P0002'; end if;
  if p_on then
    if k.keeper_id = app.user_id() then raise exception 'invalid' using errcode = '22023'; end if;
    if not exists (select 1 from public.membership m where m.org_id = k.org_id and m.user_id = k.keeper_id and m.role <> 'guest') then
      raise exception 'keeperLeft' using errcode = '22023', detail = 'Whoever kept the item has left the organisation. It is handed on before anybody is asked about it.';
    end if;
    if k.check_asked_at is null then
      update public.knowledge_item set check_asked_by = app.user_id(), check_asked_at = now() where id = k.id;
    end if;
  elsif k.check_asked_at is not null then
    if k.check_asked_by <> app.user_id() and not app.edits_knowledge(k.id) then raise exception 'only the asker or those who change the item' using errcode = '42501'; end if;
    update public.knowledge_item set check_asked_by = null, check_asked_at = null where id = k.id;
  end if;
end $$;

-- Whom an owner or admin may name to manage an archived project as they restore it: the people of our side who are still on it,
-- the manager first. Where nobody of our side is, every member of the organisation who is no guest and wasn't on it for another
-- party, themselves among them; whoever is named then joins it (`joins`).
create function app.restore_managers(p uuid)
returns table (user_id uuid, name text, role project_role, joins boolean)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with members as (
    select m.user_id, u.name, pm.role, pm.access_ended_at
    from public.project pr
    join public.membership m on m.org_id = pr.org_id and m.role <> 'guest'
    join public.app_user u on u.id = m.user_id
    left join public.project_member pm on pm.project_id = pr.id and pm.user_id = m.user_id
    where pr.id = p and pr.org_id = app.org_id() and app.can_see_project(p) and app.org_role() in ('owner', 'admin')
      and (pm.role is null or pm.role not in ('client_rep', 'vendor_rep'))),
  still as (select s.user_id from members s where s.role is not null and s.access_ended_at is null)
  select s.user_id, s.name, s.role, not exists (select 1 from still)
  from members s
  where s.user_id in (select t.user_id from still t) or not exists (select 1 from still)
  order by s.role is not distinct from 'manager' desc, s.name, s.user_id
$$;
revoke all on function app.restore_managers(uuid) from public;
grant execute on function app.restore_managers(uuid) to almodeer_app;

-- As migration 0082 has it, and where nobody of our side is left on the project, whoever is named joins it as its manager in the
-- same act: on our side, as one of its people, with a line of their own in the audit trail (project_member_audit).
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
    where pm.project_id = p and pm.access_ended_at is not null and pm.user_id = any (coalesce(p_guests, '{}'))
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
