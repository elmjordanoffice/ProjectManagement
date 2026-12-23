-- Phase 4a, the time machine "What if…" (docs/foresight.md section 6; docs/architecture.md section
-- 3.16; decisions E95 to E97).
--
-- A scenario is a named set of changes from a fixed list, worked out by code on a copy of the plan in
-- memory (packages/domain/src/whatIf.ts). The database keeps the scenario, the plan's fingerprint when
-- it was worked out, and each task's version then, so applying is refused whole when a task it touches
-- has changed since. Nothing about a scenario writes to the plan until a manager applies it, through
-- `app.apply_scenario`, which writes the Schedule's own fields and the project calendar as one change;
-- `app.undo_scenario` puts them back, refused whole when any changed since. Scope, the budget, the
-- baseline and the contract's dates are never written here (E96).
--
-- A delay penalty's anchor (`penalty_anchor`) is the milestone a manager named, once, as the date the
-- confirmed penalty counts from (E97), written only through `app.set_penalty_anchor`, which checks it is
-- a milestone of the same project owed to a party.
--
-- At most 10 scenarios not applied are kept per project: a trigger counts them under the project's lock
-- on every insert, whichever way the row comes. An applied scenario does not count, and can be removed
-- from the list; its change stays in the Schedule and in the project's history.
--
-- Both tables are the project's managers' alone: the project manager and co-manager. No other role,
-- and no organisation owner or admin without one of those project roles, reads or writes a row.

-- The kinds of change a scenario may hold, at most 20 (section 6.2). Their fields are checked by the
-- server against the domain's schema; here, the shape and the kinds.
create function app.scenario_changes_ok(p jsonb) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select jsonb_typeof(p) = 'array'
     and jsonb_array_length(p) <= 20
     and octet_length(p::text) <= 20000
     and not exists (
       select 1 from jsonb_array_elements(p) c
       where jsonb_typeof(c) <> 'object'
          or c->>'kind' is null
          or c->>'kind' not in ('duration', 'start', 'dependency', 'assumption', 'duty', 'overlap', 'daysOff', 'weekdays', 'defer', 'cost'))
$$;

create table scenario (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  name text not null check (length(btrim(name)) between 1 and 80 and name = btrim(name)),
  changes jsonb not null default '[]' check (app.scenario_changes_ok(changes)),
  -- "If the rest goes to plan" or "At the pace so far".
  base text not null default 'plan' check (base in ('plan', 'pace')),
  -- The plan's fingerprint when it was worked out (app.plan_fingerprint), and each task's and link's
  -- version and the project calendar then, which applying checks the tasks it touches against.
  fingerprint char(32) not null check (fingerprint ~ '^[0-9a-f]{32}$'),
  basis jsonb not null check (jsonb_typeof(basis) = 'object'),
  worked_out_at timestamptz not null default now(),
  -- The project's day it was worked out on.
  worked_out_on date not null,
  state text not null default 'draft' check (state in ('draft', 'applied', 'undone')),
  applied_by uuid references app_user(id),
  applied_at timestamptz,
  -- The project's day it was applied on (app.project_day), as the scenario reads "Applied on {date}".
  applied_on date,
  -- What applying wrote, so undo can put it back: each task's fields before and after with the
  -- version it left, each link's, and the calendar's.
  applied jsonb check (applied is null or jsonb_typeof(applied) = 'object'),
  undone_by uuid references app_user(id),
  undone_at timestamptz,
  undone_on date,
  made_by uuid not null references app_user(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (org_id, id),
  unique (project_id, id),
  check (state = 'draft' or (applied_by is not null and applied_at is not null and applied_on is not null and applied is not null)),
  check ((state = 'undone') = (undone_by is not null and undone_at is not null and undone_on is not null))
);
create index scenario_project_idx on scenario(project_id, created_at);

create table penalty_anchor (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  -- A confirmed delay penalty of the contract.
  penalty_id uuid not null references contract_item(id) on delete cascade,
  -- A milestone owed to a party, whose contract date the delay counts from. Held by id, with no key to
  -- plan_task: deleting the milestone and undoing it (app.delete_tasks, app.restore_tasks) brings it back
  -- with the same id, so the answer given once still stands; while the milestone is gone the time
  -- machine reads no anchor and asks again.
  task_id uuid not null,
  set_by uuid not null references app_user(id),
  set_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (org_id, id),
  unique (project_id, penalty_id)
);

alter table scenario enable row level security;
alter table penalty_anchor enable row level security;

-- The managers read and keep their scenarios; while a scenario is a draft they change it, and they
-- remove any, an applied one included: what applying wrote stays in the Schedule and its history.
-- Applying and undoing go through the functions below, which alone set its state.
create policy scenario_select on scenario for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy scenario_insert on scenario for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and state = 'draft' and applied is null and made_by = app.user_id());
create policy scenario_update on scenario for update
  using (org_id = app.org_id() and app.manages_project(project_id) and state = 'draft')
  with check (org_id = app.org_id() and app.manages_project(project_id) and state = 'draft');
create policy scenario_delete on scenario for delete using (org_id = app.org_id() and app.manages_project(project_id));

-- At most 10 scenarios not applied per project, counted under the project's lock, so two made at once
-- cannot make 11, and a row inserted directly is held to it as one saved through app.save_scenario.
create function app.scenario_limit() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.project_id::text || 'scenario', 0));
  if (select count(*) from public.scenario s where s.project_id = new.project_id and s.state <> 'applied') >= 10 then
    raise exception 'tooMany' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger scenario_limit before insert on scenario for each row execute function app.scenario_limit();

-- Read by the managers; written only through app.set_penalty_anchor, which checks the milestone.
create policy penalty_anchor_select on penalty_anchor for select using (org_id = app.org_id() and app.manages_project(project_id));

-- The task each open, confirmed dependency and assumption is linked to (the first link made, as the time
-- machine reads it): what a scenario's hold or slip lands on. Null for an entry linked to no task.
create function app.scenario_records(p_project uuid) returns jsonb
language sql stable set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(jsonb_object_agg(e.id, (
    select coalesce(case when l.from_type = 'plan_task' then l.from_id end, case when l.to_type = 'plan_task' then l.to_id end)
    from public.record_link l
    where l.project_id = e.project_id and ((l.from_id = e.id and l.to_type = 'plan_task') or (l.to_id = e.id and l.from_type = 'plan_task'))
    order by l.created_at limit 1)), '{}'::jsonb)
  from public.register_entry e
  where e.project_id = p_project and e.kind in ('dependency', 'assumption') and e.state = 'confirmed' and e.status = 'open'
$$;

-- The plan's fingerprint: everything the Schedule is worked out from (each task's scheduling fields,
-- progress and version, each link, the project calendar and the latest baseline) and the task each
-- dependency and assumption is linked to, as md5. Read as the caller, so it covers only what they see;
-- the time machine is the managers', who see all of it.
create function app.plan_fingerprint(p_project uuid) returns char(32)
language sql stable set search_path = pg_catalog, public, pg_temp as $$
  select md5(concat_ws('|',
    (select string_agg(concat_ws(',', t.id, t.parent_id, t.position, t.duration, t.mode, t.manual_start, t.constraint_type, t.constraint_date,
                                 t.deadline, t.percent_complete, t.status, t.version), ';' order by t.id)
     from public.plan_task t where t.project_id = p_project),
    (select string_agg(concat_ws(',', l.id, l.predecessor_id, l.successor_id, l.type, l.lag, l.lag_unit), ';' order by l.id)
     from public.task_link l where l.project_id = p_project),
    (select concat_ws(',', p.starts_on, p.finishes_on, p.working_weekdays::text, p.holidays::text) from public.project p where p.id = p_project),
    (select b.id::text from public.plan_baseline b where b.project_id = p_project order by b.saved_at desc limit 1),
    app.scenario_records(p_project)::text))::char(32)
$$;

-- What a scenario is checked against when applied: each task's and link's version, the task each
-- dependency and assumption is linked to, and the calendar.
create function app.scenario_basis(p_project uuid) returns jsonb
language sql stable set search_path = pg_catalog, public, pg_temp as $$
  select jsonb_build_object(
    'tasks', coalesce((select jsonb_object_agg(t.id, t.version) from public.plan_task t where t.project_id = p_project), '{}'::jsonb),
    'links', coalesce((select jsonb_object_agg(l.id, l.version) from public.task_link l where l.project_id = p_project), '{}'::jsonb),
    'records', app.scenario_records(p_project),
    'calendar', (select jsonb_build_object('workingWeekdays', to_jsonb(p.working_weekdays), 'holidays', to_jsonb(p.holidays::text[])) from public.project p where p.id = p_project))
$$;

-- Saves a scenario as worked out now: made new when p_id is null, or changed at the version the
-- manager read, while it is not applied. At most 10 not applied are kept per project (the trigger
-- scenario_limit); an eleventh is refused ('tooMany') so the app can offer the oldest unapplied one for
-- removal. Returns its id and version, or null when it changed elsewhere.
create function app.save_scenario(p_project uuid, p_id uuid, p_version integer, p_name text, p_changes jsonb, p_base text, p_on date)
returns table (id uuid, version integer)
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_org uuid;
begin
  if not app.manages_project(p_project) then
    raise exception 'notAllowed' using errcode = '42501';
  end if;
  select pr.org_id into v_org from public.project pr where pr.id = p_project and pr.org_id = app.org_id();
  if v_org is null then raise exception 'notAllowed' using errcode = '42501'; end if;
  if p_id is null then
    return query
      insert into public.scenario as s (id, org_id, project_id, name, changes, base, fingerprint, basis, worked_out_on, made_by)
      values (app.uuidv7(), v_org, p_project, btrim(p_name), p_changes, p_base, app.plan_fingerprint(p_project), app.scenario_basis(p_project), p_on, app.user_id())
      returning s.id, s.version;
  else
    return query
      -- Worked out again, a scenario whose apply was undone is a draft once more; the history keeps both.
      update public.scenario s set name = btrim(p_name), changes = p_changes, base = p_base, fingerprint = app.plan_fingerprint(p_project),
             basis = app.scenario_basis(p_project), worked_out_at = now(), worked_out_on = p_on, state = 'draft', applied_by = null, applied_at = null,
             applied_on = null, applied = null, undone_by = null, undone_at = null, undone_on = null, updated_at = now(), version = s.version + 1
      where s.id = p_id and s.project_id = p_project and s.version = p_version and s.state <> 'applied'
      returning s.id, s.version;
  end if;
end $$;

-- Who last changed a task of the plan after a moment, by name, from the project's history; null when
-- the latest change names no one (the worker, the seed, a migration) or the history holds none. Strictly
-- after: the moment is the scenario's own working out or applying, whose rows are not a later change.
create function app.changed_by(p_task uuid, p_since timestamptz) returns text
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select u.name
  from (select a.actor_user_id from public.audit_event a
        where a.subject_id = p_task and a.at > p_since and a.action like 'plan_task.%'
        order by a.at desc, a.id desc limit 1) latest
  left join public.app_user u on u.id = latest.actor_user_id
$$;

-- Applies a scenario's Schedule changes as one change (section 6.7). `p_edits` holds what the server
-- worked out from the scenario on the plan as it is now: each task's new duration, start-no-earlier-than
-- date or manual start, each link's new predecessor, type and lag (two tasks run side by side), and
-- the calendar's working weekdays and holidays.
-- Refused whole, with each task named and who changed it, when any task it touches (a task it edits,
-- or the task after a link it edits), the task a dependency or assumption it holds is linked to, or the
-- calendar changed since the scenario was worked out. `p_version` is the scenario's version the edits
-- were worked out from: a save since refuses it ('changedElsewhere').
-- Returns {ok, changed} or {ok, tasks}.
create function app.apply_scenario(p_scenario uuid, p_version integer, p_edits jsonb) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  s public.scenario;
  e jsonb;
  t public.plan_task;
  l public.task_link;
  pr public.project;
  v_changed jsonb := '[]';
  v_tasks jsonb := '[]';
  v_links jsonb := '[]';
  v_calendar jsonb := null;
  v_version integer;
  v_touched uuid[] := '{}';
begin
  select * into s from public.scenario where id = p_scenario and org_id = app.org_id() for update;
  if s.id is null then raise exception 'notFound' using errcode = 'P0002'; end if;
  if not app.manages_project(s.project_id) then raise exception 'notAllowed' using errcode = '42501'; end if;
  if s.version is distinct from p_version then raise exception 'changedElsewhere' using errcode = '40001'; end if;
  if s.state = 'applied' then raise exception 'alreadyApplied' using errcode = '22023'; end if;
  if jsonb_typeof(p_edits->'tasks') <> 'array' or jsonb_typeof(p_edits->'links') <> 'array' then raise exception 'invalid' using errcode = '22023'; end if;
  select * into pr from public.project where id = s.project_id for update;

  -- A dependency or assumption it holds whose entry is now linked to another task, or to none: the
  -- hold or slip would land elsewhere than where it was worked out.
  for e in select * from jsonb_array_elements(s.changes) c where c->>'kind' in ('dependency', 'assumption') loop
    if (app.scenario_records(s.project_id)->>(e->>'entryId')) is distinct from (s.basis->'records'->>(e->>'entryId')) then
      v_changed := v_changed || jsonb_build_object('entryId', e->>'entryId', 'entry', true,
        'name', (select r.title from public.register_entry r where r.id = (e->>'entryId')::uuid and r.project_id = s.project_id));
    end if;
  end loop;

  -- The tasks it touches: those it edits, and those after the links it edits.
  for e in select * from jsonb_array_elements(p_edits->'tasks') loop
    v_touched := v_touched || (e->>'taskId')::uuid;
  end loop;
  for e in select * from jsonb_array_elements(p_edits->'links') loop
    select * into l from public.task_link where id = (e->>'linkId')::uuid and project_id = s.project_id for update;
    if l.id is null or (s.basis->'links'->>l.id::text)::integer is distinct from l.version then
      v_changed := v_changed || jsonb_build_object('taskId', l.successor_id, 'link', true);
    end if;
    if l.id is not null then v_touched := v_touched || l.successor_id; end if;
  end loop;
  for t in select * from public.plan_task where id = any (v_touched) and project_id = s.project_id order by id for update loop
    if (s.basis->'tasks'->>t.id::text)::integer is distinct from t.version then
      v_changed := v_changed || jsonb_build_object('taskId', t.id, 'name', t.name, 'by', app.changed_by(t.id, s.worked_out_at));
    end if;
  end loop;
  if (select count(*) from public.plan_task where id = any (v_touched) and project_id = s.project_id) <> (select count(distinct x) from unnest(v_touched) x) then
    v_changed := v_changed || jsonb_build_object('taskId', null, 'name', null, 'by', null, 'reason', 'gone');
  end if;
  if p_edits->'calendar' is not null and jsonb_typeof(p_edits->'calendar') = 'object'
     and (s.basis->'calendar'->'workingWeekdays' is distinct from to_jsonb(pr.working_weekdays)
          or s.basis->'calendar'->'holidays' is distinct from to_jsonb(pr.holidays::text[])) then
    v_changed := v_changed || jsonb_build_object('calendar', true);
  end if;
  if jsonb_array_length(v_changed) > 0 then
    return jsonb_build_object('ok', false, 'changed', v_changed);
  end if;

  for e in select * from jsonb_array_elements(p_edits->'tasks') loop
    select * into t from public.plan_task where id = (e->>'taskId')::uuid and project_id = s.project_id;
    if exists (select 1 from public.plan_task c where c.parent_id = t.id) then raise exception 'summaryRollsUp' using errcode = '22023'; end if;
    update public.plan_task set
      duration = coalesce((e->>'duration')::integer, t.duration),
      constraint_type = coalesce((e->>'constraintType')::constraint_type, t.constraint_type),
      constraint_date = case when e ? 'constraintDate' then (e->>'constraintDate')::date else t.constraint_date end,
      manual_start = case when e ? 'manualStart' then (e->>'manualStart')::date else t.manual_start end,
      version = version + 1, updated_at = now()
    where id = t.id
    returning version into v_version;
    v_tasks := v_tasks || jsonb_build_object('taskId', t.id, 'version', v_version,
      'before', jsonb_build_object('duration', t.duration, 'constraintType', t.constraint_type, 'constraintDate', t.constraint_date, 'manualStart', t.manual_start),
      'after', (select jsonb_build_object('duration', n.duration, 'constraintType', n.constraint_type, 'constraintDate', n.constraint_date, 'manualStart', n.manual_start)
                from public.plan_task n where n.id = t.id));
  end loop;
  for e in select * from jsonb_array_elements(p_edits->'links') loop
    select * into l from public.task_link where id = (e->>'linkId')::uuid;
    if not exists (select 1 from public.plan_task p where p.id = (e->>'predecessorId')::uuid and p.project_id = s.project_id) then
      raise exception 'invalid' using errcode = '22023';
    end if;
    update public.task_link set predecessor_id = (e->>'predecessorId')::uuid, type = (e->>'type')::link_type, lag = (e->>'lag')::integer,
           lag_unit = (e->>'lagUnit')::lag_unit, version = version + 1, updated_at = now()
    where id = l.id returning version into v_version;
    v_links := v_links || jsonb_build_object('linkId', l.id, 'version', v_version,
      'before', jsonb_build_object('predecessorId', l.predecessor_id, 'type', l.type, 'lag', l.lag, 'lagUnit', l.lag_unit),
      'after', jsonb_build_object('predecessorId', e->>'predecessorId', 'type', e->>'type', 'lag', (e->>'lag')::integer, 'lagUnit', e->>'lagUnit'));
  end loop;
  if p_edits->'calendar' is not null and jsonb_typeof(p_edits->'calendar') = 'object' then
    v_calendar := jsonb_build_object(
      'before', jsonb_build_object('workingWeekdays', to_jsonb(pr.working_weekdays), 'holidays', to_jsonb(pr.holidays::text[])),
      'after', jsonb_build_object('workingWeekdays', p_edits->'calendar'->'workingWeekdays', 'holidays', p_edits->'calendar'->'holidays'));
    update public.project set
      working_weekdays = (select array_agg(x::smallint order by x::smallint) from jsonb_array_elements_text(p_edits->'calendar'->'workingWeekdays') x),
      holidays = coalesce((select array_agg(x::date order by x::date) from jsonb_array_elements_text(p_edits->'calendar'->'holidays') x), '{}'),
      version = version + 1, updated_at = now()
    where id = s.project_id;
  end if;

  update public.scenario set state = 'applied', applied_by = app.user_id(), applied_at = now(), applied_on = app.project_day(s.project_id),
         undone_by = null, undone_at = null, undone_on = null,
         applied = jsonb_build_object('tasks', v_tasks, 'links', v_links, 'calendar', v_calendar), version = version + 1, updated_at = now()
  where id = s.id;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), s.org_id, s.project_id, app.user_id(), 'scenario.apply', 'scenario', s.id,
          jsonb_build_object('tasks', jsonb_array_length(v_tasks), 'links', jsonb_array_length(v_links), 'calendar', v_calendar is not null));
  return jsonb_build_object('ok', true, 'tasks', jsonb_array_length(v_tasks), 'links', jsonb_array_length(v_links), 'calendar', v_calendar is not null);
end $$;

-- Puts back what applying a scenario wrote, refused whole, with each task named and who changed it,
-- when any task, link or the calendar has changed since it was applied.
create function app.undo_scenario(p_scenario uuid) returns jsonb
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  s public.scenario;
  e jsonb;
  t public.plan_task;
  l public.task_link;
  pr public.project;
  v_changed jsonb := '[]';
begin
  select * into s from public.scenario where id = p_scenario and org_id = app.org_id() for update;
  -- A scenario removed from the list since it was applied has no undo left: its change stays in the Schedule.
  if s.id is null then raise exception 'notFound' using errcode = 'P0002'; end if;
  if not app.manages_project(s.project_id) then raise exception 'notAllowed' using errcode = '42501'; end if;
  if s.state <> 'applied' then raise exception 'notApplied' using errcode = '22023'; end if;
  select * into pr from public.project where id = s.project_id for update;
  for e in select * from jsonb_array_elements(s.applied->'tasks') loop
    select * into t from public.plan_task where id = (e->>'taskId')::uuid for update;
    if t.id is null or t.version <> (e->>'version')::integer then
      v_changed := v_changed || jsonb_build_object('taskId', e->>'taskId', 'name', t.name, 'by', case when t.id is null then null else app.changed_by(t.id, s.applied_at) end);
    end if;
  end loop;
  for e in select * from jsonb_array_elements(s.applied->'links') loop
    select * into l from public.task_link where id = (e->>'linkId')::uuid for update;
    if l.id is null or l.version <> (e->>'version')::integer then
      v_changed := v_changed || jsonb_build_object('taskId', l.successor_id, 'link', true);
    end if;
  end loop;
  if s.applied->'calendar' is not null and jsonb_typeof(s.applied->'calendar') = 'object'
     and (s.applied->'calendar'->'after'->'workingWeekdays' is distinct from to_jsonb(pr.working_weekdays)
          or s.applied->'calendar'->'after'->'holidays' is distinct from to_jsonb(pr.holidays::text[])) then
    v_changed := v_changed || jsonb_build_object('calendar', true);
  end if;
  if jsonb_array_length(v_changed) > 0 then
    return jsonb_build_object('ok', false, 'changed', v_changed);
  end if;

  for e in select * from jsonb_array_elements(s.applied->'tasks') loop
    update public.plan_task set
      duration = (e->'before'->>'duration')::integer,
      constraint_type = (e->'before'->>'constraintType')::constraint_type,
      constraint_date = (e->'before'->>'constraintDate')::date,
      manual_start = (e->'before'->>'manualStart')::date,
      version = version + 1, updated_at = now()
    where id = (e->>'taskId')::uuid;
  end loop;
  for e in select * from jsonb_array_elements(s.applied->'links') loop
    update public.task_link set predecessor_id = (e->'before'->>'predecessorId')::uuid, type = (e->'before'->>'type')::link_type,
           lag = (e->'before'->>'lag')::integer, lag_unit = (e->'before'->>'lagUnit')::lag_unit, version = version + 1, updated_at = now()
    where id = (e->>'linkId')::uuid;
  end loop;
  if s.applied->'calendar' is not null and jsonb_typeof(s.applied->'calendar') = 'object' then
    update public.project set
      working_weekdays = (select array_agg(x::smallint order by x::smallint) from jsonb_array_elements_text(s.applied->'calendar'->'before'->'workingWeekdays') x),
      holidays = coalesce((select array_agg(x::date order by x::date) from jsonb_array_elements_text(s.applied->'calendar'->'before'->'holidays') x), '{}'),
      version = version + 1, updated_at = now()
    where id = s.project_id;
  end if;
  update public.scenario set state = 'undone', undone_by = app.user_id(), undone_at = now(), undone_on = app.project_day(s.project_id),
         version = version + 1, updated_at = now() where id = s.id;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), s.org_id, s.project_id, app.user_id(), 'scenario.undo', 'scenario', s.id,
          jsonb_build_object('tasks', jsonb_array_length(s.applied->'tasks'), 'links', jsonb_array_length(s.applied->'links')));
  return jsonb_build_object('ok', true);
end $$;

-- Names, once, the milestone a confirmed delay penalty counts from: a milestone of the project owed to
-- a party, with a date. Changing it later keeps one anchor per penalty. Returns the anchor's id.
create function app.set_penalty_anchor(p_penalty uuid, p_task uuid) returns uuid
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_item public.contract_item;
  v_id uuid;
begin
  select * into v_item from public.contract_item where id = p_penalty and org_id = app.org_id();
  if v_item.id is null or not app.manages_project(v_item.project_id) then raise exception 'notAllowed' using errcode = '42501'; end if;
  if v_item.kind <> 'penalty' or v_item.review_status not in ('confirmed', 'corrected') then raise exception 'invalid' using errcode = '22023'; end if;
  if not exists (select 1 from public.plan_task t where t.id = p_task and t.project_id = v_item.project_id and t.duration = 0
                 and t.deadline is not null and t.owed_to_party_id is not null) then
    raise exception 'invalid' using errcode = '22023';
  end if;
  insert into public.penalty_anchor as a (id, org_id, project_id, penalty_id, task_id, set_by)
  values (app.uuidv7(), v_item.org_id, v_item.project_id, p_penalty, p_task, app.user_id())
  on conflict (project_id, penalty_id) do update set task_id = excluded.task_id, set_by = excluded.set_by, set_at = now(), version = a.version + 1
  returning a.id into v_id;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), v_item.org_id, v_item.project_id, app.user_id(), 'penalty_anchor.set', 'penalty_anchor', v_id, jsonb_build_object('penalty', p_penalty, 'task', p_task));
  return v_id;
end $$;

-- Privileges.
revoke execute on all functions in schema app from public;
grant execute on function
  app.scenario_changes_ok(jsonb),
  app.plan_fingerprint(uuid),
  app.scenario_records(uuid),
  app.scenario_basis(uuid),
  app.save_scenario(uuid, uuid, integer, text, jsonb, text, date),
  app.apply_scenario(uuid, integer, jsonb),
  app.undo_scenario(uuid),
  app.set_penalty_anchor(uuid, uuid)
  to almodeer_app;
-- app.changed_by is read by the two functions above only: it names who changed a task, from the history the managers do not read directly.

-- The policies above hold a scenario to its managers and to its draft; its state, and whatever applying wrote, change only through the functions.
grant select, insert, delete on scenario to almodeer_app;
grant update (name, changes, base, fingerprint, basis, worked_out_at, worked_out_on, updated_at, version) on scenario to almodeer_app;
grant select on penalty_anchor to almodeer_app;

-- An archived project is read-only (step 3h): both tables carry the guard.
select app.install_archive_guards();
