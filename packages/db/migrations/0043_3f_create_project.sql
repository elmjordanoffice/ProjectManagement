-- Step 3f-a, third part: creating a project, choosing how its work runs, and saving a project as a
-- template (docs/delivery-and-agile.md sections 4.1 to 4.5 and 5; docs/architecture.md section 3.14).
-- Each needs the organisation's setting and templates of migration 0041 and how the work runs of 0042.
--
-- Who may do what (enforced here and tested in test/agile.test.ts):
--   create a project:          whoever app.can_create_project() admits; only an owner or admin names
--                              another member its project manager, and is then not added to it
--   choose how the work runs:  the project manager, until work exists in one approach; moving it on is
--                              a conversion (3f-b), except from Mixed to Sprints once every phase runs
--                              in sprints, which changes the words and nothing else
--   save a project as a
--     template:                owners and admins
-- Creating a project writes, in one transaction, the project, our party, the client's party, the
-- project manager's person and membership, how the work runs with the board's columns when the work
-- runs in sprints, and the template's outline. Invitations and uploads follow as their own requests.

-- Whether work already exists in the project's current approach: a sprint, a release, a backlog item,
-- an epic, a story, a bug or a phase that runs in sprints. Choosing another approach is then a
-- conversion.
create function app.agile_work_exists(p uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (select 1 from public.sprint x where x.project_id = p)
    or exists (select 1 from public.release r where r.project_id = p)
    or exists (select 1 from public.plan_task t where t.project_id = p and (t.kind <> 'task' or t.backlog_rank is not null or t.in_sprints))
$$;

-- Sets how the project's work runs, as the project manager chose it, and keeps how the work runs and
-- the board in step: a project in Sprints or Mixed gets its `agile_setup` row and its board's columns
-- (from the template's settings in `p_setup`, or the defaults of docs/delivery-and-agile.md sections 4.3
-- and 9.1: two-week sprints, points, To do, In progress, In review and Done, and the definition of done
-- given); a project in Step by step has neither. Refused once work exists in the current approach
-- (conversionNeeded), except from Mixed to Sprints once every top-level row that is not a milestone runs
-- in sprints. Records who chose and when. Not for the app: app.choose_approach,
-- app.update_project_details and app.create_project call it, each after its own checks.
create function app.set_approach(p_project uuid, p_approach delivery_approach, p_cadence text, p_setup jsonb) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr public.project;
  v_has boolean;
  v_columns jsonb;
begin
  select * into pr from public.project where id = p_project for update;
  v_has := exists (select 1 from public.agile_setup a where a.project_id = p_project);
  if p_approach is null then raise exception 'the approach is required' using errcode = '23502'; end if;
  if (p_approach <> pr.approach or v_has <> (p_approach <> 'predictive')) and app.agile_work_exists(p_project)
     and not (pr.approach = 'hybrid' and p_approach = 'agile' and v_has and not exists (
       select 1 from public.plan_task t where t.project_id = p_project and t.parent_id is null and not t.in_sprints and t.duration > 0)) then
    raise exception 'conversionNeeded' using errcode = '22023', detail = 'Work already runs in this approach; moving it to another is a conversion.';
  end if;
  if p_approach = 'predictive' then
    delete from public.board_column where project_id = p_project;
    delete from public.agile_setup where project_id = p_project;
  elsif not v_has then
    insert into public.agile_setup (project_id, org_id, cadence, sprint_weeks, estimates, definition_of_done)
    values (p_project, pr.org_id, coalesce(p_cadence, p_setup->>'cadence', 'sprints'), coalesce((p_setup->>'sprintWeeks')::smallint, 2),
      coalesce(p_setup->>'estimates', 'points'), coalesce(p_setup->'definitionOfDone', '[]'));
    v_columns := coalesce(p_setup->'columns', '[{"preset": "to_do", "category": "not_started"}, {"preset": "in_progress", "category": "in_progress"},
      {"preset": "in_review", "category": "in_progress"}, {"preset": "done", "category": "done"}]'::jsonb);
    insert into public.board_column (id, org_id, project_id, position, name, preset, category, item_limit)
    select app.uuidv7(), pr.org_id, p_project, (c.n - 1)::smallint, c.x->>'name', c.x->>'preset', (c.x->>'category')::task_status, (c.x->>'limit')::smallint
    from jsonb_array_elements(v_columns) with ordinality as c(x, n);
  elsif p_cadence is not null then
    update public.agile_setup set cadence = p_cadence where project_id = p_project and cadence <> p_cadence;
  end if;
  update public.project set approach = p_approach, approach_chosen_at = now(), approach_chosen_by = app.user_id() where id = p_project;
end $$;

-- The project manager chooses how the work runs (section 4.4): Step by step, Sprints or Mixed, with the
-- cadence for Sprints (`sprints`; continuous flow waits for 3f-b) and, when the work comes to run in
-- sprints, the definition of done the template the project was made from gives. Recorded with who chose
-- and when, and, when Deputy suggested an approach, whether the choice matched its suggestion (an
-- `approved` event on the suggestion when it did, `rejected` when it did not). Returns the project's new
-- version.
create function app.choose_approach(p_project uuid, p_approach delivery_approach, p_cadence text, p_version integer,
  p_definition_of_done jsonb default null) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr public.project;
  v_action uuid;
  v_suggested text;
  v_version integer;
begin
  select * into pr from public.project where id = p_project and org_id = app.org_id() for update;
  if pr.id is null or not app.can_see_project(pr.id) then raise exception 'project not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(pr.id) then raise exception 'only the project manager chooses how the work runs' using errcode = '42501'; end if;
  if pr.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if p_definition_of_done is not null and not app.valid_lines(p_definition_of_done, 12, 200) then
    raise exception 'badLines' using errcode = '22023';
  end if;
  perform app.set_approach(pr.id, p_approach, case when p_approach = 'predictive' then null else coalesce(p_cadence, 'sprints') end,
    case when p_definition_of_done is null then null else jsonb_build_object('definitionOfDone', p_definition_of_done) end);
  update public.project set updated_at = now(), version = version + 1 where id = pr.id returning version into v_version;
  select a.id, a.proposal->>'approach' into v_action, v_suggested from public.assistant_action a
  where a.project_id = pr.id and a.task = 'suggest_approach' and a.status = 'succeeded' and a.proposal ? 'approach'
    and not exists (select 1 from public.assistant_action_event e where e.action_id = a.id)
  order by a.created_at desc, a.id desc limit 1;
  if v_action is not null then
    insert into public.assistant_action_event (id, org_id, project_id, action_id, event, actor_user_id)
    values (app.uuidv7(), pr.org_id, pr.id, v_action, case when v_suggested = p_approach::text then 'approved' else 'rejected' end::assistant_event,
      app.user_id());
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pr.org_id, pr.id, app.user_id(), 'project.approach', 'project', pr.id,
    jsonb_strip_nulls(jsonb_build_object('approach', p_approach, 'suggested', v_suggested)));
  perform pg_notify('almodeer_plan', json_build_object('org', pr.org_id, 'project', pr.id)::text);
  return v_version;
end $$;

-- The project's details, as one change (migration 0018). From this step an approach other than the
-- current one is chosen as app.choose_approach chooses it: recorded with who and when, refused once
-- work exists in the current approach. Returns the project's new row version.
drop function app.update_project_details(uuid, text, text, date, date, delivery_approach, integer);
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
  if length(v_name) not between 1 and 160 or (v_client_name is not null and length(v_client_name) > 200) or p_approach is null then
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
  if p_approach <> pr.approach then
    perform app.set_approach(pr.id, p_approach, case when p_approach = 'predictive' then null else 'sprints' end, null);
  end if;

  update public.project
  set name = v_name, starts_on = p_starts_on, finishes_on = p_finishes_on, updated_at = now(), version = version + 1
  where id = pr.id
  returning version into v_version;

  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pr.org_id, pr.id, app.user_id(), 'project.details', 'project', pr.id, jsonb_build_object('changed', to_jsonb(v_changed)));
  perform pg_notify('almodeer_plan', json_build_object('org', pr.org_id, 'project', pr.id)::text);
  return v_version;
end $$;

-- Creates a project (section 4.2), for whoever app.can_create_project() admits; a guest never. The
-- project manager is the caller, or another member an owner or admin names, who is then the only one
-- added: the owner or admin holds no role on it. `p_approach` null leaves how the work runs to choose
-- later, and the project reads as Step by step until then. `p_template` is a built-in template's key
-- (its settings come as `p_approach` and `p_definition_of_done`) or an organisation template's id,
-- whose approach the project then takes and whose outline it gets, under the project's start, each row's
-- history naming the template. The short code is unique in the organisation (codeTaken). Returns the
-- project.
create function app.create_project(p_name text, p_code text, p_client text, p_our_party text, p_starts_on date, p_finishes_on date,
  p_approach delivery_approach, p_template text, p_manager uuid, p_definition_of_done jsonb default null) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_org uuid := app.org_id();
  v_manager uuid := coalesce(p_manager, app.user_id());
  v_name text := btrim(coalesce(p_name, ''));
  v_client text := nullif(btrim(coalesce(p_client, '')), '');
  v_ours text;
  v_project uuid := app.uuidv7();
  v_us uuid := app.uuidv7();
  v_person uuid := app.uuidv7();
  tpl public.project_template;
  u public.app_user;
  v_setup jsonb;
  r record;
  v_ids uuid[] := '{}';
  v_parents uuid[] := '{}';
  v_parent uuid;
  v_id uuid;
begin
  if app.user_id() is null or not app.can_create_project() then
    raise exception 'notAllowed' using errcode = '42501', detail = 'Only those the organisation allows create projects, and never a guest.';
  end if;
  if v_manager <> app.user_id() and app.org_role() not in ('owner', 'admin') then
    raise exception 'only an owner or admin names someone else the project manager' using errcode = '42501';
  end if;
  select au.* into u from public.app_user au join public.membership m on m.user_id = au.id and m.org_id = v_org and m.role <> 'guest'
  where au.id = v_manager;
  if u.id is null then raise exception 'managerNotMember' using errcode = '22023'; end if;
  select coalesce(nullif(btrim(coalesce(p_our_party, '')), ''), o.name) into v_ours from public.organisation o where o.id = v_org;
  if length(v_name) not between 1 and 160 or coalesce(p_code, '') !~ '^[A-Z]{2,5}$' or length(coalesce(v_client, '')) > 200
     or length(v_ours) not between 1 and 200 then
    raise exception 'invalid project details' using errcode = '23514';
  end if;
  if p_starts_on is not null and p_finishes_on is not null and p_finishes_on < p_starts_on then
    raise exception 'the finish is before the start' using errcode = '23514';
  end if;
  if p_definition_of_done is not null and not app.valid_lines(p_definition_of_done, 12, 200) then
    raise exception 'badLines' using errcode = '22023';
  end if;
  if p_template ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select * into tpl from public.project_template t where t.id = p_template::uuid and t.org_id = v_org and t.status = 'active';
    if tpl.id is null then raise exception 'template not found' using errcode = 'P0002'; end if;
    if p_approach is distinct from tpl.approach and not (p_approach is null and tpl.approach = 'predictive') then
      raise exception 'templateApproach' using errcode = '22023', detail = 'A project made from a template runs as the template does.';
    end if;
    v_setup := tpl.setup;
  elsif p_template is not null and p_template !~ '^[a-z][a-z_]{0,39}$' then
    raise exception 'template not found' using errcode = 'P0002';
  elsif p_definition_of_done is not null then
    v_setup := jsonb_build_object('definitionOfDone', p_definition_of_done);
  end if;

  begin
    insert into public.project (id, org_id, name, code, approach, starts_on, finishes_on, created_by, created_from)
    values (v_project, v_org, v_name, p_code, 'predictive', p_starts_on, p_finishes_on, app.user_id(), p_template);
  exception when unique_violation then
    raise exception 'codeTaken' using errcode = '22023';
  end;
  insert into public.party (id, org_id, project_id, name, kind) values (v_us, v_org, v_project, v_ours, 'internal');
  if v_client is not null then
    insert into public.party (id, org_id, project_id, name, kind) values (app.uuidv7(), v_org, v_project, v_client, 'client');
  end if;
  insert into public.person (id, org_id, project_id, party_id, name, email, user_id) values (v_person, v_org, v_project, v_us, u.name, u.email, u.id);
  insert into public.project_member (id, org_id, project_id, user_id, role, party_id, person_id)
  values (app.uuidv7(), v_org, v_project, u.id, 'manager', v_us, v_person);
  if p_approach is not null then
    perform app.set_approach(v_project, p_approach, case when p_approach = 'predictive' then null else 'sprints' end, v_setup);
  end if;

  if tpl.id is not null then
    perform set_config('app.from_template', tpl.id::text, true);
    for r in select x, (n - 1)::integer as i from jsonb_array_elements(tpl.outline) with ordinality as o(x, n) order by n loop
      v_id := app.uuidv7();
      v_parent := case when (r.x->>'level')::integer = 0 then null else v_parents[(r.x->>'level')::integer] end;
      v_parents := v_parents[1:(r.x->>'level')::integer] || v_id;
      insert into public.plan_task (id, org_id, project_id, parent_id, position, name, duration, kind, in_sprints, planned_sprints, created_by)
      values (v_id, v_org, v_project, v_parent,
        (select coalesce(max(t.position) + 1024, 0) from public.plan_task t where t.project_id = v_project and t.parent_id is not distinct from v_parent),
        r.x->>'name', (r.x->>'duration')::integer, (r.x->>'kind')::task_kind, r.x ? 'sprints', (r.x->>'sprints')::smallint, app.user_id());
      v_ids := v_ids || v_id;
    end loop;
    insert into public.task_link (id, org_id, project_id, predecessor_id, successor_id, type, lag, lag_unit)
    select app.uuidv7(), v_org, v_project, v_ids[(l->>'from')::integer + 1], v_ids[(l->>'to')::integer + 1], (l->>'type')::link_type,
      (l->>'lag')::integer, (l->>'unit')::lag_unit
    from jsonb_array_elements(tpl.links) l;
    perform set_config('app.from_template', '', true);
  end if;

  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), v_org, v_project, app.user_id(), 'project.create', 'project', v_project,
    jsonb_strip_nulls(jsonb_build_object('approach', p_approach, 'template', p_template, 'manager', u.id)));
  return v_project;
end $$;

-- An owner or admin saves a project's structure as an organisation template (section 4.3): a frozen
-- copy of its outline (phases, tasks, milestones and epics by name, level and kind, each duration, the
-- phases that run in sprints with their planned sprints), the links between those rows with their types
-- and lags, and how its work runs (the cadence, sprint length, points or items, the board's columns and
-- limits, the definition of done). Never a person, date, constraint, deadline, progress, note, comment,
-- story, bug or other backlog item, register entry, budget line, document or fact. Returns the template.
create function app.save_project_template(p_project uuid, p_name text, p_line text) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr public.project;
  v_name text := btrim(coalesce(p_name, ''));
  v_line text := nullif(btrim(coalesce(p_line, '')), '');
  v_approach delivery_approach;
  v_setup jsonb;
  v_outline jsonb;
  v_links jsonb;
  v_id uuid := app.uuidv7();
begin
  if app.org_role() is distinct from 'owner' and app.org_role() is distinct from 'admin' then
    raise exception 'only the organisation''s owners and admins save templates' using errcode = '42501';
  end if;
  select * into pr from public.project where id = p_project and org_id = app.org_id();
  if pr.id is null then raise exception 'project not found' using errcode = 'P0002'; end if;
  if length(v_name) not between 1 and 80 or length(coalesce(v_line, '')) > 300 then
    raise exception 'invalid template' using errcode = '23514';
  end if;
  if exists (select 1 from public.agile_setup a where a.project_id = pr.id) then
    v_approach := pr.approach;
    select jsonb_build_object('cadence', a.cadence, 'sprintWeeks', a.sprint_weeks, 'estimates', a.estimates,
        'definitionOfDone', a.definition_of_done,
        'columns', (select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('name', c.name, 'preset', c.preset, 'category', c.category, 'limit', c.item_limit))
                                     order by c.position)
                    from public.board_column c where c.project_id = pr.id))
    into v_setup from public.agile_setup a where a.project_id = pr.id;
  else
    v_approach := 'predictive';
  end if;
  with recursive tree(id, level, path) as (
    select t.id, 0, lpad(t.position::text, 10, '0') || t.id::text
    from public.plan_task t
    where t.project_id = pr.id and t.parent_id is null and ((t.kind = 'task' and t.backlog_rank is null) or t.kind = 'epic')
    union all
    select c.id, tr.level + 1, tr.path || '/' || lpad(c.position::text, 10, '0') || c.id::text
    from tree tr
    join public.plan_task p on p.id = tr.id and p.kind = 'task' and p.backlog_rank is null
    join public.plan_task c on c.parent_id = p.id and ((c.kind = 'task' and c.backlog_rank is null) or c.kind = 'epic')
    where tr.level < 20),
  rows as (select tr.id, tr.level, (row_number() over (order by tr.path collate "C") - 1)::integer as i from tree tr)
  select
    coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('name', t.name, 'level', r.level, 'kind', t.kind, 'duration', t.duration,
                'sprints', case when t.in_sprints then t.planned_sprints end)) order by r.i)
              from rows r join public.plan_task t on t.id = r.id), '[]'),
    coalesce((select jsonb_agg(jsonb_build_object('from', a.i, 'to', b.i, 'type', l.type, 'lag', l.lag, 'unit', l.lag_unit) order by a.i, b.i)
              from public.task_link l join rows a on a.id = l.predecessor_id join rows b on b.id = l.successor_id), '[]')
  into v_outline, v_links;
  insert into public.project_template (id, org_id, name, line, approach, setup, outline, links, made_from, made_by)
  values (v_id, pr.org_id, v_name, v_line, v_approach, v_setup, v_outline, v_links, pr.id, app.user_id());
  return v_id;
end $$;

-- Privileges.
revoke execute on all functions in schema app from public;
grant execute on function
  app.choose_approach(uuid, delivery_approach, text, integer, jsonb),
  app.update_project_details(uuid, text, text, date, date, delivery_approach, integer),
  app.create_project(text, text, text, text, date, date, delivery_approach, text, uuid, jsonb),
  app.save_project_template(uuid, text, text)
  to almodeer_app;
