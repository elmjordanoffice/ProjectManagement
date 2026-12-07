-- Project settings and account settings (UX pass: UX-59). Additive only.
--
-- Who may do what (enforced here and tested in apps/server/test/settings.test.ts):
--   change the project's details (name, client, dates, approach):  the project manager only
--   change the working days and holidays:                          manager, co-manager (0004, unchanged)
--   change their own name on their account:                        the person themselves
-- Deputy's authority stays at its default, 'suggest' (0001): nothing here changes it.

-- The project's details, as one change. The client is the project's first client party, renamed;
-- a project with no client party gets one when a name is given. Changing the start moves the plan
-- (it starts on that day), so every change tells the servers to refetch the plan, as a calendar
-- change does, and the plan's copy of the project's row version stays current. Returns the
-- project's new row version.
create function app.update_project_details(
  p_project uuid, p_name text, p_client text, p_starts_on date, p_finishes_on date, p_approach delivery_approach, p_row_version integer
) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr record;
  v_client record;
  v_name text := btrim(coalesce(p_name, ''));
  v_client_name text := nullif(btrim(coalesce(p_client, '')), '');
  v_changed text[] := '{}';
  v_version integer;
begin
  select p.id, p.org_id, p.name, p.starts_on, p.finishes_on, p.approach, p.version into pr
  from public.project p where p.id = p_project and p.org_id = app.org_id();
  if pr.id is null or not app.can_see_project(pr.id) then
    raise exception 'project not found' using errcode = 'P0002';
  end if;
  if not app.is_project_manager(pr.id) then
    raise exception 'only the project manager changes the project''s details' using errcode = '42501';
  end if;
  if pr.version <> p_row_version then
    raise exception 'version_conflict' using errcode = '40001';
  end if;
  if length(v_name) not between 1 and 160 or (v_client_name is not null and length(v_client_name) > 200) then
    raise exception 'invalid project details' using errcode = '23514';
  end if;
  if p_starts_on is not null and p_finishes_on is not null and p_finishes_on < p_starts_on then
    raise exception 'the finish is before the start' using errcode = '23514';
  end if;

  select pa.id, pa.name into v_client from public.party pa
  where pa.project_id = pr.id and pa.kind = 'client' order by pa.created_at limit 1;
  -- A client party holds its people and the commitments owed to it, so it is renamed, never removed.
  if v_client.id is not null and v_client_name is null then
    raise exception 'the client needs a name' using errcode = '23514';
  end if;

  if v_name <> pr.name then v_changed := array_append(v_changed, 'name'); end if;
  if p_starts_on is distinct from pr.starts_on then v_changed := array_append(v_changed, 'startsOn'); end if;
  if p_finishes_on is distinct from pr.finishes_on then v_changed := array_append(v_changed, 'finishesOn'); end if;
  if p_approach <> pr.approach then v_changed := array_append(v_changed, 'approach'); end if;
  if v_client_name is distinct from v_client.name then v_changed := array_append(v_changed, 'client'); end if;
  if cardinality(v_changed) = 0 then return pr.version; end if;

  if v_client.id is not null and v_client_name <> v_client.name then
    update public.party set name = v_client_name, updated_at = now(), version = version + 1 where id = v_client.id;
  elsif v_client.id is null and v_client_name is not null then
    insert into public.party (id, org_id, project_id, name, kind) values (app.uuidv7(), pr.org_id, pr.id, v_client_name, 'client');
  end if;

  update public.project
  set name = v_name, starts_on = p_starts_on, finishes_on = p_finishes_on, approach = p_approach, updated_at = now(), version = version + 1
  where id = pr.id
  returning version into v_version;

  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pr.org_id, pr.id, app.user_id(), 'project.details', 'project', pr.id, jsonb_build_object('changed', to_jsonb(v_changed)));
  perform pg_notify('almodeer_plan', json_build_object('org', pr.org_id, 'project', pr.id)::text);
  return v_version;
end $$;

-- A person changes the name their account shows (on their comments, approvals and invitations).
-- The names on each project's team are the project manager's to keep, so they are not touched.
alter table app_user add constraint app_user_name_length check (length(btrim(name)) between 1 and 200) not valid;
grant update (name) on app_user to almodeer_app;

grant execute on function app.update_project_details(uuid, text, text, date, date, delivery_approach, integer) to almodeer_app;
