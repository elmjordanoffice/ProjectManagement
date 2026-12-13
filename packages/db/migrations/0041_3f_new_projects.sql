-- Step 3f-a, first part: who may create a project, the organisation's members, and project templates
-- (docs/delivery-and-agile.md sections 4, 19, 20 and 21; docs/architecture.md sections 3.14 and 4.1).
-- Migration 0042 adds the backlog, sprints and releases; 0043 creating a project, choosing how its work
-- runs and saving a template, which need both; 0044 the stand-up, the review and the retrospective;
-- 0045 how agile work joins the status, readiness, "Since you last looked", reports, Deputy and the
-- audit trail.
--
-- Who may do what (enforced here and tested in test/agile.test.ts):
--   create a project:                  owners and admins always; members and portfolio leads while the
--                                      organisation lets every member, or lists them; guests never
--   the organisation's name and who
--     may create projects:             owners and admins
--   members' roles, removing a member: owners and admins; an owner's role and an owner's membership
--                                      only by another owner; the organisation keeps an owner
--   "May create projects":             owners and admins
--   project templates:                 owners and admins save, read and retire them; whoever may create
--                                      a project lists the active ones by name, line and approach only
-- A template is a frozen copy of a project's structure: names, levels, kinds, durations, phases that
-- run in sprints with their planned sprints, links by row with their type and lag, and how the work
-- runs. Never a person, date, deadline, progress, note, comment, story, bug, entry or contract text
-- (project_template_outline_shape).

-- Who may create projects: every member (the default), or only the members listed (decision E43).
alter table organisation
  add column project_creation text not null default 'members' check (project_creation in ('members', 'listed'));

-- Whether a member may create projects while the organisation lists them.
alter table membership add column may_create_projects boolean not null default false;

-- Who created the project and from which template (a built-in template's key, or a project_template's
-- id), and when the project manager chose how its work runs. Until then the project reads as Step by
-- step, whatever its approach column holds (decision E45).
alter table project
  add column created_by uuid references app_user(id) on delete set null,
  add column created_from text check (created_from ~ '^([a-z][a-z_]{0,39}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$'),
  add column approach_chosen_at timestamptz,
  add column approach_chosen_by uuid references app_user(id) on delete set null,
  add constraint project_approach_chosen check (approach_chosen_by is null or approach_chosen_at is not null);

-- A list of short lines, such as the definition of done or an item's acceptance criteria: a JSON array
-- of at most `n` strings, each 1 to `len` characters once trimmed.
create function app.valid_lines(j jsonb, n integer, len integer) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select jsonb_typeof(j) = 'array' and jsonb_array_length(j) <= n
    and not exists (select 1 from jsonb_array_elements(j) x
                    where jsonb_typeof(x) <> 'string' or length(btrim(x #>> '{}')) not between 1 and len)
$$;

-- A template's outline: rows in outline order, each with only a name, its level (0 for a top-level row,
-- at most one deeper than the row before), its kind (a task or an epic: stories and bugs are never
-- copied), its duration in working days and, for a phase that runs in sprints, its planned sprints;
-- and links between rows by their index, with only the link's type and its lag, in working days or as
-- a share of the first row's duration.
create function app.valid_template_outline(o jsonb, l jsonb) returns boolean
language plpgsql immutable set search_path = pg_catalog, public, pg_temp as $$
declare
  r jsonb;
  v_level integer := -1;
  v_n integer;
begin
  if jsonb_typeof(o) <> 'array' or jsonb_array_length(o) > 2000 or jsonb_typeof(l) <> 'array' or jsonb_array_length(l) > 5000 then
    return false;
  end if;
  v_n := jsonb_array_length(o);
  for r in select x from jsonb_array_elements(o) x loop
    if jsonb_typeof(r) <> 'object'
       or exists (select 1 from jsonb_object_keys(r) k where k not in ('name', 'level', 'kind', 'duration', 'sprints'))
       or jsonb_typeof(r->'name') is distinct from 'string' or length(btrim(r->>'name')) not between 1 and 300
       or jsonb_typeof(r->'level') is distinct from 'number' or (r->>'level') !~ '^\d{1,2}$' or (r->>'level')::integer > v_level + 1
       or coalesce(r->>'kind', '') not in ('task', 'epic')
       or jsonb_typeof(r->'duration') is distinct from 'number' or (r->>'duration') !~ '^\d{1,4}$' or (r->>'duration')::integer > 3650
       or (r ? 'sprints' and (jsonb_typeof(r->'sprints') <> 'number' or (r->>'sprints') !~ '^\d{1,2}$'
                              or (r->>'sprints')::integer not between 1 and 52 or (r->>'level')::integer <> 0 or r->>'kind' <> 'task')) then
      return false;
    end if;
    v_level := (r->>'level')::integer;
  end loop;
  for r in select x from jsonb_array_elements(l) x loop
    if jsonb_typeof(r) <> 'object'
       or exists (select 1 from jsonb_object_keys(r) k where k not in ('from', 'to', 'type', 'lag', 'unit'))
       or jsonb_typeof(r->'from') is distinct from 'number' or (r->>'from') !~ '^\d{1,4}$' or (r->>'from')::integer >= v_n
       or jsonb_typeof(r->'to') is distinct from 'number' or (r->>'to') !~ '^\d{1,4}$' or (r->>'to')::integer >= v_n
       or r->>'from' = r->>'to'
       or coalesce(r->>'type', '') not in ('FS', 'SS', 'FF', 'SF')
       or coalesce(r->>'unit', '') not in ('d', '%')
       or jsonb_typeof(r->'lag') is distinct from 'number' or (r->>'lag') !~ '^-?\d{1,4}$'
       or abs((r->>'lag')::integer) > (case when r->>'unit' = '%' then 1000 else 3650 end) then
      return false;
    end if;
  end loop;
  return true;
end $$;

-- How the work runs, as a template carries it: the cadence, the sprint length, points or items, the
-- board's columns (each a preset or a name, a category and a limit) and the definition of done.
create function app.valid_template_setup(s jsonb) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select s is null or (
    jsonb_typeof(s) = 'object'
    and not exists (select 1 from jsonb_object_keys(s) k where k not in ('cadence', 'sprintWeeks', 'estimates', 'columns', 'definitionOfDone'))
    and coalesce(s->>'cadence', '') = 'sprints'
    and jsonb_typeof(s->'sprintWeeks') = 'number' and coalesce(s->>'sprintWeeks', '') in ('1', '2', '3', '4')
    and coalesce(s->>'estimates', '') in ('points', 'items')
    and app.valid_lines(coalesce(s->'definitionOfDone', 'null'), 12, 200)
    and jsonb_typeof(s->'columns') = 'array' and jsonb_array_length(s->'columns') between 2 and 8
    and not exists (
      select 1 from jsonb_array_elements(s->'columns') c
      where jsonb_typeof(c) <> 'object'
         or exists (select 1 from jsonb_object_keys(c) k where k not in ('name', 'preset', 'category', 'limit'))
         or coalesce(c->>'category', '') not in ('not_started', 'in_progress', 'done')
         or (c ? 'name' and (jsonb_typeof(c->'name') <> 'string' or length(btrim(c->>'name')) not between 1 and 40))
         or (c ? 'preset' and coalesce(c->>'preset', '') not in ('to_do', 'in_progress', 'in_review', 'done'))
         or not (c ? 'name' or c ? 'preset')
         or (c ? 'limit' and (jsonb_typeof(c->'limit') <> 'number' or (c->>'limit') !~ '^\d{1,2}$' or (c->>'limit')::integer < 1))))
$$;

-- An organisation's own project template (docs/delivery-and-agile.md section 4.3): a frozen copy of a
-- project's structure, saved by an owner or admin. It never changes after it is saved, except to be
-- retired, and the project it came from is kept only as a link that goes when the project does.
create table project_template (
  id uuid primary key,
  org_id uuid not null references organisation(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 80),
  line text check (line is null or length(btrim(line)) between 1 and 300),
  approach delivery_approach not null,
  setup jsonb check (app.valid_template_setup(setup)),
  outline jsonb not null default '[]',
  links jsonb not null default '[]',
  made_from uuid,
  made_by uuid not null references app_user(id),
  made_at timestamptz not null default now(),
  status text not null default 'active' check (status in ('active', 'retired')),
  retired_by uuid references app_user(id),
  retired_at timestamptz,
  foreign key (org_id, made_from) references project(org_id, id) on delete set null (made_from),
  unique (org_id, id),
  constraint project_template_outline_shape check (app.valid_template_outline(outline, links)),
  check ((setup is null) = (approach = 'predictive')),
  check ((status = 'retired') = (retired_at is not null) and (retired_by is null or retired_at is not null))
);
create index project_template_org_idx on project_template(org_id, status);

-- A template never changes after it is saved: only its retiring is recorded.
create function app.freeze_project_template() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if (to_jsonb(new) - 'status' - 'retired_by' - 'retired_at' - 'made_from') is distinct from (to_jsonb(old) - 'status' - 'retired_by' - 'retired_at' - 'made_from')
     or (old.status = 'retired' and new.status <> 'retired') then
    raise exception 'a project template stays as it was saved' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger project_template_freeze before update on project_template for each row execute function app.freeze_project_template();

-- Whether the current person may create a project in their organisation (decision E43): owners and
-- admins always; members and portfolio leads while the organisation lets every member, or lists them;
-- guests never, whatever their project roles.
create function app.can_create_project() returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce((
    select m.role in ('owner', 'admin')
        or (m.role in ('member', 'portfolio_lead') and (o.project_creation = 'members' or m.may_create_projects))
    from public.membership m join public.organisation o on o.id = m.org_id
    where m.org_id = app.org_id() and m.user_id = app.user_id()), false)
$$;

-- Organisation → Settings: its name and who may create projects, for owners and admins, against the
-- organisation's row version. Returns the new version.
create function app.set_organisation_settings(p_name text, p_project_creation text, p_version integer) returns integer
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
  update public.organisation set name = v_name, project_creation = p_project_creation, updated_at = now(), version = version + 1
  where id = o.id returning version into v_version;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), o.id, null, app.user_id(), 'organisation.settings', 'organisation', o.id,
    jsonb_build_object('changed', to_jsonb(v_changed), 'project_creation', p_project_creation));
  return v_version;
end $$;

-- The membership another person holds in the current organisation, locked, for the member functions:
-- found only by its owners and admins; an owner's only by another owner.
create function app.member_to_change(p_user uuid) returns public.membership
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  m public.membership;
begin
  if app.org_role() is distinct from 'owner' and app.org_role() is distinct from 'admin' then
    raise exception 'only the organisation''s owners and admins change its members' using errcode = '42501';
  end if;
  select * into m from public.membership where org_id = app.org_id() and user_id = p_user for update;
  if m.id is null then raise exception 'member not found' using errcode = 'P0002'; end if;
  if m.role = 'owner' and app.org_role() <> 'owner' then
    raise exception 'only an owner changes another owner' using errcode = '42501';
  end if;
  return m;
end $$;

-- Organisation → Members changes a member's organisation role. A guest represents a party on the
-- projects they were invited to, so neither becoming a guest nor stopping being one is a change of
-- role: guests are invited per project. Only an owner makes someone an owner, and the organisation
-- keeps at least one owner. Returns the membership's new version.
create function app.set_member_role(p_user uuid, p_role org_role) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  m public.membership := app.member_to_change(p_user);
  v_version integer;
begin
  if p_role is null or p_role = 'guest' or m.role = 'guest' then
    raise exception 'guestRole' using errcode = '22023';
  end if;
  if p_role = 'owner' and app.org_role() <> 'owner' then
    raise exception 'only an owner makes someone an owner' using errcode = '42501';
  end if;
  if p_role = m.role then return m.version; end if;
  perform pg_advisory_xact_lock(hashtextextended(m.org_id::text || 'owners', 0));
  if m.role = 'owner' and not exists (select 1 from public.membership x where x.org_id = m.org_id and x.role = 'owner' and x.user_id <> m.user_id) then
    raise exception 'lastOwner' using errcode = '22023';
  end if;
  update public.membership set role = p_role, updated_at = now(), version = version + 1
  where id = m.id returning version into v_version;
  return v_version;
end $$;

-- Organisation → Members removes a member: their membership and every project role they hold in the
-- organisation end. What they wrote stays, under their name. The organisation keeps an owner.
create function app.remove_member(p_user uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  m public.membership := app.member_to_change(p_user);
begin
  perform pg_advisory_xact_lock(hashtextextended(m.org_id::text || 'owners', 0));
  if m.role = 'owner' and not exists (select 1 from public.membership x where x.org_id = m.org_id and x.role = 'owner' and x.user_id <> m.user_id) then
    raise exception 'lastOwner' using errcode = '22023';
  end if;
  delete from public.project_member where org_id = m.org_id and user_id = m.user_id;
  delete from public.membership where id = m.id;
end $$;

-- "May create projects", for a member or portfolio lead, read while the organisation lists them.
-- Returns the membership's new version.
create function app.set_may_create(p_user uuid, p_on boolean) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  m public.membership := app.member_to_change(p_user);
  v_version integer;
begin
  if p_on is null then raise exception 'the setting is required' using errcode = '23502'; end if;
  if m.role not in ('member', 'portfolio_lead') then raise exception 'notListable' using errcode = '22023'; end if;
  if m.may_create_projects = p_on then return m.version; end if;
  update public.membership set may_create_projects = p_on, updated_at = now(), version = version + 1
  where id = m.id returning version into v_version;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), m.org_id, null, app.user_id(), 'membership.may_create', 'membership', m.id,
    jsonb_build_object('user_id', m.user_id, 'on', p_on));
  return v_version;
end $$;

-- The organisation's active project templates, by name, line and approach only, for whoever may create
-- a project. The outline is read only inside app.create_project.
create function app.project_templates()
returns table (id uuid, name text, line text, approach delivery_approach, made_at timestamptz)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select t.id, t.name, t.line, t.approach, t.made_at
  from public.project_template t
  where t.org_id = app.org_id() and t.status = 'active' and app.can_create_project()
  order by t.name, t.id
$$;

-- An owner or admin retires a template: it is not offered again, and stays for the projects made from it.
create function app.retire_project_template(p_template uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if app.org_role() is distinct from 'owner' and app.org_role() is distinct from 'admin' then
    raise exception 'only the organisation''s owners and admins retire templates' using errcode = '42501';
  end if;
  update public.project_template set status = 'retired', retired_by = app.user_id(), retired_at = now()
  where id = p_template and org_id = app.org_id() and status = 'active';
  if not found then raise exception 'template not found' using errcode = 'P0002'; end if;
end $$;

-- Row-level security. Templates are read whole by the organisation's owners and admins; anyone else
-- who may create a project lists them through app.project_templates(). Templates are written only by
-- app.save_project_template (migration 0043) and app.retire_project_template.
alter table project_template enable row level security;
create policy project_template_select on project_template for select using (
  org_id = app.org_id() and app.org_role() in ('owner', 'admin'));

-- Privileges.
revoke execute on all functions in schema app from public;
grant execute on function
  app.valid_lines(jsonb, integer, integer),
  app.valid_template_outline(jsonb, jsonb),
  app.valid_template_setup(jsonb),
  app.can_create_project(),
  app.set_organisation_settings(text, text, integer),
  app.set_member_role(uuid, org_role),
  app.remove_member(uuid),
  app.set_may_create(uuid, boolean),
  app.project_templates(),
  app.retire_project_template(uuid)
  to almodeer_app;
grant select on project_template to almodeer_app;
