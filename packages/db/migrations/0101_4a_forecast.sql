-- Phase 4a, the finish forecast's chances and the outside view (docs/foresight.md sections 5 and 12;
-- decisions E88 to E93; docs/architecture.md section 3.16).
--
-- - `status_snapshot.replay`: the replay the status pipeline worked out for the day a snapshot was
--   computed for (the stretches, k, m, the slowest date, the critical path's pace, and for sprints and
--   flow each release's periods replayed), read as the snapshot. `replay_managers`: the outside view's
--   figures, kept apart for the managers. Both go in with the snapshot as `app.record_status` adds it;
--   the status rule never reads them (E91).
-- - `app.forecast_inputs(project, day)`, `SECURITY INVOKER`: what the replay needs beyond the status
--   evidence, read with the caller's own rights: the first day the progress history covers, whether it
--   began at the upgrade to Phase 4 (migration 0100's backfill, whose first day is no work done), and
--   each task's percent on each day it changed up to the day (the last change of a day only). The status
--   pipeline runs it as a manager.
-- - `app.outside_view(project)`, definer, the managers only: how the organisation's finished projects of
--   the same approach went against their first baseline, as counts and a range, null below three, never
--   an id or a name (E92).

alter table status_snapshot add column replay jsonb check (replay is null or jsonb_typeof(replay) = 'object'),
  add column replay_managers jsonb check (replay_managers is null or jsonb_typeof(replay_managers) = 'object');

create function app.forecast_inputs(p uuid, d date) returns jsonb
language sql stable security invoker set search_path = pg_catalog, public, pg_temp as $$
  select case when pr.id is null then null else jsonb_build_object(
    'keptFrom', pr.progress_kept_from,
    'backfilled', exists (select 1 from public.task_progress_event b where b.project_id = p and b.source = 'backfill'),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object('taskId', e.task_id, 'on', e.on_day, 'percent', e.percent) order by e.on_day, e.task_id)
      from (
        select distinct on (x.task_id, x.on_day) x.task_id, x.on_day, x.percent
        from public.task_progress_event x
        where x.project_id = p and x.on_day <= d
        order by x.task_id, x.on_day, x.at desc, x.id desc
      ) e), '[]'::jsonb)) end
  from (select 1) one left join public.project pr on pr.id = p and app.sees_plan(p)
$$;
revoke execute on function app.forecast_inputs(uuid, date) from public;
grant execute on function app.forecast_inputs(uuid, date) to almodeer_app;

-- A snapshot keeps the replay of the day it was computed for. Snapshots are only ever added
-- (`app.record_status`), so the replay goes in with the row: the status pipeline sets it for its
-- transaction (`app.status_replay`, `app.status_replay_managers`) just before it records, and this
-- trigger copies it in. A snapshot recorded with none set keeps none.
create function app.status_snapshot_replay() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  new.replay := nullif(current_setting('app.status_replay', true), '')::jsonb;
  new.replay_managers := nullif(current_setting('app.status_replay_managers', true), '')::jsonb;
  return new;
end $$;
revoke execute on function app.status_snapshot_replay() from public;
create trigger status_snapshot_replay before insert on status_snapshot for each row execute function app.status_snapshot_replay();

-- Working days from a up to, not including, b, on a project's calendar; negative when b is before a.
create function app.workdays_between(a date, b date, weekdays smallint[], holidays date[]) returns integer
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select sign(b - a)::integer * count(*)::integer
  from generate_series(least(a, b), greatest(a, b) - 1, interval '1 day') g(day)
  where extract(dow from g.day)::smallint = any (weekdays) and not (g.day::date = any (holidays))
$$;
revoke execute on function app.workdays_between(date, date, smallint[], date[]) from public;

-- How a project runs its work, in the words the outside view names it by.
create function app.approach_key(p uuid) returns text
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  -- Until the project manager chooses, a project reads as Step by step (migration 0041).
  select case when pr.approach_chosen_at is null then 'step_by_step' else case pr.approach
    when 'predictive' then 'step_by_step'
    when 'hybrid' then 'mixed'
    else coalesce((select a.cadence from public.agile_setup a where a.project_id = pr.id), 'sprints') end end
  from public.project pr where pr.id = p
$$;
revoke execute on function app.approach_key(uuid) from public;

-- The outside view: the organisation's finished projects of the same approach, against their first
-- baseline. Finished means archived, or in Closing with its key date's milestone done. A project counts
-- when its first baseline holds its key date's milestone and that milestone has an actual finish. Below
-- three, only the count; never an id, a name, or a figure per project.
create function app.outside_view(p uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_org uuid;
  v_approach text;
  v_n integer;
  v_late integer;
  v_min integer;
  v_max integer;
begin
  if not coalesce(app.manages_project(p), false) then return null; end if;
  select pr.org_id, app.approach_key(pr.id) into v_org, v_approach from public.project pr where pr.id = p;
  with finished as (
    select pr.id, pr.working_weekdays, pr.holidays,
      (select k.id from public.plan_task k
        where k.project_id = pr.id and k.duration = 0 and k.deadline = pr.finishes_on
          and not exists (select 1 from public.plan_task c where c.parent_id = k.id)
        order by k.position desc, k.id limit 1) as key_id
    from public.project pr
    where pr.org_id = v_org and pr.id <> p and app.approach_key(pr.id) = v_approach
  ), measured as (
    select app.workdays_between(
             ((select b.tasks from public.plan_baseline b where b.project_id = f.id order by b.saved_at, b.id limit 1) -> f.key_id::text ->> 'finish')::date,
             k.actual_finish_on, f.working_weekdays, f.holidays) as late_by
    from finished f join public.plan_task k on k.id = f.key_id join public.project pr on pr.id = f.id
    where k.actual_finish_on is not null
      and (pr.archived_at is not null or (pr.phase = 'closing' and k.percent_complete = 100))
      and exists (select 1 from public.plan_baseline b where b.project_id = f.id)
      and ((select b.tasks from public.plan_baseline b where b.project_id = f.id order by b.saved_at, b.id limit 1) ? f.key_id::text)
  )
  select count(*), count(*) filter (where late_by > 0), min(late_by) filter (where late_by > 0), max(late_by) filter (where late_by > 0)
  into v_n, v_late, v_min, v_max from measured;
  if v_n < 3 then return jsonb_build_object('approach', v_approach, 'n', v_n); end if;
  return jsonb_build_object('approach', v_approach, 'n', v_n, 'late', v_late, 'min', v_min, 'max', v_max);
end $$;
revoke execute on function app.outside_view(uuid) from public;
grant execute on function app.outside_view(uuid) to almodeer_app;
