-- An item carried over to a later sprint is due on that sprint's last day (docs/delivery-and-agile.md section 17.2;
-- `dueOf` in packages/domain/src/trouble.ts), so a client's or a vendor's own people are no longer held to the day a
-- baseline saved before then has for it. Their page gives no date for it instead: the new day is only our plan's until
-- somebody writes it as a deadline. An item its sprint has not moved, and all other work, keeps the date it had.
create or replace function app.work_pieces(p_project uuid)
returns table (id uuid, name text, due date, other date, contract boolean, percent smallint, status task_status, delivered_on date, owed_to_party_id uuid, version integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with base as (
    select b.tasks from public.plan_baseline b where b.project_id = p_project order by b.saved_at desc limit 1
  )
  select t.id, t.name,
    -- least and greatest leave out a null: with one date, that date.
    coalesce(least(t.deadline, t.alt_deadline), case when s.ends_on is null or s.ends_on = f.finish then f.finish end),
    case when t.alt_deadline is not null then greatest(t.deadline, t.alt_deadline) end,
    t.deadline is not null,
    case when m.met then 100::smallint else t.percent_complete end,
    case when m.met then 'done'::task_status else t.status end,
    app.milestone_waiting_since(t.id),
    t.owed_to_party_id, t.version
  from public.plan_task t
  cross join lateral (select app.milestone_met(t.id) as met) m
  cross join lateral (select ((select tasks from base) -> t.id::text ->> 'finish')::date as finish) f
  left join public.sprint s on s.id = t.sprint_id
  where t.project_id = p_project and t.org_id = app.org_id()
    and not exists (select 1 from public.plan_task c where c.parent_id = t.id)
$$;
