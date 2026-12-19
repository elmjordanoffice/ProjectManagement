-- Step 3f-a, after review: an item returned after its sprint has closed, and sprints planned while
-- others write (docs/delivery-and-agile.md sections 7.3 and 8.2).
--
-- A closed sprint keeps only what was done in it, as its close recorded (section 7.3, "Leaving
-- unfinished items in a closed sprint" is rejected). The product owner answers a done item after the
-- close as often as before it: the close sheet lists the items waiting, the review page offers Accept
-- and Return, and the scope ring counts what waits. So an item of a closed or cancelled sprint that is
-- no longer done, returned or moved back on the board, leaves that sprint for the backlog in the same
-- change, and its history says why: `return` when the product owner returned it, `change` when a
-- person moved it. It is then planned like any item of the backlog. The sprint's figures stay those its
-- close recorded, and its burndown is drawn from its items as they stood at the close.
--
-- Planning takes the sprints it touches before the item, as closing and cancelling do, so a sprint
-- closed or cancelled at the same moment is never planned into; ordering takes its items in one order,
-- so two orderings of the same items wait for each other rather than deadlock.

alter table item_state drop constraint item_state_cause_check;
alter table item_state add constraint item_state_cause_check check (cause in ('change', 'close', 'cancel', 'restore', 'return'));

-- As migration 0042, and: an item of a closed or cancelled sprint that is no longer done leaves the
-- sprint for the backlog in the same change.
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
          new.backlog_rank, new.board_column_id, new.status)
     is not distinct from (old.kind, old.parent_id, old.in_sprints, old.planned_sprints, old.duration, old.sprint_id, old.release_id, old.estimate,
          old.backlog_rank, old.board_column_id, old.status) then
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
  if new.in_sprints is distinct from (case when tg_op = 'UPDATE' then old.in_sprints else false end)
     and tg_op = 'UPDATE' and exists (select 1 from public.plan_task c where c.parent_id = new.id) then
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

  v_item := not new.in_sprints and new.kind <> 'epic' and new.duration > 0
    and ((new.parent_id is null and v_approach = 'agile') or v_par_kind is not distinct from 'epic' or v_par_in);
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

-- Moves a returned item back to the first column in progress (section 8.2), recorded in its history as
-- returned. An item of a closed sprint leaves that sprint for the backlog in the same change.
create or replace function app.return_item(p_task uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  perform set_config('app.item_cause', 'return', true);
  update public.plan_task t set board_column_id = app.column_for(t.project_id, 'in_progress'), updated_at = now(), version = t.version + 1
  where t.id = p_task;
  perform set_config('app.item_cause', '', true);
end $$;

-- Puts an item in a planned or active sprint, or back in the backlog: the managers and the team lead
-- (sections 7.2 and 7.3). A done item of a closed sprint stays in it; an unfinished one is planned out of
-- it. The sprints are taken, for share, before the item, as closing and cancelling take them, so neither
-- changes state while the item moves. Returns the item's new version.
create or replace function app.plan_item(p_task uuid, p_version integer, p_sprint uuid) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_from uuid := (select x.sprint_id from public.plan_task x where x.id = p_task);
  t public.plan_task;
  v_target sprint_state;
  v_current sprint_state;
  v_version integer;
begin
  perform 1 from public.sprint x where x.id in (p_sprint, v_from) order by x.id for share;
  t := app.item_to_change(p_task);
  if t.backlog_rank is null then raise exception 'notAnItem' using errcode = '22023'; end if;
  if not app.runs_sprints(t.project_id) then raise exception 'only the managers and the team lead plan sprints' using errcode = '42501'; end if;
  if t.sprint_id is distinct from v_from then raise exception 'version_conflict' using errcode = '40001'; end if;
  if p_sprint is not null then
    select x.state into v_target from public.sprint x where x.id = p_sprint and x.project_id = t.project_id;
    if v_target is null or v_target not in ('planned', 'active') then raise exception 'sprintNotOpen' using errcode = '22023'; end if;
  end if;
  if t.sprint_id is not null then
    select x.state into v_current from public.sprint x where x.id = t.sprint_id;
    if v_current not in ('planned', 'active') and t.status = 'done' then raise exception 'sprintNotOpen' using errcode = '22023'; end if;
  end if;
  if t.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  update public.plan_task set sprint_id = p_sprint, updated_at = now(), version = version + 1 where id = t.id returning version into v_version;
  return v_version;
end $$;

-- As migration 0042, with the items taken in the order of their ids.
create or replace function app.reorder_items(p_project uuid, p_ids uuid[]) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_n integer;
begin
  if p_ids is null or cardinality(p_ids) = 0 or cardinality(p_ids) > 2000
     or (select count(distinct x) from unnest(p_ids) x) <> cardinality(p_ids) then
    raise exception 'each item once' using errcode = '22023';
  end if;
  perform 1 from public.plan_task t where t.id = any (p_ids) order by t.id for update;
  select count(*) into v_n from public.plan_task t where t.id = any (p_ids) and t.project_id = p_project and t.backlog_rank is not null;
  if v_n <> cardinality(p_ids) then raise exception 'item not found' using errcode = 'P0002'; end if;
  with places as (
    select t.backlog_rank, row_number() over (order by t.backlog_rank) as n from public.plan_task t where t.id = any (p_ids)),
  wanted as (select u.id, u.n from unnest(p_ids) with ordinality as u(id, n))
  update public.plan_task t set backlog_rank = pl.backlog_rank
  from wanted w join places pl on pl.n = w.n
  where t.id = w.id and t.backlog_rank is distinct from pl.backlog_rank;
  return v_n;
end $$;
