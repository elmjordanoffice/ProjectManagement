-- Step 3f-b, after step 3f-a's review: continuous flow and converting (migration 0060) joined with the
-- review's fixes (migrations 0076 and 0077), which were made beside it and replace two of its functions
-- (docs/delivery-and-agile.md sections 5.3, 7.3, 14 and 15).
--
--   * app.set_approach admits continuous flow as 0060 does (`badCadence` for Mixed in flow, a change of
--     cadence once work exists is a conversion, a flow board starts with a limit of 3 on In progress),
--     and refuses Sprints or continuous flow over step-by-step work at the top of the Schedule with
--     `conversionNeeded` as 0077 does: moving that work into the backlog is what Convert does.
--   * app.shape_plan_item keeps 0076's and 0077's rules (an item no longer done leaves a closed sprint,
--     a phase is never made an item by an edit) with 0060's: a row's original duration is part of what
--     only the item's functions change, and a conversion marks and unmarks phases that hold work.
--   * An item's history row may be marked `jira` (migration 0055) as well as `return` (migration 0076):
--     0076 stated the causes as 3f-a knew them, without the Jira import's, which was made beside it.

alter table item_state drop constraint item_state_cause_check;
alter table item_state add constraint item_state_cause_check check (cause in ('change', 'close', 'cancel', 'restore', 'jira', 'return'));

-- As migration 0060, and refused over step-by-step work at the top of the Schedule as in migration 0077.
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

-- As migration 0077, with migration 0060's original duration and conversions.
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
