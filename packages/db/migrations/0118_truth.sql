-- Two truths nothing else in the database could hold (the truth-first work of 22 December 2026;
-- docs/architecture.md sections 3.5 and 3.16).
--
-- - `app.my_party_links(project)`: whether a client's or vendor's work can start. A guest reads neither
--   the plan nor its links, and the function told which of their page's rows are linked but not by which
--   kind of link, so their page could only compare dates and called work late that could not begin.
--   `holds` says it for each link: the earlier piece keeps the later one from starting, being before it
--   by a finish-to-start link and not done, or by a start-to-start link and not started (the plan's own
--   rule, apps/server/src/plan/snapshot.ts). `late_behind` says that something late which is not on the
--   party's page keeps that earlier piece itself from starting, directly or further back: a yes or no,
--   which the page words as "the project team", with never a name, a date or a count.
-- - `app.outside_view(project)`: how late the organisation's finished projects of the same approach
--   were, in calendar days, as lateness is counted everywhere. It returned a range already counted in
--   working days, which nothing after it could turn back. Its keys stay the same; the status snapshots
--   already kept stay as they were recorded. The day a project was done is the rule's,
--   `app.milestone_done_day` (0127): the day its key date's milestone was delivered (E164).

drop function app.my_party_links(uuid);
create function app.my_party_links(p_project uuid)
returns table (predecessor_id uuid, successor_id uuid, holds boolean, late_behind boolean)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with recursive mine as (
    select m.task_id from app.my_party_commitments(p_project) m
  ),
  base as (
    select b.tasks from public.plan_baseline b where b.project_id = p_project order by b.saved_at desc limit 1
  ),
  -- The unfinished pieces of work, each with whether it is past its due date: the contract's, else the baseline's, as the page dates them.
  piece as (
    select t.id, t.status,
      coalesce(t.deadline, ((select tasks from base) -> t.id::text ->> 'finish')::date) < app.project_day(p_project) as late
    from public.plan_task t
    where t.project_id = p_project and t.org_id = app.org_id() and t.status <> 'done'
      and not exists (select 1 from public.plan_task c where c.parent_id = t.id)
  ),
  held as (
    select k.predecessor_id, k.successor_id
    from public.task_link k join piece before on before.id = k.predecessor_id join piece after on after.id = k.successor_id
    where k.project_id = p_project and k.org_id = app.org_id() and after.status = 'not_started'
      and (k.type = 'FS' or (k.type = 'SS' and before.status = 'not_started'))
  ),
  -- For each piece on the page, what keeps it from starting, directly or further back.
  behind(piece_id, id) as (
    select h.successor_id, h.predecessor_id from held h where h.successor_id in (select task_id from mine)
    union
    select b.piece_id, h.predecessor_id from behind b join held h on h.successor_id = b.id
  )
  select k.predecessor_id, k.successor_id, x.holds,
    x.holds and exists (
      select 1 from behind b join piece p on p.id = b.id
      where b.piece_id = k.predecessor_id and p.late and p.id not in (select task_id from mine))
  from public.task_link k
  cross join lateral (select exists (select 1 from held h where h.predecessor_id = k.predecessor_id and h.successor_id = k.successor_id) as holds) x
  where k.project_id = p_project and k.org_id = app.org_id() and k.type in ('FS', 'SS')
    and k.predecessor_id in (select task_id from mine)
    and k.successor_id in (select task_id from mine)
  order by k.predecessor_id, k.successor_id
$$;
revoke all on function app.my_party_links(uuid) from public;
grant execute on function app.my_party_links(uuid) to almodeer_app;

-- The outside view: the organisation's finished projects of the same approach, against their first
-- baseline. Finished means archived, or in Closing with its key date's milestone done. A project counts
-- when its first baseline holds its key date's milestone and the day that milestone was done is recorded
-- (app.milestone_done_day). Below three, only the count; never an id, a name, or a figure per project.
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
    select d.on_day
             - ((select b.tasks from public.plan_baseline b where b.project_id = f.id order by b.saved_at, b.id limit 1) -> f.key_id::text ->> 'finish')::date as late_by
    from finished f join public.project pr on pr.id = f.id
    cross join lateral (select app.milestone_done_day(f.key_id) as on_day) d
    where d.on_day is not null and (pr.archived_at is not null or pr.phase = 'closing')
      and exists (select 1 from public.plan_baseline b where b.project_id = f.id)
      and ((select b.tasks from public.plan_baseline b where b.project_id = f.id order by b.saved_at, b.id limit 1) ? f.key_id::text)
  )
  select count(*), count(*) filter (where late_by > 0), min(late_by) filter (where late_by > 0), max(late_by) filter (where late_by > 0)
  into v_n, v_late, v_min, v_max from measured;
  if v_n < 3 then return jsonb_build_object('approach', v_approach, 'n', v_n); end if;
  return jsonb_build_object('approach', v_approach, 'n', v_n, 'late', v_late, 'min', v_min, 'max', v_max);
end $$;

-- It counted the working days between two dates for the outside view alone.
drop function app.workdays_between(date, date, smallint[], date[]);
