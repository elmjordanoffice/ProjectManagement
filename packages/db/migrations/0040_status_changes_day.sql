-- Step 3c: a status change names the project's day it was computed for (docs/reports-and-sponsor.md
-- section 13). "Since you last looked" dates its status line on that day, as the status block dates
-- "Updated {date}, {time}", so the two read the same day when the project's day is set apart from
-- the calendar, as the demo's is. Everything else the function returns is as before.

drop function app.status_changes(uuid, timestamptz);

create function app.status_changes(p uuid, p_since timestamptz)
returns table (snapshot_id uuid, status project_status, since_on date, updated_at timestamptz, likely_on date, earliest_on date, latest_on date, computed_on date)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select case when w.r <> 'leader' then x.id end, x.status, x.since_on, x.computed_at,
    case when w.r <> 'leader' then x.likely_on end,
    case when w.r <> 'leader' then x.earliest_on end,
    case when w.r <> 'leader' then x.latest_on end,
    x.computed_on
  from public.status_snapshot x, (select app.status_reader(p) as r) w
  where x.project_id = p and x.org_id = app.org_id() and w.r is not null
    and x.computed_at > greatest(coalesce(p_since, '-infinity'::timestamptz), now() - interval '30 days')
  order by x.computed_at desc, x.id desc
  limit 200
$$;

revoke execute on function app.status_changes(uuid, timestamptz) from public;
grant execute on function app.status_changes(uuid, timestamptz) to almodeer_app;
