-- Someone who signs in alone gets a space of their own, which the app calls "Personal" whatever it is named
-- (docs/prd.md 3.4). On a new copy that space is where the organisation begins: once its owner gives it a
-- name, it is an organisation of that name, and is called so everywhere.
create or replace function app.set_organisation_settings(p_name text, p_project_creation text, p_version integer) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.organisation;
  v_name text := btrim(coalesce(p_name, ''));
  v_changed text[] := '{}';
  v_version integer;
begin
  if app.org_role() is distinct from 'owner' and app.org_role() is distinct from 'admin' then
    raise exception 'only the organisation''s owners and admins change its settings' using errcode = '42501';
  end if;
  select * into o from public.organisation where id = app.org_id() for update;
  if o.id is null then raise exception 'organisation not found' using errcode = 'P0002'; end if;
  if length(v_name) not between 1 and 120 or coalesce(p_project_creation, '') not in ('members', 'listed') then
    raise exception 'invalid organisation settings' using errcode = '23514';
  end if;
  if o.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if v_name <> o.name then v_changed := array_append(v_changed, 'name'); end if;
  if p_project_creation <> o.project_creation then v_changed := array_append(v_changed, 'projectCreation'); end if;
  if cardinality(v_changed) = 0 then return o.version; end if;
  update public.organisation
  set name = v_name, kind = case when 'name' = any (v_changed) then 'company'::public.org_kind else kind end,
      project_creation = p_project_creation, updated_at = now(), version = version + 1
  where id = o.id returning version into v_version;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), o.id, null, app.user_id(), 'organisation.settings', 'organisation', o.id,
    jsonb_build_object('changed', to_jsonb(v_changed), 'project_creation', p_project_creation));
  return v_version;
end $$;
