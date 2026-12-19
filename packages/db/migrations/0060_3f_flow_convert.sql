-- Step 3f-b, first part: continuous flow and converting a project from one way of working to another
-- (docs/delivery-and-agile.md sections 14, 15, 17 and 19 to 21; docs/architecture.md sections 3.14 and
-- 4.1). The Jira import is migration 0055's.
--
--   * Continuous flow is agile work with no sprints: `agile_setup.cadence` admits `flow`
--     (agile_setup_cadence_3fb replaces 3f-a's agile_setup_cadence_3fa). A project in continuous flow
--     has its board, its backlog and its releases, and never a sprint: sprints are added only while the
--     work runs in sprints. Its stand-up asks everyone who owns an item in a column of category
--     `in_progress`, and its retrospectives belong to no sprint: each is numbered in the project.
--   * Converting (app.convert_approach) changes the view and the kind of the plan's rows, never copies
--     or deletes one (decision E59). Each conversion is one row of `approach_change`, only ever added to,
--     with who converted, when, how many rows changed, each changed row as it stood before, and, when
--     the work stops running in sprints, how it ran: its settings and its board's columns, which come
--     back with the same ids when it runs in sprints again.
--   * A row's duration before it became a backlog item, or a phase that runs in sprints, is kept as
--     `plan_task.original_duration`, so converting back gives it again.
--   * Sprint records (sprints, reviews and their feedback, retrospectives of a sprint and their notes)
--     are kept, and read-only once the work no longer runs in sprints; a retrospective of continuous flow
--     is read-only once the work no longer runs in continuous flow.
--
-- Who may do what (enforced here and tested in test/convert.test.ts and test/agile.test.ts):
--   convert the project:          the project manager only (app.convert_approach)
--   read the conversions:         the project manager and the co-manager; nobody else, the sponsor,
--                                 client and vendor representatives, observers and the organisation's
--                                 leaders included
--   answer the stand-up in flow:  each person who owns an item in progress, their own; the managers and
--                                 the team lead for someone else, "as told" (app.answer_flow_standup)
--   the stand-up's summary:       the managers, the team lead and the team members of our side
--                                 (app.flow_standup_summary), never naming who has not answered
--   hold a retrospective in flow: the managers and the team lead, by adding it; notes as for a sprint's

-- Continuous flow (section 14.1).
alter table agile_setup drop constraint agile_setup_cadence_3fa;
alter table agile_setup add constraint agile_setup_cadence_3fb check (cadence in ('sprints', 'flow'));

-- A row's duration as it was before a conversion made it a backlog item or a phase that runs in sprints
-- (section 15). Cleared when converting back gives it again.
alter table plan_task add column original_duration integer check (original_duration between 0 and 3650);

-- Whether the work of a project the caller can see runs in sprints or in continuous flow: it has how the
-- work runs, a board and a backlog.
create function app.works_agile(p uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select app.can_see_project(p) and exists (select 1 from public.agile_setup a where a.project_id = p)
$$;

-- How the work of a project the caller can see runs: `sprints`, `flow`, or null for Step by step. Read
-- by everyone on the project, so the words of each screen follow it.
create function app.work_cadence(p uuid) returns text
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select a.cadence from public.agile_setup a where a.project_id = p and app.can_see_project(p)
$$;

-- Whether a sprint's records may still change: only while the work runs in sprints. A retrospective of
-- continuous flow (`p_sprint` null) may change only while the work runs in continuous flow.
-- Asked about a project the caller cannot see, it answers false and says nothing of how its work runs;
-- the tables' owner (migrations, the seed, the fixtures) is answered for every project.
create function app.records_open(p uuid, p_sprint uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select (session_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = 'public.agile_setup'::regclass) or app.can_see_project(p))
    and exists (select 1 from public.agile_setup a where a.project_id = p and a.cadence = case when p_sprint is null then 'flow' else 'sprints' end)
$$;

-- The working days of a sprint on its project's calendar.
create function app.sprint_workdays(p_sprint uuid) returns integer
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select count(*)::integer
  from public.sprint x join public.project pr on pr.id = x.project_id,
       generate_series(x.starts_on, x.ends_on, interval '1 day') d
  where x.id = p_sprint and extract(dow from d)::smallint = any (pr.working_weekdays) and not (d::date = any (pr.holidays))
$$;

-- What a conversion may change of a row, as it stands: its place, kind, phase in sprints, sprint,
-- release, estimate, place in the backlog, column, duration and constraint. A conversion records each
-- changed row's shape before it, so the change is seen and can be given back.
create function app.row_shape(t public.plan_task) returns jsonb
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select jsonb_build_object('parentId', t.parent_id, 'position', t.position, 'kind', t.kind, 'inSprints', t.in_sprints,
    'plannedSprints', t.planned_sprints, 'sprintId', t.sprint_id, 'releaseId', t.release_id, 'estimate', t.estimate, 'rank', t.backlog_rank,
    'columnId', t.board_column_id, 'duration', t.duration, 'originalDuration', t.original_duration, 'constraintType', t.constraint_type,
    'constraintDate', t.constraint_date)
$$;

-- Releases belong to a project whose work runs in sprints or in continuous flow (section 14.1): they keep
-- their milestones and planned dates either way.
create or replace function app.check_release() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
begin
  if tg_op = 'INSERT' then
    if not app.works_agile(new.project_id) then
      raise exception 'noSprints' using errcode = '22023', detail = 'Releases belong to a project whose work runs in sprints or in continuous flow.';
    end if;
    if not v_owner then
      if new.delivered_at is not null then raise exception 'a release is delivered through its own step' using errcode = '42501'; end if;
      new.created_by := app.user_id();
    end if;
    perform pg_advisory_xact_lock(hashtextextended(new.project_id::text || 'release', 0));
    if new.number is null then
      select coalesce(max(r.number), 0) + 1 into new.number from public.release r where r.project_id = new.project_id;
    end if;
  elsif not v_owner and (new.delivered_on, new.delivered_by, new.delivered_at, new.number, new.created_by)
        is distinct from (old.delivered_on, old.delivered_by, old.delivered_at, old.number, old.created_by) then
    raise exception 'a release is delivered through its own step' using errcode = '42501';
  end if;
  if new.milestone_id is not null and (tg_op = 'INSERT' or new.milestone_id is distinct from old.milestone_id)
     and not exists (select 1 from public.plan_task t where t.id = new.milestone_id and t.project_id = new.project_id and t.duration = 0 and t.kind = 'task') then
    raise exception 'notAMilestone' using errcode = '22023';
  end if;
  return new;
end $$;

-- A template carries continuous flow as it carries sprints (section 4.3).
create or replace function app.valid_template_setup(s jsonb) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select s is null or (
    jsonb_typeof(s) = 'object'
    and not exists (select 1 from jsonb_object_keys(s) k where k not in ('cadence', 'sprintWeeks', 'estimates', 'columns', 'definitionOfDone'))
    and coalesce(s->>'cadence', '') in ('sprints', 'flow')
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

-- The board a project starts with when its work comes to run in sprints or in continuous flow: To do,
-- In progress, In review and Done (section 9.1), with a limit of 3 on In progress in continuous flow,
-- whose board pulls work through limits (section 4.3).
create function app.default_columns(p_cadence text) returns jsonb
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select jsonb_build_array(
    jsonb_build_object('preset', 'to_do', 'category', 'not_started'),
    jsonb_build_object('preset', 'in_progress', 'category', 'in_progress') || case when p_cadence = 'flow' then jsonb_build_object('limit', 3) else '{}' end,
    jsonb_build_object('preset', 'in_review', 'category', 'in_progress'),
    jsonb_build_object('preset', 'done', 'category', 'done'))
$$;

-- How the project's work runs (migration 0043), with continuous flow: a change of cadence once work
-- exists in one is a conversion, as a change of approach is. As migration 0080 states it, with migration
-- 0077's refusal over step-by-step work at the top of the Schedule: a database that already has 0077 runs
-- this file after it, and no file leaves that database without the review's rules (0080 states it again,
-- after 0077, for a database made afresh).
create or replace function app.set_approach(p_project uuid, p_approach delivery_approach, p_cadence text, p_setup jsonb) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr public.project;
  v_cadence text;
  v_has boolean;
  v_new text;
  v_columns jsonb;
begin
  select * into pr from public.project where id = p_project for update;
  select a.cadence into v_cadence from public.agile_setup a where a.project_id = p_project;
  v_has := v_cadence is not null;
  if p_approach is null then raise exception 'the approach is required' using errcode = '23502'; end if;
  -- Mixed work runs in sprints; agile work runs in sprints or in continuous flow, and which is never guessed.
  v_new := case when p_approach = 'predictive' then null when p_approach = 'hybrid' then coalesce(p_cadence, p_setup->>'cadence', 'sprints')
                else coalesce(p_cadence, p_setup->>'cadence') end;
  if p_approach = 'agile' and v_new is null then
    raise exception 'badCadence' using errcode = '22023', detail = 'Agile work runs in sprints or in continuous flow: say which.';
  end if;
  if v_new is not null and (v_new not in ('sprints', 'flow') or (p_approach = 'hybrid' and v_new = 'flow')) then
    raise exception 'badCadence' using errcode = '22023', detail = 'Mixed work runs in sprints; continuous flow is agile work with no sprints.';
  end if;
  if (p_approach <> pr.approach or v_has <> (p_approach <> 'predictive') or (v_has and v_new is distinct from v_cadence)) and app.agile_work_exists(p_project)
     and not (pr.approach = 'hybrid' and p_approach = 'agile' and v_has and v_new = 'sprints' and not exists (
       select 1 from public.plan_task t where t.project_id = p_project and t.parent_id is null and not t.in_sprints and t.duration > 0)) then
    raise exception 'conversionNeeded' using errcode = '22023', detail = 'Work already runs in this approach; moving it to another is a conversion.';
  end if;
  -- Sprints and continuous flow plan the work in the backlog: a task or phase at the top of the Schedule
  -- would become an item, so choosing either over step-by-step work is a conversion (Convert, section 15).
  if p_approach = 'agile' and (pr.approach <> 'agile' or not v_has) and exists (
       select 1 from public.plan_task t
       where t.project_id = p_project and t.parent_id is null and t.kind = 'task' and t.duration > 0 and not t.in_sprints and t.backlog_rank is null) then
    raise exception 'conversionNeeded' using errcode = '22023', detail = 'The Schedule holds step-by-step work; moving it into the backlog is a conversion.';
  end if;
  if p_approach = 'predictive' then
    delete from public.board_column where project_id = p_project;
    delete from public.agile_setup where project_id = p_project;
  elsif not v_has then
    insert into public.agile_setup (project_id, org_id, cadence, sprint_weeks, estimates, definition_of_done)
    values (p_project, pr.org_id, v_new, coalesce((p_setup->>'sprintWeeks')::smallint, 2),
      coalesce(p_setup->>'estimates', 'points'), coalesce(p_setup->'definitionOfDone', '[]'));
    v_columns := coalesce(p_setup->'columns', app.default_columns(v_new));
    insert into public.board_column (id, org_id, project_id, position, name, preset, category, item_limit)
    select app.uuidv7(), pr.org_id, p_project, (c.n - 1)::smallint, c.x->>'name', c.x->>'preset', (c.x->>'category')::task_status, (c.x->>'limit')::smallint
    from jsonb_array_elements(v_columns) with ordinality as c(x, n);
  elsif v_new is distinct from v_cadence then
    update public.agile_setup set cadence = v_new where project_id = p_project;
  end if;
  update public.project set approach = p_approach, approach_chosen_at = now(), approach_chosen_by = app.user_id() where id = p_project;
end $$;

-- Creating a project (migration 0043), with the cadence of its agile work: `flow` for the Continuous
-- flow template and for an organisation template that runs in continuous flow; `sprints` otherwise.
drop function app.create_project(text, text, text, text, date, date, delivery_approach, text, uuid, jsonb);
create function app.create_project(p_name text, p_code text, p_client text, p_our_party text, p_starts_on date, p_finishes_on date,
  p_approach delivery_approach, p_template text, p_manager uuid, p_definition_of_done jsonb default null, p_cadence text default null) returns uuid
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
  if p_cadence is not null and (p_cadence not in ('sprints', 'flow') or p_approach is distinct from 'agile' and p_cadence = 'flow') then
    raise exception 'badCadence' using errcode = '22023';
  end if;
  if p_template ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select * into tpl from public.project_template t where t.id = p_template::uuid and t.org_id = v_org and t.status = 'active';
    if tpl.id is null then raise exception 'template not found' using errcode = 'P0002'; end if;
    if p_approach is distinct from tpl.approach and not (p_approach is null and tpl.approach = 'predictive') then
      raise exception 'templateApproach' using errcode = '22023', detail = 'A project made from a template runs as the template does.';
    end if;
    if p_cadence is not null and p_cadence is distinct from tpl.setup->>'cadence' then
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
    perform app.set_approach(v_project, p_approach, case when p_approach = 'predictive' then null else coalesce(p_cadence, v_setup->>'cadence', 'sprints') end, v_setup);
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
    jsonb_strip_nulls(jsonb_build_object('approach', p_approach, 'cadence', case when p_approach is distinct from 'predictive' then coalesce(p_cadence, v_setup->>'cadence') end,
      'template', p_template, 'manager', u.id)));
  return v_project;
end $$;

-- The stand-up and the retrospective of continuous flow (section 14.1) belong to no sprint. A stand-up
-- answer of continuous flow is one per person and project day; a retrospective of continuous flow is
-- numbered in the project.
alter table standup_answer alter column sprint_id drop not null;
create unique index standup_answer_flow_idx on standup_answer(project_id, person_id, on_day) where sprint_id is null;
alter table retrospective alter column sprint_id drop not null;
alter table retrospective add column number smallint check (number between 1 and 999);
alter table retrospective add constraint retrospective_flow check ((sprint_id is null) = (number is not null));
create unique index retrospective_flow_number_idx on retrospective(project_id, number) where sprint_id is null;

-- A phase is marked or unmarked as running in sprints while it holds nothing, but by a conversion; and a
-- row whose duration a conversion keeps as its original duration takes its shape as a backlog item then
-- (migration 0042, with app.convert_approach's own marks). As migration 0080 states it, with migrations
-- 0076's and 0077's rules, for the same reason as app.set_approach above.
create or replace function app.shape_plan_item() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
  s public.agile_setup;
  v_approach delivery_approach;
  v_par_kind task_kind;
  v_par_in boolean := false;
  v_item boolean;
  v_col public.board_column;
  v_state sprint_state;
begin
  if tg_op = 'UPDATE'
     and (new.kind, new.parent_id, new.in_sprints, new.planned_sprints, new.duration, new.sprint_id, new.release_id, new.estimate,
          new.backlog_rank, new.board_column_id, new.status, new.original_duration)
     is not distinct from (old.kind, old.parent_id, old.in_sprints, old.planned_sprints, old.duration, old.sprint_id, old.release_id, old.estimate,
          old.backlog_rank, old.board_column_id, old.status, old.original_duration) then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.duration = 0 and new.duration <> 0 and exists (select 1 from public.release r where r.milestone_id = new.id) then
    raise exception 'releaseMilestone' using errcode = '22023', detail = 'A milestone a release delivers stays a milestone.';
  end if;
  select * into s from public.agile_setup where project_id = new.project_id;
  if s.project_id is null then
    if new.kind <> 'task' or new.in_sprints or new.sprint_id is not null or new.release_id is not null or new.estimate is not null
       or new.backlog_rank is not null or new.board_column_id is not null then
      raise exception 'plan_task_kind_3f' using errcode = '23514', detail = 'Backlog items exist only on a project whose work runs in sprints.';
    end if;
    return new;
  end if;
  select pr.approach into v_approach from public.project pr where pr.id = new.project_id;
  if new.parent_id is not null then
    select t.kind, t.in_sprints into v_par_kind, v_par_in from public.plan_task t where t.id = new.parent_id;
  end if;

  -- A phase runs in sprints only on a Mixed or Sprints project, and is marked or unmarked while empty.
  -- A conversion (app.convert_approach, as the table's owner) marks and unmarks phases that hold work.
  if new.in_sprints is distinct from (case when tg_op = 'UPDATE' then old.in_sprints else false end)
     and tg_op = 'UPDATE' and exists (select 1 from public.plan_task c where c.parent_id = new.id)
     and not (v_owner and current_setting('app.converting', true) = 'on') then
    raise exception 'phaseNotEmpty' using errcode = '22023', detail = 'A phase is marked as running in sprints while it holds nothing.';
  end if;

  if new.kind = 'epic' then
    if new.sprint_id is not null or new.estimate is not null or new.release_id is not null then
      raise exception 'plan_task_kind_3f' using errcode = '23514', detail = 'An epic has no sprint, release or estimate of its own.';
    end if;
    if new.parent_id is not null and not v_par_in then
      raise exception 'plan_task_kind_3f' using errcode = '23514', detail = 'An epic sits at the top, or in a phase that runs in sprints.';
    end if;
    if v_approach = 'hybrid' and new.parent_id is null then
      raise exception 'plan_task_kind_3f' using errcode = '23514', detail = 'On a Mixed project an epic sits in a phase that runs in sprints.';
    end if;
  elsif new.kind in ('story', 'bug') then
    if new.duration = 0 then
      raise exception 'plan_task_kind_3f' using errcode = '23514', detail = 'A story or a bug is not a milestone.';
    end if;
    if not (new.parent_id is null and v_approach = 'agile') and not (v_par_kind = 'epic' or v_par_in) then
      raise exception 'plan_task_kind_3f' using errcode = '23514', detail = 'A story or a bug sits at the top of a Sprints project, under an epic or in a phase that runs in sprints.';
    end if;
    if v_approach = 'hybrid' and not app.under_sprint_phase(new.parent_id) then
      raise exception 'plan_task_kind_3f' using errcode = '23514', detail = 'On a Mixed project a story or a bug sits under a phase that runs in sprints.';
    end if;
  end if;

  -- A row at the top of a Sprints project is an item, unless rows sit under it and it is not one
  -- already: a phase is never made an item by an edit.
  v_item := not new.in_sprints and new.kind <> 'epic' and new.duration > 0
    and ((new.parent_id is null and v_approach = 'agile'
          and (tg_op = 'INSERT' or old.backlog_rank is not null or not exists (select 1 from public.plan_task c where c.parent_id = new.id)))
         or v_par_kind is not distinct from 'epic' or v_par_in);
  if not v_item then
    if new.sprint_id is not null or new.release_id is not null or new.estimate is not null then
      raise exception 'notAnItem' using errcode = '22023', detail = 'A sprint, a release and an estimate belong to backlog items.';
    end if;
    new.backlog_rank := null;
    new.board_column_id := null;
    return new;
  end if;

  -- Its place: at the foot when it has none, or when another item holds it.
  if new.backlog_rank is null
     or (tg_op = 'INSERT' and exists (select 1 from public.plan_task t where t.project_id = new.project_id and t.backlog_rank = new.backlog_rank)) then
    perform pg_advisory_xact_lock(hashtextextended(new.project_id::text || 'backlog_rank', 0));
    if new.backlog_rank is null then
      new.backlog_rank := app.rank_between((select max(t.backlog_rank) from public.plan_task t where t.project_id = new.project_id and t.id <> new.id), null);
    else
      new.backlog_rank := app.rank_between(new.backlog_rank,
        (select min(t.backlog_rank) from public.plan_task t where t.project_id = new.project_id and t.backlog_rank > new.backlog_rank));
    end if;
  end if;

  -- Its sprint: joined or left only while planned or active, and a closed sprint is left only at its close,
  -- through the database's own functions, or below, when the item is no longer done.
  if new.sprint_id is distinct from (case when tg_op = 'UPDATE' then old.sprint_id end) and not v_owner then
    if new.sprint_id is not null then
      select x.state into v_state from public.sprint x where x.id = new.sprint_id;
      if v_state not in ('planned', 'active') then raise exception 'sprintNotOpen' using errcode = '22023'; end if;
    end if;
    if tg_op = 'UPDATE' and old.sprint_id is not null then
      select x.state into v_state from public.sprint x where x.id = old.sprint_id;
      if v_state not in ('planned', 'active') then raise exception 'sprintNotOpen' using errcode = '22023'; end if;
    end if;
  end if;

  -- Its column and its status, kept in step.
  if new.board_column_id is not null
     and (tg_op = 'INSERT' or new.board_column_id is distinct from old.board_column_id) then
    select * into v_col from public.board_column c where c.id = new.board_column_id and c.project_id = new.project_id;
    if v_col.id is null then raise exception 'column not found' using errcode = 'P0002'; end if;
    new.status := v_col.category;
    new.percent_complete := case v_col.category when 'done' then 100 when 'not_started' then 0
      else greatest(1, least(99, coalesce(case when tg_op = 'UPDATE' then old.percent_complete end, new.percent_complete))) end;
  elsif new.board_column_id is null
     or new.status is distinct from (select c.category from public.board_column c where c.id = new.board_column_id) then
    new.board_column_id := app.column_for(new.project_id, new.status);
  end if;

  -- A closed or cancelled sprint keeps only what was done in it: an item of one that is no longer done,
  -- returned by the product owner or moved back on the board, leaves it for the backlog.
  if tg_op = 'UPDATE' and new.sprint_id is not null and new.sprint_id = old.sprint_id and new.status <> 'done'
     and (select x.state from public.sprint x where x.id = new.sprint_id) in ('closed', 'cancelled') then
    new.sprint_id := null;
  end if;
  return new;
end $$;

-- A sprint (migration 0042), read-only once the work no longer runs in sprints.
create or replace function app.check_sprint() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
begin
  if tg_op = 'INSERT' then
    if not app.works_in_sprints(new.project_id) then
      raise exception 'noSprints' using errcode = '22023', detail = 'Sprints belong to a project whose work runs in sprints.';
    end if;
    if not v_owner then
      if new.state <> 'planned' or new.started_at is not null or new.closed_at is not null or new.cancelled_at is not null then
        raise exception 'a sprint starts planned' using errcode = '23514';
      end if;
      new.created_by := app.user_id();
    end if;
    perform pg_advisory_xact_lock(hashtextextended(new.project_id::text || 'sprint', 0));
    if new.number is null then
      select coalesce(max(x.number), 0) + 1 into new.number from public.sprint x where x.project_id = new.project_id;
    end if;
  elsif not v_owner then
    if not app.records_open(new.project_id, new.id) then
      raise exception 'recordsReadOnly' using errcode = '22023', detail = 'A sprint is kept read-only once the work no longer runs in sprints.';
    end if;
    if (new.state, new.started_by, new.started_at, new.started_on, new.planned_items, new.planned_points, new.planned_unestimated,
        new.closed_by, new.closed_at, new.closed_on, new.done_items, new.done_points, new.done_unestimated,
        new.cancelled_by, new.cancelled_at, new.cancel_reason, new.number, new.created_by)
       is distinct from (old.state, old.started_by, old.started_at, old.started_on, old.planned_items, old.planned_points, old.planned_unestimated,
        old.closed_by, old.closed_at, old.closed_on, old.done_items, old.done_points, old.done_unestimated,
        old.cancelled_by, old.cancelled_at, old.cancel_reason, old.number, old.created_by) then
      raise exception 'a sprint is started, closed and cancelled through its own steps' using errcode = '42501';
    end if;
    if old.state <> 'planned' and (new.starts_on, new.ends_on, new.phase_id) is distinct from (old.starts_on, old.ends_on, old.phase_id) then
      raise exception 'sprintDatesFixed' using errcode = '22023', detail = 'A sprint keeps its days once it starts.';
    end if;
  end if;
  if new.phase_id is not null and (tg_op = 'INSERT' or new.phase_id is distinct from old.phase_id)
     and not exists (select 1 from public.plan_task t where t.id = new.phase_id and t.project_id = new.project_id and t.in_sprints) then
    raise exception 'notASprintPhase' using errcode = '22023';
  end if;
  if new.state <> 'cancelled'
     and (tg_op = 'INSERT' or (new.starts_on, new.ends_on, new.state) is distinct from (old.starts_on, old.ends_on, old.state)) then
    perform pg_advisory_xact_lock(hashtextextended(new.project_id::text || 'sprint', 0));
    if exists (select 1 from public.sprint x
               where x.project_id = new.project_id and x.id <> new.id and x.state <> 'cancelled'
                 and daterange(x.starts_on, x.ends_on, '[]') && daterange(new.starts_on, new.ends_on, '[]')) then
      raise exception 'sprintsOverlap' using errcode = '22023';
    end if;
  end if;
  return new;
end $$;

-- A review or a retrospective (migration 0044): a retrospective of continuous flow belongs to no sprint;
-- a sprint's records are read-only once the work no longer runs in sprints.
create or replace function app.check_sprint_record() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
begin
  -- A retrospective of continuous flow belongs to no sprint: added on a project in continuous flow and
  -- numbered in the project, read-only once the work no longer runs in continuous flow.
  if tg_table_name = 'retrospective' and (new.sprint_id is null or (tg_op = 'UPDATE' and old.sprint_id is null)) then
    if tg_op = 'UPDATE' and (new.sprint_id is distinct from old.sprint_id or new.number is distinct from old.number) then
      raise exception 'a record stays with its sprint' using errcode = '23514';
    end if;
    if not v_owner and not app.records_open(new.project_id, null) then
      raise exception 'recordsReadOnly' using errcode = '22023', detail = 'A retrospective of continuous flow is added and kept while the work runs in continuous flow.';
    end if;
    if tg_op = 'INSERT' then
      perform pg_advisory_xact_lock(hashtextextended(new.project_id::text || 'retrospective', 0));
      select coalesce(max(o.number), 0) + 1 into new.number from public.retrospective o where o.project_id = new.project_id and o.sprint_id is null;
    end if;
    if not v_owner then
      new.recorded_by := app.user_id();
      if tg_op = 'INSERT' then new.recorded_at := now(); else new.recorded_at := old.recorded_at; end if;
    end if;
    return new;
  end if;
  if not v_owner and not app.records_open(new.project_id, new.sprint_id) then
    raise exception 'recordsReadOnly' using errcode = '22023', detail = 'A sprint''s records are kept read-only once the work no longer runs in sprints.';
  end if;
  if tg_op = 'INSERT' and app.sprint_state(new.sprint_id, new.project_id) is distinct from 'active' and app.sprint_state(new.sprint_id, new.project_id) is distinct from 'closed' then
    raise exception 'sprintNotHeld' using errcode = '22023', detail = 'A review or a retrospective is kept for an active or closed sprint.';
  end if;
  if tg_op = 'UPDATE' and new.sprint_id is distinct from old.sprint_id then
    raise exception 'a record stays with its sprint' using errcode = '23514';
  end if;
  if tg_table_name = 'sprint_review' then
    if exists (select 1 from unnest(new.people) n where not exists (select 1 from public.person pe where pe.id = n and pe.project_id = new.project_id)) then
      raise exception 'the people of a review are people of the project' using errcode = '23514';
    end if;
  end if;
  if not v_owner then
    new.recorded_by := app.user_id();
    if tg_op = 'INSERT' then new.recorded_at := now(); else new.recorded_at := old.recorded_at; end if;
  end if;
  return new;
end $$;

-- A feedback line or a note (migration 0044), added and changed only while its record may change.
create or replace function app.check_sprint_line() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
  v_sprint uuid;
begin
  if v_owner then return new; end if;
  if tg_table_name = 'review_feedback' then
    select v.sprint_id into v_sprint from public.sprint_review v where v.id = new.review_id;
  else
    select o.sprint_id into v_sprint from public.retrospective o where o.id = new.retrospective_id;
  end if;
  -- A record the writer cannot read is left to its row-level security to refuse.
  if found and not app.records_open(new.project_id, v_sprint) then
    raise exception 'recordsReadOnly' using errcode = '22023', detail = 'A record is kept read-only once the work no longer runs as it did.';
  end if;
  if tg_table_name = 'review_feedback' then
    if new.became <> 'noted' or new.became_task_id is not null or new.became_change_id is not null then
      raise exception 'feedback becomes an item or a request through its own step' using errcode = '42501';
    end if;
    new.created_by := app.user_id();
  elsif tg_op = 'INSERT' then
    if new.became_task_id is not null or new.became_entry_id is not null then
      raise exception 'a note becomes a task or a lesson through its own step' using errcode = '42501';
    end if;
    new.author_id := app.user_id();
  elsif (new.retrospective_id, new.author_id, new.became_task_id, new.became_entry_id)
        is distinct from (old.retrospective_id, old.author_id, old.became_task_id, old.became_entry_id) then
    raise exception 'a note keeps its retrospective and its author' using errcode = '42501';
  end if;
  return new;
end $$;

-- A feedback line or a retrospective note is removed only while its record may change.
create function app.check_record_delete() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
  v_sprint uuid;
begin
  if v_owner or not exists (select 1 from public.project p where p.id = old.project_id) then return old; end if;
  if tg_table_name = 'review_feedback' then
    select v.sprint_id into v_sprint from public.sprint_review v where v.id = old.review_id;
  else
    select o.sprint_id into v_sprint from public.retrospective o where o.id = old.retrospective_id;
  end if;
  if found and not app.records_open(old.project_id, v_sprint) then
    raise exception 'recordsReadOnly' using errcode = '22023', detail = 'A record is kept read-only once the work no longer runs as it did.';
  end if;
  return old;
end $$;
create trigger review_feedback_delete_check before delete on review_feedback for each row execute function app.check_record_delete();
create trigger retro_note_delete_check before delete on retro_note for each row execute function app.check_record_delete();

-- Each conversion of a project from one way of working to another (section 15): only ever added to.
-- `changes` holds each row the conversion changed, as it stood before (app.row_shape), and each row it
-- added; `kept` holds how the work ran when it stops running in sprints or in continuous flow: its
-- settings and its board's columns with their ids, which come back when it runs so again.
create table approach_change (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  from_approach delivery_approach not null,
  from_cadence text check (from_cadence in ('sprints', 'flow')),
  to_approach delivery_approach not null,
  to_cadence text check (to_cadence in ('sprints', 'flow')),
  rows_changed integer not null check (rows_changed >= 0),
  sprints_added integer not null default 0 check (sprints_added >= 0),
  sprints_ended integer not null default 0 check (sprints_ended >= 0),
  changes jsonb not null default '[]' check (jsonb_typeof(changes) = 'array'),
  kept jsonb check (kept is null or jsonb_typeof(kept) = 'object'),
  converted_by uuid not null references app_user(id),
  converted_at timestamptz not null default now(),
  on_day date not null,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (org_id, id),
  check ((from_approach = 'predictive') = (from_cadence is null) and (to_approach = 'predictive') = (to_cadence is null))
);
create index approach_change_project_idx on approach_change(project_id, converted_at);

create function app.append_only_change() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if tg_op = 'DELETE' and not exists (select 1 from public.project p where p.id = old.project_id) then return old; end if;
  raise exception '% rows are only added', tg_table_name using errcode = '42501';
end $$;
create trigger approach_change_append_only before update or delete on approach_change for each row execute function app.append_only_change();

alter table approach_change enable row level security;
create policy approach_change_select on approach_change for select using (org_id = app.org_id() and app.manages_project(project_id));

-- Converts the project from how its work runs to another way (section 15; decision E59): the project
-- manager only, against the project's row version, on the project's day. Every row is kept: converting
-- changes rows' kinds and places, never copies or deletes one. `p_to` is `step_by_step`, `sprints`,
-- `mixed` or `flow`. `p_plan` holds what only the server can work out, from the Schedule and the
-- project's calendar:
--   phases     the top-level rows that run in sprints, converting to Mixed;
--   sprintWeeks the sprint length, when the work comes to run in sprints;
--   sprints    the sprints to lay out, each {key, phaseId, startsOn, endsOn};
--   placement  {row id: sprint key} for the rows that become backlog items in a sprint;
--   words      {unscheduled, ended}: the name of the phase "Not yet scheduled" and the reason a sprint
--              ended by the conversion carries, in the converting person's language.
-- The conversions offered are those of section 15, with continuous flow from and to Step by step:
--   Step by step to Mixed: each chosen top-level row runs in sprints, one sprint block covering its
--     dates; its rows become backlog items of kind task, in the sprint their dates fall in, each keeping
--     its duration as `original_duration`; a milestone it holds moves out to follow it. A top-level task
--     with nothing under it becomes the phase itself.
--   Step by step to Sprints or continuous flow, and Mixed to Sprints: each step-by-step phase becomes an
--     epic holding its rows as items; a top-level task becomes an item; milestones stay, and one held in
--     a phase moves out to follow its epic. In sprints the items take the sprints their dates fall in.
--   Sprints, Mixed or continuous flow to Step by step: the active sprint is closed, planned sprints are
--     ended with the reason given; each item becomes a task of its original duration or its sprint's
--     working days, starting no earlier than its sprint; an item never in a sprint and with no original
--     duration goes, with a duration of one day, under a new phase "Not yet scheduled"; epics become
--     phases; milestones moved out of their phases since the work left Step by step go back. How the work ran is kept
--     with the conversion, and the board's columns and settings are taken off the project.
--   Sprints to continuous flow: the active sprint is closed, its unfinished items left on the board;
--     planned sprints are ended. Continuous flow to Sprints: one new sprint, holding the items in
--     progress.
-- A row becoming a backlog item again gets back the estimate and the release it had when the work last
-- stopped running in sprints. Returns the conversion's record.
create function app.convert_approach(p_project uuid, p_version integer, p_to text, p_plan jsonb, p_today date) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr public.project;
  s public.agile_setup;
  v_plan jsonb := coalesce(p_plan, '{}');
  v_from text;
  v_to_approach delivery_approach;
  v_to_cadence text;
  v_weeks smallint;
  v_per_sprint integer;
  v_last public.approach_change;
  v_kept jsonb;
  v_before jsonb;
  v_restore jsonb := '{}';
  v_keys jsonb := '{}';
  v_place jsonb := coalesce(p_plan->'placement', '{}');
  v_used integer := 0;
  v_made uuid[] := '{}';
  v_added integer := 0;
  v_ended integer := 0;
  v_unscheduled uuid;
  v_ended_reason text := nullif(btrim(coalesce(p_plan->'words'->>'ended', '')), '');
  v_unscheduled_name text := nullif(btrim(coalesce(p_plan->'words'->>'unscheduled', '')), '');
  v_changes jsonb;
  v_rows integer;
  v_id uuid := app.uuidv7();
  v_sprint uuid;
  v_n integer;
  v_k integer;
  x public.sprint;
  c record;
  r record;
  ch record;
begin
  select * into pr from public.project where id = p_project and org_id = app.org_id() for update;
  if pr.id is null or not app.can_see_project(pr.id) then raise exception 'project not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(pr.id) then raise exception 'only the project manager converts the project' using errcode = '42501'; end if;
  if pr.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if p_today is null then raise exception 'the project date is required' using errcode = '23502'; end if;
  if jsonb_typeof(v_plan) <> 'object' or jsonb_typeof(v_place) <> 'object' then raise exception 'badPlan' using errcode = '22023'; end if;
  select * into s from public.agile_setup where project_id = pr.id for update;
  v_from := case when s.project_id is null then 'step_by_step' when pr.approach = 'hybrid' then 'mixed' else s.cadence end;
  if (v_from, p_to) not in (('step_by_step', 'mixed'), ('step_by_step', 'sprints'), ('step_by_step', 'flow'), ('mixed', 'sprints'), ('mixed', 'step_by_step'),
                            ('sprints', 'step_by_step'), ('sprints', 'flow'), ('flow', 'sprints'), ('flow', 'step_by_step')) then
    raise exception 'conversionNotOffered' using errcode = '22023';
  end if;
  v_to_approach := case p_to when 'step_by_step' then 'predictive' when 'mixed' then 'hybrid' else 'agile' end::delivery_approach;
  v_to_cadence := case p_to when 'flow' then 'flow' when 'step_by_step' then null else 'sprints' end;
  perform set_config('app.today', p_today::text, true);
  perform set_config('app.converting', 'on', true);
  perform 1 from public.plan_task t where t.project_id = pr.id for update;
  select coalesce(jsonb_object_agg(t.id, app.row_shape(t)), '{}') into v_before from public.plan_task t where t.project_id = pr.id;
  select * into v_last from public.approach_change a where a.project_id = pr.id order by a.converted_at desc, a.id desc limit 1;
  -- The estimates and releases items had when the work last stopped running in sprints.
  if v_last.id is not null and v_last.to_approach = 'predictive' then
    select coalesce(jsonb_object_agg(e->>'id', e->'before'), '{}') into v_restore
    from jsonb_array_elements(v_last.changes) e where e ? 'before' and (e->'before'->>'rank') is not null;
  end if;

  if v_from = 'step_by_step' then
    -- How the work runs: as it was kept when it last stopped running so, or the defaults.
    v_kept := case when v_last.id is not null and v_last.to_approach = 'predictive' then v_last.kept end;
    v_weeks := coalesce((v_plan->>'sprintWeeks')::smallint, (v_kept->'setup'->>'sprintWeeks')::smallint, 2);
    update public.project set approach = v_to_approach, approach_chosen_at = now(), approach_chosen_by = app.user_id() where id = pr.id;
    insert into public.agile_setup (project_id, org_id, cadence, sprint_weeks, estimates, client_part, product_owner_id, team_lead_id, definition_of_done)
    values (pr.id, pr.org_id, v_to_cadence, v_weeks, coalesce(v_kept->'setup'->>'estimates', 'points'), coalesce(v_kept->'setup'->>'clientPart', 'our_side'),
      case when app.valid_product_owner(pr.id, (v_kept->'setup'->>'productOwnerId')::uuid, coalesce(v_kept->'setup'->>'clientPart', 'our_side'))
        then (v_kept->'setup'->>'productOwnerId')::uuid end,
      case when app.valid_team_lead(pr.id, (v_kept->'setup'->>'teamLeadId')::uuid) then (v_kept->'setup'->>'teamLeadId')::uuid end,
      coalesce(v_kept->'setup'->'definitionOfDone', '[]'));
    if jsonb_typeof(v_kept->'columns') = 'array' then
      insert into public.board_column (id, org_id, project_id, position, name, preset, category, item_limit)
      select (cl->>'id')::uuid, pr.org_id, pr.id, (cl->>'position')::smallint, cl->>'name', cl->>'preset', (cl->>'category')::task_status,
        -- A board kept from sprints comes back to continuous flow with its limit on In progress, as a flow board starts (section 14.1).
        coalesce((cl->>'limit')::smallint, case when v_to_cadence = 'flow' and v_kept->'setup'->>'cadence' is distinct from 'flow' and cl->>'preset' = 'in_progress'
          then (select (d->>'limit')::smallint from jsonb_array_elements(app.default_columns('flow')) d where d->>'preset' = 'in_progress') end)
      from jsonb_array_elements(v_kept->'columns') cl;
    else
      insert into public.board_column (id, org_id, project_id, position, name, preset, category, item_limit)
      select app.uuidv7(), pr.org_id, pr.id, (cl.n - 1)::smallint, cl.x->>'name', cl.x->>'preset', (cl.x->>'category')::task_status, (cl.x->>'limit')::smallint
      from jsonb_array_elements(app.default_columns(v_to_cadence)) with ordinality as cl(x, n);
    end if;
  elsif v_from = 'mixed' and p_to = 'sprints' then
    v_weeks := s.sprint_weeks;
    update public.project set approach = 'agile', approach_chosen_at = now(), approach_chosen_by = app.user_id() where id = pr.id;
  else
    v_weeks := s.sprint_weeks;
  end if;
  v_per_sprint := v_weeks * cardinality(pr.working_weekdays);

  -- The sprints laid out, in date order, each by its key.
  if jsonb_typeof(coalesce(v_plan->'sprints', '[]')) <> 'array'
     or (p_to not in ('sprints', 'mixed') and jsonb_array_length(coalesce(v_plan->'sprints', '[]')) > 0)
     or (v_from = 'flow' and p_to = 'sprints' and jsonb_array_length(coalesce(v_plan->'sprints', '[]')) <> 1)
     or (v_from = 'mixed' and jsonb_array_length(coalesce(v_plan->'sprints', '[]')) > 0 and p_to <> 'sprints') then
    raise exception 'badPlan' using errcode = '22023', detail = 'Sprints are laid out only when the work comes to run in sprints.';
  end if;
  if v_from = 'flow' then update public.agile_setup set cadence = 'sprints' where project_id = pr.id; end if;
  for c in select e, (e->>'startsOn')::date as starts_on from jsonb_array_elements(coalesce(v_plan->'sprints', '[]')) e order by (e->>'startsOn')::date loop
    if (c.e->>'key') is null or v_keys ? (c.e->>'key') then raise exception 'badPlan' using errcode = '22023'; end if;
    if (c.e->>'phaseId') is not null and (p_to <> 'mixed' or not (coalesce(v_plan->'phases', '[]') ? (c.e->>'phaseId'))) then
      raise exception 'badPlan' using errcode = '22023', detail = 'A sprint sits in a phase chosen to run in sprints.';
    end if;
    if p_to = 'mixed' and (c.e->>'phaseId') is null then raise exception 'badPlan' using errcode = '22023'; end if;
    v_sprint := app.uuidv7();
    insert into public.sprint (id, org_id, project_id, starts_on, ends_on, phase_id, created_by)
    values (v_sprint, pr.org_id, pr.id, c.starts_on, (c.e->>'endsOn')::date, null, app.user_id());
    v_keys := v_keys || jsonb_build_object(c.e->>'key', jsonb_build_object('id', v_sprint, 'phaseId', c.e->>'phaseId'));
    v_added := v_added + 1;
  end loop;

  if p_to = 'mixed' then
    if jsonb_typeof(coalesce(v_plan->'phases', 'null')) <> 'array' or jsonb_array_length(v_plan->'phases') = 0 then
      raise exception 'badPlan' using errcode = '22023', detail = 'Mixed work runs in sprints in the phases chosen.';
    end if;
    for r in select t.* from public.plan_task t where t.project_id = pr.id and t.id::text in (select jsonb_array_elements_text(v_plan->'phases')) order by t.position, t.id loop
      if r.parent_id is not null or r.duration = 0 or r.in_sprints or r.kind <> 'task' then
        raise exception 'notAPhase' using errcode = '22023', detail = 'A phase that runs in sprints is a row at the top that is not a milestone.';
      end if;
      select count(*) into v_n from jsonb_each(v_keys) k where k.value->>'phaseId' = r.id::text;
      if v_n = 0 then raise exception 'badPlan' using errcode = '22023', detail = 'A phase runs in sprints with its sprints laid out.'; end if;
      -- A milestone it holds moves out, to follow it.
      v_k := 0;
      for ch in select t.id from public.plan_task t where t.parent_id = r.id and t.duration = 0 order by t.position, t.id loop
        v_k := v_k + 1;
        update public.plan_task set parent_id = null, position = r.position + v_k, updated_at = now(), version = version + 1 where id = ch.id;
      end loop;
      update public.plan_task set in_sprints = true, planned_sprints = v_n, original_duration = coalesce(original_duration, duration),
        duration = least(3650, v_n * v_per_sprint), updated_at = now(), version = version + 1
      where id = r.id;
      update public.sprint y set phase_id = r.id where y.id in (select (k.value->>'id')::uuid from jsonb_each(v_keys) k where k.value->>'phaseId' = r.id::text);
    end loop;
    if (select count(*) from public.plan_task t where t.project_id = pr.id and t.id::text in (select jsonb_array_elements_text(v_plan->'phases'))) <> jsonb_array_length(v_plan->'phases') then
      raise exception 'notAPhase' using errcode = '22023';
    end if;
    -- Each row in a chosen phase becomes a backlog item, in the order it had in the backlog before, else the outline's.
    for r in select t.*, k.value->'id' as sprint_ref from public.plan_task t
             join public.plan_task ph on ph.id = t.parent_id and ph.in_sprints
             left join jsonb_each(v_keys) k on k.key = v_place->>t.id::text
             where t.project_id = pr.id and t.duration > 0
             order by v_restore->t.id::text->>'rank' collate "C" nulls last, ph.position, t.position, t.id loop
      if (v_place ? r.id::text) then
        if r.sprint_ref is null or (select k.value->>'phaseId' from jsonb_each(v_keys) k where k.key = v_place->>r.id::text) is distinct from r.parent_id::text then
          raise exception 'badPlacement' using errcode = '22023', detail = 'An item takes a sprint of its own phase.';
        end if;
        v_used := v_used + 1;
      end if;
      update public.plan_task t
      set original_duration = coalesce(t.original_duration, t.duration), sprint_id = (r.sprint_ref #>> '{}')::uuid,
          estimate = (v_restore->t.id::text->>'estimate')::numeric,
          release_id = (select rl.id from public.release rl where rl.id = (v_restore->t.id::text->>'releaseId')::uuid and rl.project_id = pr.id),
          updated_at = now(), version = t.version + 1
      where t.id = r.id;
    end loop;
  elsif p_to in ('sprints', 'flow') and v_from in ('step_by_step', 'mixed') then
    -- Each step-by-step phase becomes an epic holding its rows; a top-level task becomes an item.
    for r in select t.*, exists (select 1 from public.plan_task y where y.parent_id = t.id) as holds
             from public.plan_task t where t.project_id = pr.id and t.parent_id is null and not t.in_sprints and t.duration > 0
             order by t.position, t.id loop
      if r.holds then
        v_k := 0;
        for ch in select t.id from public.plan_task t where t.parent_id = r.id and t.duration = 0 order by t.position, t.id loop
          v_k := v_k + 1;
          update public.plan_task set parent_id = null, position = r.position + v_k, updated_at = now(), version = version + 1 where id = ch.id;
        end loop;
        update public.plan_task set kind = 'epic', updated_at = now(), version = version + 1 where id = r.id;
      end if;
    end loop;
    for r in select t.*, k.value->'id' as sprint_ref from public.plan_task t
             left join public.plan_task ep on ep.id = t.parent_id
             left join jsonb_each(v_keys) k on k.key = v_place->>t.id::text
             where t.project_id = pr.id and t.duration > 0 and t.kind = 'task' and not t.in_sprints and t.backlog_rank is null
               and ((t.parent_id is null and not exists (select 1 from public.plan_task y where y.parent_id = t.id)) or ep.kind = 'epic')
             order by v_restore->t.id::text->>'rank' collate "C" nulls last, coalesce(ep.position, t.position), t.parent_id nulls first, t.position, t.id loop
      if (v_place ? r.id::text) then
        if r.sprint_ref is null or (r.sprint_ref #>> '{}') is null then raise exception 'badPlacement' using errcode = '22023'; end if;
        v_used := v_used + 1;
      end if;
      update public.plan_task t
      set original_duration = coalesce(t.original_duration, t.duration), sprint_id = (r.sprint_ref #>> '{}')::uuid,
          estimate = (v_restore->t.id::text->>'estimate')::numeric,
          release_id = (select rl.id from public.release rl where rl.id = (v_restore->t.id::text->>'releaseId')::uuid and rl.project_id = pr.id),
          updated_at = now(), version = t.version + 1
      where t.id = r.id;
    end loop;
  end if;
  if v_used <> (select count(*) from jsonb_object_keys(v_place)) then
    raise exception 'badPlacement' using errcode = '22023', detail = 'Only rows becoming backlog items are placed in sprints.';
  end if;

  -- The sprints end: the active one is closed as on its last day, and the planned ones are ended.
  if v_from in ('sprints', 'mixed') and p_to in ('flow', 'step_by_step') then
    if exists (select 1 from public.sprint y where y.project_id = pr.id and y.state = 'planned') and v_ended_reason is null then
      raise exception 'badPlan' using errcode = '22023', detail = 'Ending a sprint needs its reason.';
    end if;
    select * into x from public.sprint y where y.project_id = pr.id and y.state = 'active';
    if x.id is not null then
      select * into c from app.sprint_counts(x.id, true);
      update public.sprint set state = 'closed', closed_by = app.user_id(), closed_at = now(), closed_on = p_today,
        done_items = c.items, done_points = c.points, done_unestimated = c.unestimated
      where id = x.id;
      v_ended := v_ended + 1;
      if p_to = 'flow' then
        perform set_config('app.item_cause', 'close', true);
        update public.plan_task t set sprint_id = null, updated_at = now(), version = t.version + 1
        where t.sprint_id = x.id and t.backlog_rank is not null and t.status <> 'done';
      end if;
    end if;
    if p_to = 'flow' then
      perform set_config('app.item_cause', 'cancel', true);
      update public.plan_task t set sprint_id = null, updated_at = now(), version = t.version + 1
      where t.sprint_id in (select y.id from public.sprint y where y.project_id = pr.id and y.state = 'planned');
    end if;
    perform set_config('app.item_cause', '', true);
    with ended as (
      update public.sprint set state = 'cancelled', cancelled_by = app.user_id(), cancelled_at = now(), cancel_reason = left(v_ended_reason, 500)
      where project_id = pr.id and state = 'planned' returning 1)
    select v_ended + count(*) into v_ended from ended;
  end if;

  if p_to = 'flow' and v_from = 'sprints' then
    update public.agile_setup set cadence = 'flow' where project_id = pr.id;
  elsif v_from = 'flow' and p_to = 'sprints' then
    -- One new sprint holds the items in progress.
    update public.plan_task t set sprint_id = (select (k.value->>'id')::uuid from jsonb_each(v_keys) k limit 1), updated_at = now(), version = t.version + 1
    where t.project_id = pr.id and t.backlog_rank is not null and t.status = 'in_progress';
  end if;

  if p_to = 'step_by_step' then
    update public.project set approach = 'predictive', approach_chosen_at = now(), approach_chosen_by = app.user_id() where id = pr.id;
    -- Phases stop running in sprints first, so an epic in one becomes a phase where it stands: made a task
    -- while its phase still ran in sprints, it would take a place in the backlog and leave the phase.
    update public.plan_task t set in_sprints = false, planned_sprints = null, duration = coalesce(t.original_duration, t.duration), original_duration = null,
      updated_at = now(), version = t.version + 1
    where t.project_id = pr.id and t.in_sprints;
    update public.plan_task t set kind = 'task', updated_at = now(), version = t.version + 1 where t.project_id = pr.id and t.kind = 'epic';
    -- An item never in a sprint, with no duration of its own from before, waits under "Not yet scheduled".
    if exists (select 1 from public.plan_task t where t.project_id = pr.id and t.backlog_rank is not null and t.sprint_id is null and t.original_duration is null) then
      if v_unscheduled_name is null or length(v_unscheduled_name) > 300 then raise exception 'badPlan' using errcode = '22023'; end if;
      v_unscheduled := app.uuidv7();
      insert into public.plan_task (id, org_id, project_id, parent_id, position, name, duration, created_by)
      values (v_unscheduled, pr.org_id, pr.id, null,
        (select coalesce(max(t.position) + 1024, 0) from public.plan_task t where t.project_id = pr.id and t.parent_id is null),
        v_unscheduled_name, 1, app.user_id());
      v_made := v_made || v_unscheduled;
    end if;
    v_k := 0;
    for r in select t.*, x2.starts_on as sprint_start from public.plan_task t left join public.sprint x2 on x2.id = t.sprint_id
             where t.project_id = pr.id and t.backlog_rank is not null order by t.backlog_rank collate "C", t.id loop
      v_k := v_k + 1;
      update public.plan_task t
      set kind = 'task', sprint_id = null, release_id = null, estimate = null, backlog_rank = null, board_column_id = null,
          duration = coalesce(t.original_duration, case when r.sprint_id is not null then greatest(1, app.sprint_workdays(r.sprint_id)) end, 1),
          constraint_type = case when r.sprint_id is not null and t.mode = 'auto' then 'SNET' else t.constraint_type end,
          constraint_date = case when r.sprint_id is not null and t.mode = 'auto' then r.sprint_start else t.constraint_date end,
          parent_id = case when r.sprint_id is null and t.original_duration is null then v_unscheduled else t.parent_id end,
          position = case when r.sprint_id is null and t.original_duration is null then v_k * 1024 else t.position end,
          original_duration = null, updated_at = now(), version = t.version + 1
      where t.id = r.id;
    end loop;
    -- Milestones the conversions since the work left Step by step moved out of their phases go back under them, where they first were.
    for ch in select distinct on (e->>'id') (e->>'id')::uuid as id, (e->'before'->>'parentId')::uuid as parent_id, (e->'before'->>'position')::integer as position
              from public.approach_change ac, jsonb_array_elements(ac.changes) e
              where ac.project_id = pr.id
                and ac.converted_at > coalesce((select max(y.converted_at) from public.approach_change y where y.project_id = pr.id and y.to_approach = 'predictive'), '-infinity')
                and (e->'before'->>'parentId') is not null and (e->'before'->>'duration')::integer = 0
              order by e->>'id', ac.converted_at, ac.id loop
      update public.plan_task t set parent_id = ch.parent_id, position = ch.position, updated_at = now(), version = t.version + 1
      where t.id = ch.id and t.project_id = pr.id and t.parent_id is null and t.duration = 0
        and exists (select 1 from public.plan_task p where p.id = ch.parent_id and p.project_id = pr.id and p.duration > 0);
    end loop;
    -- How the work ran, kept with the conversion, and taken off the project.
    v_kept := jsonb_build_object(
      'setup', jsonb_build_object('cadence', s.cadence, 'sprintWeeks', s.sprint_weeks, 'estimates', s.estimates, 'clientPart', s.client_part,
        'productOwnerId', s.product_owner_id, 'teamLeadId', s.team_lead_id, 'definitionOfDone', s.definition_of_done),
      'columns', (select coalesce(jsonb_agg(jsonb_build_object('id', b.id, 'position', b.position, 'name', b.name, 'preset', b.preset, 'category', b.category,
                    'limit', b.item_limit) order by b.position), '[]') from public.board_column b where b.project_id = pr.id));
    delete from public.board_column where project_id = pr.id;
    delete from public.agile_setup where project_id = pr.id;
  else
    v_kept := null;
  end if;

  -- What changed: each row whose shape is not as it was, and each row added.
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'before', v_before->(t.id::text)) order by t.position, t.id), '[]'), count(*)
  into v_changes, v_rows
  from public.plan_task t where t.project_id = pr.id and v_before ? t.id::text and app.row_shape(t) is distinct from v_before->(t.id::text);
  v_changes := v_changes || coalesce((select jsonb_agg(jsonb_build_object('id', m, 'made', true)) from unnest(v_made) m), '[]');
  insert into public.approach_change (id, org_id, project_id, from_approach, from_cadence, to_approach, to_cadence, rows_changed, sprints_added, sprints_ended,
    changes, kept, converted_by, on_day)
  values (v_id, pr.org_id, pr.id, case when s.project_id is null then 'predictive' else pr.approach end, s.cadence, v_to_approach, v_to_cadence, v_rows + cardinality(v_made), v_added, v_ended,
    v_changes, v_kept, app.user_id(), p_today);
  perform set_config('app.converting', '', true);
  update public.project set updated_at = now(), version = version + 1 where id = pr.id;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pr.org_id, pr.id, app.user_id(), 'project.convert', 'approach_change', v_id,
    jsonb_strip_nulls(jsonb_build_object('from', v_from, 'to', p_to, 'rows', v_rows + cardinality(v_made), 'sprintsAdded', v_added, 'sprintsEnded', v_ended)));
  perform pg_notify('almodeer_plan', json_build_object('org', pr.org_id, 'project', pr.id)::text);
  return v_id;
end $$;

-- A person's stand-up for a working day of continuous flow (section 14.1): their own, or, from the
-- managers and the team lead, one recorded for them "as told". The person owns an item in a column of
-- category in progress, and each stuck item is one of theirs in progress. It changes until the day ends;
-- an answer the person gave themselves is not replaced by one recorded for them. Returns the answer and
-- its version.
create function app.answer_flow_standup(p_project uuid, p_person uuid, p_today_line text, p_stuck jsonb, p_today date)
returns table (answer_id uuid, version integer)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
#variable_conflict use_column
declare
  a public.standup_answer;
  v_self boolean := app.is_me(p_person);
  v_line text := nullif(btrim(coalesce(p_today_line, '')), '');
  v_stuck jsonb := coalesce(p_stuck, '[]');
  v_org uuid;
  v_id uuid;
  v_version integer;
begin
  select pr.org_id into v_org from public.project pr where pr.id = p_project and pr.org_id = app.org_id();
  if v_org is null or not app.can_see_project(p_project) then raise exception 'project not found' using errcode = 'P0002'; end if;
  if not v_self and not app.runs_sprints(p_project) then
    raise exception 'a person answers their own stand-up; the team lead and the managers record one for them' using errcode = '42501';
  end if;
  if not app.records_open(p_project, null) then raise exception 'notInFlow' using errcode = '22023'; end if;
  if p_today is null then raise exception 'the project date is required' using errcode = '23502'; end if;
  if not exists (select 1 from public.task_assignment ta join public.plan_task t on t.id = ta.task_id
                 where ta.person_id = p_person and t.project_id = p_project and t.backlog_rank is not null and t.status = 'in_progress') then
    raise exception 'nothingInProgress' using errcode = '22023';
  end if;
  if length(coalesce(v_line, '')) > 280 or not app.valid_stuck(v_stuck) then raise exception 'invalid answer' using errcode = '23514'; end if;
  if exists (select 1 from jsonb_array_elements(v_stuck) j
             where not exists (select 1 from public.task_assignment ta join public.plan_task t on t.id = ta.task_id
                               where t.id = (j->>'taskId')::uuid and ta.person_id = p_person and t.project_id = p_project
                                 and t.backlog_rank is not null and t.status = 'in_progress')) then
    raise exception 'stuckNotTheirs' using errcode = '22023';
  end if;
  v_stuck := (select coalesce(jsonb_agg(jsonb_build_object('taskId', j->>'taskId', 'line', btrim(j->>'line')) order by n), '[]')
              from jsonb_array_elements(v_stuck) with ordinality as l(j, n));
  perform pg_advisory_xact_lock(hashtextextended(p_project::text || p_person::text || p_today::text, 0));
  select * into a from public.standup_answer s where s.project_id = p_project and s.sprint_id is null and s.person_id = p_person and s.on_day = p_today for update;
  if a.id is null then
    v_id := app.uuidv7();
    insert into public.standup_answer (id, org_id, project_id, sprint_id, person_id, on_day, today_line, stuck, recorded_by, as_told)
    values (v_id, v_org, p_project, null, p_person, p_today, v_line, v_stuck, app.user_id(), not v_self)
    returning standup_answer.version into v_version;
  else
    if not a.as_told and not v_self then raise exception 'answeredByThem' using errcode = '22023'; end if;
    update public.standup_answer s set today_line = v_line, stuck = v_stuck, recorded_by = app.user_id(), as_told = not v_self, at = now()
    where s.id = a.id returning s.id, s.version into v_id, v_version;
  end if;
  return query select v_id, v_version;
end $$;

-- The stand-up's summary for a day of continuous flow, for the managers, the team lead and the team
-- members of our side: as app.standup_summary, with everyone who owns an item in progress asked. Never
-- who has not answered (decision D6).
create function app.flow_standup_summary(p_project uuid, p_day date)
returns table (answers jsonb, answered integer, expected integer, still_to_come integer, stuck_items integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with x as (
    select pr.id from public.project pr where pr.id = p_project and pr.org_id = app.org_id() and app.reads_team_records(pr.id) and app.records_open(pr.id, null)),
  asked as (
    select distinct ta.person_id from x
    join public.plan_task t on t.project_id = x.id and t.backlog_rank is not null and t.status = 'in_progress'
    join public.task_assignment ta on ta.task_id = t.id),
  given as (
    select a.*, pe.name as person_name, u.name as recorded_by_name from x
    join public.standup_answer a on a.project_id = x.id and a.sprint_id is null and a.on_day = p_day
    join public.person pe on pe.id = a.person_id
    join public.app_user u on u.id = a.recorded_by)
  select
    coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'personId', g.person_id, 'name', g.person_name, 'at', g.at,
                'todayLine', g.today_line, 'stuck', g.stuck, 'asTold', g.as_told, 'recordedBy', g.recorded_by_name)
              order by jsonb_array_length(g.stuck) = 0, g.at, g.id) from given g), '[]'),
    (select count(*)::integer from given g where g.person_id in (select person_id from asked)),
    (select count(*)::integer from asked),
    (select count(*)::integer from asked a where a.person_id not in (select g.person_id from given g)),
    (select count(distinct j->>'taskId')::integer from given g, jsonb_array_elements(g.stuck) j)
  from x
$$;

-- The agile part of the status evidence (migration 0045), with, in continuous flow, the day each item
-- that is done was last finished, which items finished per week count. An item finishes when a move made
-- here takes it into done: one that came in from Jira already done, and has not been moved since, has not
-- finished here (section 16: Jira's history is not the team's pace). A project in sprints gets the
-- evidence it got before, with the same fingerprint.
create or replace function app.agile_evidence(p uuid) returns jsonb
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select jsonb_build_object(
    'cadence', s.cadence, 'sprintWeeks', s.sprint_weeks, 'estimates', s.estimates,
    'sprints', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'number', x.number, 'phaseId', x.phase_id, 'startsOn', x.starts_on,
                  'endsOn', x.ends_on, 'state', x.state, 'startedOn', x.started_on, 'closedOn', x.closed_on, 'plannedItems', x.planned_items,
                  'plannedPoints', x.planned_points, 'plannedUnestimated', x.planned_unestimated, 'doneItems', x.done_items,
                  'donePoints', x.done_points, 'doneUnestimated', x.done_unestimated) order by x.number), '[]')
                from public.sprint x where x.project_id = p),
    'releases', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'number', r.number, 'milestoneId', r.milestone_id,
                   'plannedOn', r.planned_on, 'deliveredOn', r.delivered_on) order by r.number), '[]')
                 from public.release r where r.project_id = p),
    'phases', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'plannedSprints', t.planned_sprints) order by t.id), '[]')
               from public.plan_task t where t.project_id = p and t.in_sprints),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'kind', t.kind, 'inBacklog', t.backlog_rank is not null, 'sprintId', t.sprint_id,
                'releaseId', t.release_id, 'estimate', t.estimate, 'status', t.status) order by t.id), '[]')
              from public.plan_task t where t.project_id = p and (t.kind <> 'task' or t.backlog_rank is not null)),
    'baselineReleases', (select b.releases from public.plan_baseline b where b.project_id = p order by b.saved_at desc, b.id desc limit 1))
    || case when s.cadence = 'flow' then jsonb_build_object('finished', (
         select coalesce(jsonb_agg(jsonb_build_object('id', f.task_id, 'on', f.on_day) order by f.task_id), '[]')
         from (select distinct on (y.task_id) y.task_id, y.on_day, y.cause
               from (select st.task_id, st.on_day, st.at, st.id, st.status, st.cause, lag(st.status) over (partition by st.task_id order by st.at, st.id) as before
                     from public.item_state st where st.project_id = p) y
               join public.plan_task t on t.id = y.task_id and t.status = 'done' and t.backlog_rank is not null
               where y.status = 'done' and y.before is distinct from 'done'
               order by y.task_id, y.at desc, y.id desc) f
         where f.cause <> 'jira')) else '{}' end
  from public.agile_setup s where s.project_id = p
$$;

-- Privileges. Conversions are read by the managers and written only by app.convert_approach.
revoke execute on all functions in schema app from public;
grant execute on function
  app.works_agile(uuid),
  app.work_cadence(uuid),
  app.records_open(uuid, uuid),
  app.create_project(text, text, text, text, date, date, delivery_approach, text, uuid, jsonb, text),
  app.convert_approach(uuid, integer, text, jsonb, date),
  app.answer_flow_standup(uuid, uuid, text, jsonb, date),
  app.flow_standup_summary(uuid, date)
  to almodeer_app;
grant select on approach_change to almodeer_app;
