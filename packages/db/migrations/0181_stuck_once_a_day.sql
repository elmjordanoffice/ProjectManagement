-- One item called stuck by two of its owners on one day becomes one issue (docs/delivery-and-agile.md section 10.1), from the
-- check of the third review of 24 December 2026.
--
-- Migration 0178 made each stuck item of an answer one issue, once. An item with two owners stands stuck in two answers of the same
-- stand-up, and each became an issue of its own, of the same thing on the same day. The second is told of the first now, as with
-- `alreadyBecame`. An item still stuck at a later stand-up may be made an issue again, as before: the first may be closed by then,
-- and whoever presses sees the day's. Issues made before this stay in the log as they are.

-- As migration 0178 has it, and once a day for the item: whoever presses beside the other's answer waits for the first.
create or replace function app.stuck_to_issue(p_answer uuid, p_task uuid, p_title text, p_today date) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  a public.standup_answer;
  v_title text := btrim(coalesce(p_title, ''));
  v_manager boolean;
  v_id uuid := app.uuidv7();
begin
  select * into a from public.standup_answer where id = p_answer and org_id = app.org_id() for update;
  if a.id is null or not app.reads_team_records(a.project_id) then raise exception 'answer not found' using errcode = 'P0002'; end if;
  if not app.runs_sprints(a.project_id) then raise exception 'only the managers and the team lead make a stuck item an issue' using errcode = '42501'; end if;
  if exists (select 1 from public.standup_issue i where i.answer_id = a.id and i.task_id = p_task) then
    raise exception 'alreadyBecame' using errcode = '22023';
  end if;
  if not exists (select 1 from jsonb_array_elements(a.stuck) j where (j->>'taskId')::uuid = p_task) then
    raise exception 'notStuck' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_task::text || ':stuck:' || a.on_day::text, 0));
  if exists (
    select 1 from public.standup_issue i join public.standup_answer other on other.id = i.answer_id
    where i.project_id = a.project_id and i.task_id = p_task and other.on_day = a.on_day) then
    raise exception 'alreadyBecame' using errcode = '22023';
  end if;
  if length(v_title) not between 1 and 300 then raise exception 'invalid title' using errcode = '23514'; end if;
  if p_today is null then raise exception 'the project date is required' using errcode = '23502'; end if;
  v_manager := app.manages_project(a.project_id);
  insert into public.register_entry (id, org_id, project_id, kind, title, owner_person_id, status, raised_on, fields, state, origin, confirmed_by, created_by)
  values (v_id, a.org_id, a.project_id, 'issue', v_title, (select s.team_lead_id from public.agile_setup s where s.project_id = a.project_id), 'open', p_today,
    '{"impact": null, "action": null}', case when v_manager then 'confirmed' else 'draft' end::register_state,
    case when v_manager then 'manager' else 'team' end::register_origin, case when v_manager then app.user_id() end, app.user_id());
  insert into public.record_link (id, org_id, project_id, from_type, from_id, to_type, to_id, relation, created_by)
  values (app.uuidv7(), a.org_id, a.project_id, 'register_entry', v_id, 'plan_task', p_task, 'affects', app.user_id());
  insert into public.standup_issue (answer_id, task_id, org_id, project_id, entry_id, created_by) values (a.id, p_task, a.org_id, a.project_id, v_id, app.user_id());
  return v_id;
end $$;
