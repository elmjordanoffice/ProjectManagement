-- The day a delivered milestone was done is the day it was delivered (the owner's rule of 22 December 2026;
-- docs/architecture.md section 3.19, docs/prd.md E144). The days from the contract's date to it are how late we
-- were. The party's acceptance is its own, later day, said beside it and never counted as our lateness: until
-- now `app.milestone_done_day` gave the day the milestone was marked done, or accepted, and so counted the days
-- the client took to answer as ours.
--
-- - `app.milestone_closed_day(task)` is the day its record closed, which `app.milestone_done_day` gave before: its
--   actual finish, else the day it was accepted, else the day it was delivered. A benefit is still measured from
--   the period that day falls in (docs/closure-and-portfolio.md section 5.11), so every value keeps its period.
-- - `app.milestone_done_day(task)` is the day of the delivery that stands, else that one. A delivery stands until
--   defects are listed against it, and work delivered again after them was delivered on the later day.
-- - `app.key_date_done(project)` gives the day the record closed beside the day it was done.
-- - The outside view counts the organisation's finished projects by the same day as their own pages.

-- Internal, as `app.milestone_done_day` is: it does not ask who reads.
create function app.milestone_closed_day(p_task uuid) returns date
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(t.actual_finish_on,
    case when t.status = 'done' or app.milestone_met(t.id) then (
      select coalesce(case when a.status in ('accepted', 'deemed') then coalesce(a.accepted_on, a.deemed_on) end, a.delivered_on)
      from public.acceptance a where a.task_id = t.id) end)
  from public.plan_task t where t.id = p_task
$$;
revoke all on function app.milestone_closed_day(uuid) from public;

create or replace function app.milestone_done_day(p_task uuid) returns date
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(
    case when t.status = 'done' or app.milestone_met(t.id) then (
      select a.delivered_on from public.acceptance a where a.task_id = t.id and a.status <> 'defects') end,
    app.milestone_closed_day(t.id))
  from public.plan_task t where t.id = p_task
$$;

-- The day measuring started, by the project's today (migration 0111), from the day the milestone's record closed.
create or replace function app.benefit_start_day(p_project uuid, p_fields jsonb) returns date
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select case
    when p_fields->'measureFrom' ? 'date' then
      case when (p_fields->'measureFrom'->>'date')::date <= app.project_day(p_project) then (p_fields->'measureFrom'->>'date')::date end
    else (select d.on_day from public.plan_task t
          cross join lateral (select app.milestone_closed_day(t.id) as on_day) d
          where t.project_id = p_project and d.on_day <= app.project_day(p_project)
            and t.id = coalesce((p_fields->'measureFrom'->>'milestone')::uuid, app.benefit_key_milestone(p_project)))
  end
$$;

-- Whether the key date's milestone is done, and the day (migration 0127), with the day its record closed: from that
-- day on its status reads as finished, so "Since you last looked" says so once, whatever day it was delivered.
drop function app.key_date_done(uuid);
create function app.key_date_done(p_project uuid) returns table (done boolean, done_on date, closed_on date)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select t.status = 'done' or app.milestone_met(t.id), app.milestone_done_day(t.id), app.milestone_closed_day(t.id)
  from public.plan_task t
  where t.id = app.benefit_key_milestone(p_project) and t.org_id = app.org_id() and app.can_see_project(p_project)
    and (app.sees_plan(p_project) or app.leads_organisation() or t.id in (select m.task_id from app.my_party_commitments(p_project) m))
$$;
revoke all on function app.key_date_done(uuid) from public;
grant execute on function app.key_date_done(uuid) to almodeer_app;

-- The outside view (migration 0118), measured to the day each was done as its own pages give it.
create or replace function app.outside_view(p uuid) returns jsonb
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
    select pr.id,
      (select k.id from public.plan_task k
        where k.project_id = pr.id and k.duration = 0 and k.deadline = pr.finishes_on
          and not exists (select 1 from public.plan_task c where c.parent_id = k.id)
        order by k.position desc, k.id limit 1) as key_id
    from public.project pr
    where pr.org_id = v_org and pr.id <> p and app.approach_key(pr.id) = v_approach
  ), measured as (
    -- Calendar days from the first baseline's finish to the day it was done.
    select app.milestone_done_day(k.id)
             - ((select b.tasks from public.plan_baseline b where b.project_id = f.id order by b.saved_at, b.id limit 1) -> f.key_id::text ->> 'finish')::date as late_by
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
