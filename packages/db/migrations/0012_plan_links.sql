-- Plan and tasks: concurrent progress updates.
--
-- app.update_task_progress read the task's version without locking the row, so two updates made
-- against the same version at the same moment could both pass the version check, and the second
-- silently replaced the first. It now locks the row before checking the version: the second update
-- waits for the first to commit, then sees the new version and raises 'version_conflict', which
-- the app shows as "someone changed this a moment ago".

create or replace function app.update_task_progress(p_task uuid, p_version integer, p_status task_status, p_percent smallint) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  t record;
  v_status task_status := p_status;
  v_percent smallint := p_percent;
  v_version integer;
begin
  select pt.id, pt.org_id, pt.project_id, pt.version into t
  from public.plan_task pt where pt.id = p_task and pt.org_id = app.org_id()
  for update;
  if t.id is null or not app.sees_plan(t.project_id) then
    raise exception 'task not found' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.plan_task c where c.parent_id = t.id) then
    raise exception 'a summary task rolls up its progress' using errcode = '22023';
  end if;
  if not app.manages_project(t.project_id) and not exists (
    select 1 from public.task_assignment a join public.person pe on pe.id = a.person_id
    where a.task_id = t.id and pe.user_id = app.user_id()) then
    raise exception 'only the people on this task can update it' using errcode = '42501';
  end if;
  if t.version <> p_version then
    raise exception 'version_conflict' using errcode = '40001';
  end if;
  -- Keep status and percent in step: done is 100%, not started is 0%.
  if v_percent is null then
    v_percent := case v_status when 'done' then 100 when 'not_started' then 0
      else (select greatest(1, least(99, pt.percent_complete)) from public.plan_task pt where pt.id = t.id) end;
  end if;
  if v_status is null then
    v_status := case when v_percent = 100 then 'done' when v_percent = 0 then 'not_started' else 'in_progress' end;
  end if;
  if v_status = 'done' then v_percent := 100; end if;
  if v_status = 'not_started' then v_percent := 0; end if;
  if v_status = 'in_progress' and v_percent = 100 then v_status := 'done'; end if;
  update public.plan_task
  set status = v_status, percent_complete = v_percent, updated_at = now(), version = version + 1
  where id = t.id and version = p_version
  returning version into v_version;
  if v_version is null then
    raise exception 'version_conflict' using errcode = '40001';
  end if;
  return v_version;
end $$;
