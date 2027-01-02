-- Work marked done by mistake and taken up again has the share it had before it was done (docs/plan-and-tasks.md section 3.3),
-- and not 99%, which no one ever said of it: its history has that share (migration 0100).
create function app.percent_before_done(p_task uuid) returns smallint
language sql stable set search_path = pg_catalog, public, pg_temp as $$
  select coalesce((select e.percent from public.task_progress_event e where e.task_id = p_task and e.percent < 100 order by e.on_day desc, e.at desc, e.id desc limit 1), 0)::smallint
$$;
revoke execute on function app.percent_before_done(uuid) from public;
grant execute on function app.percent_before_done(uuid) to almodeer_app;

-- As in migration 0012, but for work that is taken up again after it was done.
create or replace function app.update_task_progress(p_task uuid, p_version integer, p_status task_status, p_percent smallint) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  t record;
  v_status task_status := p_status;
  v_percent smallint := p_percent;
  v_version integer;
begin
  select pt.id, pt.org_id, pt.project_id, pt.version into t
  from public.plan_task pt where pt.id = p_task and pt.org_id = app.org_id()
  for update;
  if t.id is null or not app.sees_plan(t.project_id) then
    raise exception 'task not found' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.plan_task c where c.parent_id = t.id) then
    raise exception 'a summary task rolls up its progress' using errcode = '22023';
  end if;
  if not app.manages_project(t.project_id) and not exists (
    select 1 from public.task_assignment a join public.person pe on pe.id = a.person_id
    where a.task_id = t.id and pe.user_id = app.user_id()) then
    raise exception 'only the people on this task can update it' using errcode = '42501';
  end if;
  if t.version <> p_version then
    raise exception 'version_conflict' using errcode = '40001';
  end if;
  -- Keep status and percent in step: done is 100%, not started is 0%.
  if v_percent is null then
    v_percent := case v_status when 'done' then 100 when 'not_started' then 0
      else (select greatest(1, case when pt.percent_complete = 100 then app.percent_before_done(pt.id) else pt.percent_complete end) from public.plan_task pt where pt.id = t.id) end;
  end if;
  if v_status is null then
    v_status := case when v_percent = 100 then 'done' when v_percent = 0 then 'not_started' else 'in_progress' end;
  end if;
  if v_status = 'done' then v_percent := 100; end if;
  if v_status = 'not_started' then v_percent := 0; end if;
  if v_status = 'in_progress' and v_percent = 100 then v_status := 'done'; end if;
  update public.plan_task
  set status = v_status, percent_complete = v_percent, updated_at = now(), version = version + 1
  where id = t.id and version = p_version
  returning version into v_version;
  if v_version is null then
    raise exception 'version_conflict' using errcode = '40001';
  end if;
  return v_version;
end $$;

-- As in migration 0080, but for an item that leaves a column where work is done.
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
      else greatest(1, case when tg_op = 'UPDATE' and old.percent_complete = 100 then app.percent_before_done(new.id)
        else least(99, coalesce(case when tg_op = 'UPDATE' then old.percent_complete end, new.percent_complete)) end) end;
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
