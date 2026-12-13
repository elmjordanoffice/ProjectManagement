-- Step 3f-a: the budget's join with work in sprints (docs/delivery-and-agile.md section 17.9).
--   * A budget line counting a phase that runs in sprints earns its budget at the phase's percent
--     complete: its points done of its scope, or its items done of its items when any of them has no
--     estimate or the project counts items, in whole percent, as the likely Schedule reads the phase
--     (section 5.3). The phase counts as one piece of work of its own duration, and the items under it
--     are not weighed by their own durations. When work is added to the phase, its work done goes down.
--   * packages/domain/src/agile/budget.ts (`budgetTasksWithSprints`) reads the budget page the same
--     way. A project with no phase that runs in sprints reads exactly as before.

create or replace function app.budget_totals(p uuid, out budget_minor numeric, out spent_minor numeric, out earned_minor numeric, out costs_to date,
  out lines integer, out costs integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with recursive
  t0 as (select id, parent_id, duration, percent_complete, in_sprints, kind, estimate, status from public.plan_task where project_id = p),
  -- Every task under a phase that runs in sprints, with its phase.
  under (id, phase_id, depth) as (
    select c.id, s.id, 1 from t0 s join t0 c on c.parent_id = s.id where s.in_sprints
    union all
    select c.id, u.phase_id, u.depth + 1 from under u join t0 c on c.parent_id = u.id where u.depth < 200),
  -- Each such phase's percent complete: its points done of its scope, or items when it counts items.
  phase_pc as (
    select s.id,
      case
        when count(w.id) = 0 then 0
        when coalesce((select a.estimates from public.agile_setup a where a.project_id = p), 'points') = 'items' or bool_or(w.id is not null and w.estimate is null)
          then round(100.0 * count(w.id) filter (where w.status = 'done') / count(w.id))
        when coalesce(sum(w.estimate), 0) = 0 then 0
        else round(100 * coalesce(sum(w.estimate) filter (where w.status = 'done'), 0) / sum(w.estimate))
      end::integer as pc
    from t0 s
    left join under u on u.phase_id = s.id
    left join t0 w on w.id = u.id and w.kind <> 'epic'
    where s.in_sprints
    group by s.id),
  t as (
    select t0.id, t0.parent_id, t0.duration, coalesce(ph.pc, t0.percent_complete) as percent_complete
    from t0 left join phase_pc ph on ph.id = t0.id
    where not exists (select 1 from under u where u.id = t0.id)),
  leaf as (select * from t where not exists (select 1 from t c where c.parent_id = t.id)),
  up (leaf_id, at_id, depth) as (
    select id, id, 0 from leaf
    union all
    select u.leaf_id, t.parent_id, u.depth + 1 from up u join t on t.id = u.at_id where t.parent_id is not null and u.depth < 200),
  line as (select b.id, b.planned_minor, b.task_id from public.budget_line b where b.project_id = p),
  owner as (
    select distinct on (u.leaf_id) u.leaf_id, l.id as line_id
    from up u join line l on l.task_id = u.at_id
    order by u.leaf_id, u.depth),
  counted as (
    select o.line_id, l.duration, l.percent_complete from owner o join leaf l on l.id = o.leaf_id
    union all
    select n.id, l.duration, l.percent_complete from leaf l join line n on n.task_id is null
    where not exists (select 1 from owner o where o.leaf_id = l.id)),
  per_line as (
    select l.id, l.planned_minor::numeric as planned,
      coalesce(sum(greatest(c.duration, 0)), 0)::numeric as weight,
      coalesce(sum(greatest(c.duration, 0) * least(100, greatest(0, c.percent_complete))), 0)::numeric as weighted,
      count(c.line_id)::numeric as n,
      coalesce(sum(least(100, greatest(0, c.percent_complete))), 0)::numeric as plain
    from line l left join counted c on c.line_id = l.id
    group by l.id, l.planned_minor)
  select
    coalesce((select sum(planned) from per_line), 0),
    coalesce((select sum(c.amount_minor) from public.cost_entry c where c.project_id = p), 0)::numeric,
    coalesce((select sum(case
      when weight > 0 then div(planned * weighted * 2 + weight * 100, weight * 200)
      when n > 0 then div(planned * plain * 2 + n * 100, n * 200)
      else 0 end) from per_line), 0),
    (select max(c.incurred_on) from public.cost_entry c where c.project_id = p),
    (select count(*)::integer from line),
    (select count(*)::integer from public.cost_entry c where c.project_id = p)
$$;
