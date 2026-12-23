-- A link to a task that was deleted (docs/ui/pages/sheets-states.md, "gone"): its name, who deleted it
-- and when, for anyone who reads the plan, and what puts it back for the person who deleted it. Nobody
-- reads plan_trash, so the database answers. For a day, as long as the deletion can be undone, and not
-- a moment longer even when nothing has cleared the row yet. To anyone who does not read the plan it is
-- as if there never was such a task.
create function app.deleted_task(p_task uuid)
returns table (project_id uuid, name text, deleted_by uuid, deleted_at timestamptz, trash_id uuid)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select x.project_id, t.task->>'name', x.deleted_by, x.deleted_at, case when x.deleted_by = app.user_id() then x.id end
  from public.plan_trash x
  cross join lateral jsonb_array_elements(x.saved->'plan_task') t(task)
  where x.org_id = app.org_id() and p_task = any (x.task_ids) and (t.task->>'id')::uuid = p_task
    and app.sees_plan(x.project_id) and x.deleted_at > now() - interval '1 day'
    and not exists (select 1 from public.plan_task k where k.id = p_task)
  order by x.deleted_at desc limit 1
$$;
revoke all on function app.deleted_task(uuid) from public;
grant execute on function app.deleted_task(uuid) to almodeer_app;
