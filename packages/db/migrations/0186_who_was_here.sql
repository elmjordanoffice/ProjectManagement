-- What a person wrote stays under their name once they are gone (docs/delivery-and-agile.md section 4.7, docs/architecture.md
-- section 4).
--
-- A name is read through `app.user_visible`, which knew only the people who are in the organisation or on a project now. Once a
-- member was removed, their name was gone from everything they had written, and a list that reads the name with its row lost the
-- row: a term of the Library, a cost, an acceptance, a saved report. `past_member` keeps who was in the organisation, and who was
-- on which project and for which party, and their name is read from then on by whoever could read it before, and by nobody else.
--
-- It is written as a membership or a project role ends, whatever ends it, and never when it goes with its organisation, its
-- project, its party or the person: the keys below take what was kept then too, so nothing of a deleted project or person is left.
-- Somebody who comes back stays in it, which changes nothing: they are read as a member again.
--
-- And a member can be removed who is on an archived project. It is read-only (migration 0083), which refused the end of their role on
-- it, so whoever had been on one archived project could not be removed from the organisation at all, and kept reading it.
--
-- An archived project's open invitations could not be withdrawn for the same reason, nor accepted, and worked again after a restore.
-- Archiving withdraws them, as it ends the guests' access, and whoever was invited is told so by the link.
--
-- No real organisation exists yet, so nothing is filled in for people removed before this, nor withdrawn for what is archived already.

create table past_member (
  user_id uuid not null references app_user(id) on delete cascade,
  org_id uuid not null references organisation(id) on delete cascade,
  -- Both null: they were in the organisation. Both named: they were on this project, for this party.
  project_id uuid,
  party_id uuid,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, party_id) references party(project_id, id) on delete cascade,
  check ((project_id is null) = (party_id is null)),
  -- Asked by person and organisation, once for each name.
  unique nulls not distinct (user_id, org_id, project_id, party_id)
);
create index past_member_org_idx on past_member(org_id);
create index past_member_party_idx on past_member(project_id, party_id);

-- No policy and no grant, so no role of the app reads or writes it: `app.keep_past_member` writes it and `app.user_visible` reads it.
alter table past_member enable row level security;

create function app.keep_past_member() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_project uuid := (to_jsonb(old) ->> 'project_id')::uuid;
  v_party uuid := (to_jsonb(old) ->> 'party_id')::uuid;
begin
  insert into public.past_member (user_id, org_id, project_id, party_id)
  select u.id, o.id, v_project, v_party
  from public.app_user u, public.organisation o
  where u.id = old.user_id and o.id = old.org_id
    and (v_project is null or exists (select 1 from public.party pa where pa.id = v_party and pa.project_id = v_project)
      and exists (select 1 from public.project pr where pr.id = v_project))
  on conflict do nothing;
  return null;
end $$;
create trigger membership_past after delete on membership for each row execute function app.keep_past_member();
create trigger project_member_past after delete on project_member for each row execute function app.keep_past_member();
revoke execute on function app.keep_past_member() from public;

-- Whose name is read: one's own, that of everyone who is or was in the organisation by its members, and that of everyone who is or
-- was on a project by whoever sees the project and the party. It is asked for each person a list names, so it is written, as
-- migration 0142 has the others, for a connection to keep its plan, and the past is asked only of who isn't here now.
create or replace function app.user_visible(u uuid) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_member boolean;
begin
  if u = app.user_id() then return true; end if;
  v_member := coalesce(app.org_role() in ('owner', 'admin', 'portfolio_lead', 'member'), false);
  if v_member and exists (select 1 from public.membership m where m.org_id = app.org_id() and m.user_id = u) then return true; end if;
  if exists (
    select 1 from public.project_member pm
    where pm.user_id = u and pm.org_id = app.org_id()
      and app.can_see_project(pm.project_id) and app.party_visible(pm.party_id)) then return true; end if;
  return exists (
    select 1 from public.past_member w
    where w.user_id = u and w.org_id = app.org_id()
      and case when w.project_id is null then v_member else app.can_see_project(w.project_id) and app.party_visible(w.party_id) end);
end $$;

-- As migration 0041 has it, with the archive's writes open for the end of the project roles and for nothing else: if that is refused,
-- what opened them is undone with it.
create or replace function app.remove_member(p_user uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  m public.membership := app.member_to_change(p_user);
begin
  perform pg_advisory_xact_lock(hashtextextended(m.org_id::text || 'owners', 0));
  if m.role = 'owner' and not exists (select 1 from public.membership x where x.org_id = m.org_id and x.role = 'owner' and x.user_id <> m.user_id) then
    raise exception 'lastOwner' using errcode = '22023';
  end if;
  perform app.open_archive_writes();
  delete from public.project_member where org_id = m.org_id and user_id = m.user_id;
  perform app.close_archive_writes();
  delete from public.membership where id = m.id;
end $$;

-- As migration 0082 has it, and the project's open invitations are withdrawn in the same act, each with its line in the audit trail as
-- one withdrawn by hand (invitation_audit). A restore doesn't bring them back.
create or replace function app.archive_project(p uuid, p_note text, p_gaps jsonb) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr record;
  v_guests uuid[];
  v_event uuid := app.uuidv7();
  v_today date;
begin
  select * into pr from public.project where id = p and org_id = app.org_id() for update;
  if pr.id is null or not app.can_see_project(p) then raise exception 'project not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(p) then raise exception 'only the project manager archives the project' using errcode = '42501'; end if;
  if pr.archived_at is not null then raise exception 'alreadyArchived' using errcode = '22023'; end if;
  if pr.phase <> 'closing' then raise exception 'notClosing' using errcode = '22023', detail = 'A project is archived from Closing.'; end if;
  if exists (select 1 from jsonb_each_text(coalesce(p_gaps, '{}')) g where g.value::integer > 0) and nullif(btrim(p_note), '') is null then
    raise exception 'reasonNeeded' using errcode = '22023', detail = 'Archiving with gaps keeps a reason.';
  end if;
  v_today := app.project_day(p);
  perform app.open_archive_writes();
  update public.project set archived_at = now(), archived_on = v_today, archived_by = app.user_id(), updated_at = now(), version = version + 1 where id = p;
  with ended as (
    update public.project_member pm set access_ended_at = now()
    where pm.project_id = p and pm.access_ended_at is null
      and (pm.role in ('client_rep', 'vendor_rep') or exists (select 1 from public.membership m where m.org_id = pm.org_id and m.user_id = pm.user_id and m.role = 'guest'))
    returning pm.user_id)
  select coalesce(array_agg(user_id), '{}') into v_guests from ended;
  update public.invitation set revoked_at = now() where project_id = p and accepted_at is null and revoked_at is null and expires_at > now();
  insert into public.project_archive_event (id, org_id, project_id, event, by_user, on_day, note, gaps, guests)
  values (v_event, pr.org_id, p, 'archived', app.user_id(), v_today, nullif(btrim(p_note), ''), coalesce(p_gaps, '{}'), v_guests);
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pr.org_id, p, app.user_id(), 'project.archive', 'project', p, jsonb_build_object('guests', cardinality(v_guests), 'gaps', coalesce(p_gaps, '{}')));
  perform app.close_archive_writes();
  return v_event;
end $$;

-- Whether an invitation was withdrawn, told to the person whose confirmed address it was sent to and to nobody else: to any other
-- reader it is the same as one that never was.
create function app.invitation_withdrawn(p_invitation uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (
    select 1 from public.invitation i
    join public.app_user me on me.id = app.user_id() and me.email_verified and me.email = i.email
    where i.id = p_invitation and i.accepted_at is null and i.revoked_at is not null)
$$;
revoke execute on function app.invitation_withdrawn(uuid) from public;
grant execute on function app.invitation_withdrawn(uuid) to almodeer_app;

-- It holds a project's id, but none of the project's data: who was on it is kept when an archived project's people change too.
insert into archive_guard_exemption (table_name, reason) values
  ('past_member', 'Whose name is still read on what they wrote, and no content of the project.');
