-- Step 3f-a, sixth part: the people of a new project (docs/delivery-and-agile.md sections 4.2 and 4.5).
-- The New project sheet's third step adds the project's people: our side's and the client's, each by
-- name, with a role title and an email where given. Each is a `person` on their party; one with an
-- email is then invited as now, and becomes a `project_member` once they accept; one with no email
-- and no account stays a person, as the seed's people without accounts are. Until now nothing in the
-- app added a person, so the app role has no insert on `person`; this function is the one way in.
--
-- Who may do what (enforced here and tested in apps/server/test/new-project.test.ts):
--   add a person to a project:  the project's managers, to a party of that project
-- An email is held once per project, so an invitation finds the one person it belongs to.

create function app.add_person(p_project uuid, p_party uuid, p_name text, p_role_title text, p_email text) returns uuid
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
  if length(v_name) not between 1 and 200 or length(coalesce(v_title, '')) > 200
     or (v_email is not null and (length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')) then
    raise exception 'invalid person' using errcode = '23514';
  end if;
  if v_email is not null and exists (select 1 from public.person x where x.project_id = p_project and lower(x.email) = v_email) then
    raise exception 'duplicate person' using errcode = '23505';
  end if;
  insert into public.person (id, org_id, project_id, party_id, name, role_title, email)
  values (v_id, pa.org_id, p_project, pa.id, v_name, v_title, v_email);
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pa.org_id, p_project, app.user_id(), 'person.add', 'person', v_id, jsonb_build_object('party', pa.id));
  return v_id;
end $$;

-- Privileges.
revoke execute on all functions in schema app from public;
grant execute on function app.add_person(uuid, uuid, text, text, text) to almodeer_app;
