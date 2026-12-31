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

-- The task that each deliverable of the contract is handed over with (docs/spaces-and-registers.md section 6.11): the one a manager tied
-- it to, or, where nobody tied it, the one whose end its own date is. A deliverable that is due some days after a task has a day of its
-- own, so that task's delivery says nothing of it. One rule for Scope and quality, for the checks between the registers and for what a
-- client's representative is asked about. It reads as whoever asks: of itself it gives a manager's rows to a manager alone.
create function app.deliverable_tasks(p uuid) returns table (fact_key text, label text, task_id uuid)
language sql stable set search_path = pg_catalog, public, pg_temp as $$
  select distinct on (t.fact_key) t.fact_key, t.label, t.task_id
  from (
    select coalesce(k.from_fact_key, k.to_fact_key) as fact_key, coalesce(k.from_fact_label, k.to_fact_label) as label,
      case when k.from_type = 'plan_task' then k.from_id else k.to_id end as task_id, true as tied, k.id
    from public.record_link k
    where k.project_id = p and k.org_id = app.org_id()
      and ((k.from_type = 'deliverable' and k.to_type = 'plan_task') or (k.from_type = 'plan_task' and k.to_type = 'deliverable'))
    union all
    select r.fact_fact_key, r.fact_fact_label, r.anchor_task_id, false, r.id
    from public.due_rule r
    where r.project_id = p and r.org_id = app.org_id() and r.status = 'active' and starts_with(r.fact_fact_key, 'deliverable:')
      and r.mode = 'once' and r.anchor = 'task_finish' and r.anchor_task_id is not null and r.offset_n = 0) t
  order by t.fact_key, t.tied desc, t.id desc
$$;
revoke execute on function app.deliverable_tasks(uuid) from public;
grant execute on function app.deliverable_tasks(uuid) to almodeer_app;

-- As in migration 0206, with that rule for what the milestone hands over.
create or replace function app.my_party_asked(p_project uuid)
returns table (task_id uuid, things text[], review_days integer, silence_accepts boolean)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select m.task_id,
    coalesce((select array_agg(distinct d.label order by d.label) from app.deliverable_tasks(p_project) d where d.task_id = m.task_id), '{}'),
    case when r.mode = 'on_event' and r.offset_unit = 'working_days' and r.offset_direction = 'after' then r.offset_n end,
    coalesce(r.on_silence = 'deemed_accepted', false)
  from app.my_party_acceptances(p_project) m
  join public.acceptance a on a.id = m.id
  left join public.due_rule r on r.id = a.review_rule_id
  where m.status = 'delivered'
  order by m.task_id
$$;
