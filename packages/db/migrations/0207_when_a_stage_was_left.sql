-- The day each management stage was left (docs/plan-set.md section 6), so that Stages can say "Passed on 3 April" of what is
-- behind the project instead of how many of its checks were ready.
--
-- Each move was on the audit trail already, with the moment it was made, and only the organisation's owner and administrators read
-- that. A move now keeps the project's day with it, as other records keep theirs; one from before has the day of its moment.

-- As in migration 0005, with the day.
create or replace function app.set_stage(p_project uuid, p_stage stage, p_row_version integer) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr record;
  v_version integer;
begin
  select p.id, p.org_id, p.phase, p.version into pr from public.project p where p.id = p_project and p.org_id = app.org_id();
  if pr.id is null or not app.can_see_project(pr.id) then
    raise exception 'project not found' using errcode = 'P0002';
  end if;
  if not app.is_project_manager(pr.id) then
    raise exception 'only the project manager moves the project' using errcode = '42501';
  end if;
  if pr.version <> p_row_version then
    raise exception 'version_conflict' using errcode = '40001';
  end if;
  if pr.phase = p_stage then return pr.version; end if;
  update public.project set phase = p_stage, updated_at = now(), version = version + 1 where id = pr.id returning version into v_version;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pr.org_id, pr.id, app.user_id(), 'project.stage', 'project', pr.id, jsonb_build_object('from', pr.phase, 'to', p_stage, 'on', app.project_day(pr.id)));
  return v_version;
end $$;

-- The last day the project moved on from each stage that is behind it now, for whoever reads the stages' checks: a stage and a day,
-- never who moved it. A stage that was never moved on from, or not that the trail tells, isn't in it.
create function app.stages_left(p uuid) returns table (stage stage, left_on date)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select distinct on (m.left_stage) m.left_stage, m.left_on
  from (
    select (e.details->>'from')::public.stage as left_stage, (e.details->>'to')::public.stage as to_stage, e.at, e.id, pr.phase,
      coalesce((e.details->>'on')::date, (e.at at time zone pr.time_zone)::date + (app.project_day(pr.id) - (now() at time zone pr.time_zone)::date)) as left_on
    from public.project pr join public.audit_event e on e.project_id = pr.id and e.action = 'project.stage'
    where pr.id = p and pr.org_id = app.org_id() and app.sees_readiness(pr.id)) m
  where m.left_stage < m.phase and m.to_stage > m.left_stage
  order by m.left_stage, m.at desc, m.id desc
$$;
revoke execute on function app.stages_left(uuid) from public;
grant execute on function app.stages_left(uuid) to almodeer_app;
