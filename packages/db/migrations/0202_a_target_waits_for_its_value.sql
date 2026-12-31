-- A benefit's target is judged by the value of its own month (decision E120, docs/closure-and-portfolio.md section 5.4).
-- Until now it counted as having missed its target date the day after that date, by whatever value was the latest: with a
-- target of 30 April and February's value the last, it was called missed on 1 May, though nobody had recorded April. It now
-- waits for that value: "awaited", counted by itself for the leaders, neither met nor missed.
--
-- And a go-live that was delivered with a release and marked done has a day on every page (app.milestone_done_day), and none
-- on the benefits measured from it, which said that no day was recorded. What starts their measuring falls back on that day.

-- As in migration 0127, with the last resort. Internal: the functions that count read it.
create or replace function app.benefit_measured_from(p_task uuid) returns date
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(t.actual_finish_on,
    case when t.status = 'done' or app.milestone_met(t.id) then (select coalesce(a.accepted_on, a.delivered_on) from public.acceptance a where a.task_id = t.id) end,
    app.milestone_done_day(t.id))
  from public.plan_task t where t.id = p_task
$$;

-- As in migration 0111, with the state "awaited" and the day of the latest value, which decides it. A state is read as
-- packages/domain/src/benefits.ts reads it (`benefitState`), and packages/db/test/benefits.test.ts holds the two equal:
-- - missed, once the target date has passed and the value of its own month or quarter, or a later one, is short of it;
-- - awaited, once it has passed and that value isn't recorded, whatever the count of the others.
create or replace function app.portfolio_benefits() returns table (project_id uuid, state text, benefits integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with b as (
    select e.project_id, e.id,
      app.project_day(e.project_id) as today,
      case when e.fields->>'every' in ('month', 'quarter', 'recorded') then app.benefit_start_day(e.project_id, e.fields) end as started,
      case when e.fields->>'better' in ('up', 'down') then e.fields->>'better' end as better,
      case when jsonb_typeof(e.fields->'targetValue') = 'number' then (e.fields->>'targetValue')::numeric end as target,
      case when jsonb_typeof(e.fields->'targetDate') = 'string' then (e.fields->>'targetDate')::date end as target_date,
      app.benefit_period_end(e.fields->>'every', case when jsonb_typeof(e.fields->'targetDate') = 'string' then (e.fields->>'targetDate')::date end) as told_by,
      (select d.verdict from public.benefit_verdict d where d.benefit_id = e.id order by d.at desc, d.id desc limit 1) as verdict
    from public.register_entry e join public.project pr on pr.id = e.project_id
    where app.leads_organisation() and pr.org_id = app.org_id() and e.org_id = app.org_id()
      and e.kind = 'benefit' and e.state = 'confirmed'),
  -- The values since measuring started that count, one per period (the latest recorded), and the newest of them.
  measured as (
    select b.id, count(x.for_on)::integer as n, (array_agg(x.value order by x.for_on desc))[1] as latest, max(x.for_on) as latest_for
    from b left join lateral (
      select distinct on (v.for_on) v.for_on, v.value from public.benefit_value v
      where v.benefit_id = b.id and v.kind = 'value' and v.for_on >= b.started and v.withdrawn_at is null
        and not exists (select 1 from public.benefit_value c where c.replaces_id = v.id and c.withdrawn_at is null)
      order by v.for_on, v.recorded_at desc, v.id desc) x on true
    group by b.id),
  states as (
    select b.project_id,
      case
        when b.verdict in ('realised', 'not_realised', 'stopped') then b.verdict
        when b.started is null then 'not_started'
        when m.n = 0 then 'no_value'
        when b.better is not null and b.target is not null
             and (case b.better when 'down' then m.latest <= b.target else m.latest >= b.target end) then 'met'
        when b.target_date < b.today then case when m.latest_for >= b.told_by then 'missed' else 'awaited' end
        when m.n < 3 then 'too_early'
        else 'short'
      end as state
    from b join measured m on m.id = b.id)
  select s.project_id, s.state, count(*)::integer
  from states s
  group by s.project_id, s.state
  order by s.project_id, array_position(array['realised', 'met', 'short', 'missed', 'awaited', 'too_early', 'no_value', 'not_realised', 'stopped', 'not_started'], s.state)
$$;
