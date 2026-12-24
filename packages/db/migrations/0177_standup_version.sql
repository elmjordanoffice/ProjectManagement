-- Two people who record one person's stand-up at once don't wipe each other's words (docs/delivery-and-agile.md
-- section 10.1, docs/architecture.md section 4.2), from the third review of 24 December 2026.
--
-- An answer is saved whole: the line for the day and everything that is stuck. Saved over one that somebody changed
-- meanwhile, it took away what they had written, and neither was told. So it is saved over the version it was read at,
-- compared under the lock, and refused as changed elsewhere otherwise; and the day's summary gives each answer's version.
--
-- Who may do what doesn't change (tested in packages/db/test/agile.test.ts and apps/server/test/standup.test.ts).

-- As migration 0044 has it, and `p_version` is the version of the answer it was written over, null for none yet.
drop function app.answer_standup(uuid, uuid, text, jsonb, date);
create function app.answer_standup(p_sprint uuid, p_person uuid, p_today_line text, p_stuck jsonb, p_today date, p_version integer)
returns table (answer_id uuid, version integer)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
#variable_conflict use_column
declare
  x public.sprint;
  a public.standup_answer;
  v_self boolean := app.is_me(p_person);
  v_line text := nullif(btrim(coalesce(p_today_line, '')), '');
  v_stuck jsonb := coalesce(p_stuck, '[]');
  v_id uuid;
  v_version integer;
begin
  select * into x from public.sprint s where s.id = p_sprint and s.org_id = app.org_id();
  if x.id is null or not app.can_see_project(x.project_id) then raise exception 'sprint not found' using errcode = 'P0002'; end if;
  if not v_self and not app.runs_sprints(x.project_id) then
    raise exception 'a person answers their own stand-up; the team lead and the managers record one for them' using errcode = '42501';
  end if;
  if x.state <> 'active' then raise exception 'sprintNotActive' using errcode = '22023'; end if;
  if p_today is null or p_today not between x.starts_on and x.ends_on then raise exception 'notASprintDay' using errcode = '22023'; end if;
  if not exists (select 1 from public.task_assignment ta join public.plan_task t on t.id = ta.task_id
                 where ta.person_id = p_person and t.sprint_id = x.id and t.backlog_rank is not null) then
    raise exception 'notInSprint' using errcode = '22023';
  end if;
  if length(coalesce(v_line, '')) > 280 or not app.valid_stuck(v_stuck) then raise exception 'invalid answer' using errcode = '23514'; end if;
  if exists (select 1 from jsonb_array_elements(v_stuck) j
             where not exists (select 1 from public.task_assignment ta join public.plan_task t on t.id = ta.task_id
                               where t.id = (j->>'taskId')::uuid and ta.person_id = p_person and t.sprint_id = x.id)) then
    raise exception 'stuckNotTheirs' using errcode = '22023';
  end if;
  v_stuck := (select coalesce(jsonb_agg(jsonb_build_object('taskId', j->>'taskId', 'line', btrim(j->>'line')) order by n), '[]')
              from jsonb_array_elements(v_stuck) with ordinality as l(j, n));
  perform pg_advisory_xact_lock(hashtextextended(x.id::text || p_person::text || p_today::text, 0));
  select * into a from public.standup_answer s where s.sprint_id = x.id and s.person_id = p_person and s.on_day = p_today for update;
  if not v_self and a.id is not null and not a.as_told then raise exception 'answeredByThem' using errcode = '22023'; end if;
  if a.version is distinct from p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if a.id is null then
    v_id := app.uuidv7();
    insert into public.standup_answer (id, org_id, project_id, sprint_id, person_id, on_day, today_line, stuck, recorded_by, as_told)
    values (v_id, x.org_id, x.project_id, x.id, p_person, p_today, v_line, v_stuck, app.user_id(), not v_self)
    returning standup_answer.version into v_version;
  else
    update public.standup_answer s set today_line = v_line, stuck = v_stuck, recorded_by = app.user_id(), as_told = not v_self, at = now()
    where s.id = a.id returning s.id, s.version into v_id, v_version;
  end if;
  return query select v_id, v_version;
end $$;

-- As migration 0060 has it, and `p_version` as above.
drop function app.answer_flow_standup(uuid, uuid, text, jsonb, date);
create function app.answer_flow_standup(p_project uuid, p_person uuid, p_today_line text, p_stuck jsonb, p_today date, p_version integer)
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
  if not v_self and a.id is not null and not a.as_told then raise exception 'answeredByThem' using errcode = '22023'; end if;
  if a.version is distinct from p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if a.id is null then
    v_id := app.uuidv7();
    insert into public.standup_answer (id, org_id, project_id, sprint_id, person_id, on_day, today_line, stuck, recorded_by, as_told)
    values (v_id, v_org, p_project, null, p_person, p_today, v_line, v_stuck, app.user_id(), not v_self)
    returning standup_answer.version into v_version;
  else
    update public.standup_answer s set today_line = v_line, stuck = v_stuck, recorded_by = app.user_id(), as_told = not v_self, at = now()
    where s.id = a.id returning s.id, s.version into v_id, v_version;
  end if;
  return query select v_id, v_version;
end $$;

-- As migration 0044 has it, with each answer's version, to save over.
create or replace function app.standup_summary(p_sprint uuid, p_day date)
returns table (answers jsonb, answered integer, expected integer, still_to_come integer, stuck_items integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with x as (
    select s.* from public.sprint s where s.id = p_sprint and s.org_id = app.org_id() and app.reads_team_records(s.project_id)),
  asked as (
    select distinct ta.person_id from x
    join public.plan_task t on t.sprint_id = x.id and t.backlog_rank is not null
    join public.task_assignment ta on ta.task_id = t.id),
  given as (
    select a.*, pe.name as person_name, u.name as recorded_by_name from x
    join public.standup_answer a on a.sprint_id = x.id and a.on_day = p_day
    join public.person pe on pe.id = a.person_id
    join public.app_user u on u.id = a.recorded_by)
  select
    coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'version', g.version, 'personId', g.person_id, 'name', g.person_name, 'at', g.at,
                'todayLine', g.today_line, 'stuck', g.stuck, 'asTold', g.as_told, 'recordedBy', g.recorded_by_name)
              order by jsonb_array_length(g.stuck) = 0, g.at, g.id) from given g), '[]'),
    (select count(*)::integer from given g where g.person_id in (select person_id from asked)),
    (select count(*)::integer from asked),
    (select count(*)::integer from asked a where a.person_id not in (select g.person_id from given g)),
    (select count(distinct j->>'taskId')::integer from given g, jsonb_array_elements(g.stuck) j)
  from x
$$;

-- As migration 0060 has it, the same.
create or replace function app.flow_standup_summary(p_project uuid, p_day date)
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
    coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'version', g.version, 'personId', g.person_id, 'name', g.person_name, 'at', g.at,
                'todayLine', g.today_line, 'stuck', g.stuck, 'asTold', g.as_told, 'recordedBy', g.recorded_by_name)
              order by jsonb_array_length(g.stuck) = 0, g.at, g.id) from given g), '[]'),
    (select count(*)::integer from given g where g.person_id in (select person_id from asked)),
    (select count(*)::integer from asked),
    (select count(*)::integer from asked a where a.person_id not in (select g.person_id from given g)),
    (select count(distinct j->>'taskId')::integer from given g, jsonb_array_elements(g.stuck) j)
  from x
$$;

revoke execute on function app.answer_standup(uuid, uuid, text, jsonb, date, integer), app.answer_flow_standup(uuid, uuid, text, jsonb, date, integer) from public;
grant execute on function app.answer_standup(uuid, uuid, text, jsonb, date, integer), app.answer_flow_standup(uuid, uuid, text, jsonb, date, integer) to almodeer_app;
