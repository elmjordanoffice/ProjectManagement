-- One press of an answer saves it (docs/ui/pages/sheets-states.md sections 1 and 2), so whoever gave it can
-- take it back on the same day. An answer that is taken back was never given: its row goes, a progress draft
-- it confirmed is offered again, the share of the work it reported goes back unless somebody changed it since,
-- and a question it answered stands again by itself, because an ask is answered by a later check-in alone.
-- Only the answer's own author, on the day it was given, while no later answer of the same owner stands on it
-- and nothing was opened from it (an issue, or a decision about a slip).

-- What the task had when an answer reported another share of it, so that taking the answer back can give it back.
alter table commitment_checkin add column percent_before smallint check (percent_before is null or percent_before between 0 and 100);
create function app.checkin_percent_before() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  -- app.check_in writes the answer before it moves the task. A row that comes back with a restored task has its own.
  if new.percent_complete is not null and new.created_at = now() then
    select t.percent_complete into new.percent_before from public.plan_task t where t.id = new.task_id and t.percent_complete <> new.percent_complete;
  end if;
  return new;
end $$;
revoke execute on function app.checkin_percent_before() from public;
create trigger commitment_checkin_before before insert on commitment_checkin for each row execute function app.checkin_percent_before();

create function app.take_back_checkin(p_checkin uuid, p_today date)
returns table (task_id uuid, task_version integer)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  k record;
  v_version integer;
begin
  select c.* into k from public.commitment_checkin c where c.id = p_checkin and c.org_id = app.org_id();
  if k.id is null or not app.can_see_project(k.project_id) then
    raise exception 'check-in not found' using errcode = 'P0002';
  end if;
  if k.created_by is distinct from app.user_id() then
    raise exception 'only its author takes an answer back' using errcode = '42501';
  end if;
  if p_today is null or k.checked_on <> p_today
     or exists (select 1 from public.commitment_checkin l where l.task_id = k.task_id and l.person_id = k.person_id and (l.created_at, l.id) > (k.created_at, k.id))
     or exists (select 1 from public.decision d where d.checkin_id = k.id)
     or exists (select 1 from public.register_entry r where r.source_checkin_id = k.id) then
    raise exception 'an answer is taken back on its own day, while nothing stands on it' using errcode = '22023';
  end if;

  if k.percent_before is not null then
    update public.plan_task t
    set percent_complete = k.percent_before,
        status = case when k.percent_before = 100 then 'done'::task_status when k.percent_before = 0 then 'not_started'::task_status else 'in_progress'::task_status end,
        -- A start that this answer alone had shown.
        actual_start_on = case when k.percent_before = 0 and not exists (
          select 1 from public.task_progress_event e where e.task_id = t.id and e.percent > 0 and e.at <> k.created_at) then null else t.actual_start_on end,
        updated_at = now(), version = t.version + 1
    where t.id = k.task_id and t.percent_complete = k.percent_complete;
  end if;

  delete from public.commitment_checkin c where c.id = k.id;
  if k.draft_id is not null then
    update public.progress_draft d set outcome = null, updated_at = now(), version = d.version + 1
    where d.id = k.draft_id and d.outcome = 'confirmed';
  end if;
  select t.version into v_version from public.plan_task t where t.id = k.task_id;
  return query select k.task_id, v_version;
end $$;
revoke all on function app.take_back_checkin(uuid, date) from public;
grant execute on function app.take_back_checkin(uuid, date) to almodeer_app;

-- The audit log learns that an answer was taken back and a draft offered again, by ids alone as before.
create or replace function app.audit_commitments() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  rec record;
  action text;
  details jsonb := '{}';
begin
  if tg_op = 'DELETE' then rec := old; else rec := new; end if;
  if tg_table_name = 'commitment_checkin' then
    -- A check-in also goes with its task or its person: only an answer taken back is an act of its own.
    if tg_op = 'DELETE' and not exists (select 1 from public.plan_task t join public.person p on p.id = old.person_id where t.id = old.task_id) then
      return null;
    end if;
    action := case when tg_op = 'DELETE' then 'commitment.take_back' else 'commitment.check_in' end;
    details := jsonb_build_object('task', rec.task_id, 'person', rec.person_id,
      'recorded_for', not app.is_me(rec.person_id), 'draft', rec.draft_id);
  elsif tg_table_name = 'progress_draft' then
    if tg_op = 'INSERT' then
      action := 'progress_draft.request';
    elsif new.outcome is distinct from old.outcome then
      action := 'progress_draft.' || case new.outcome when 'confirmed' then 'confirm' when 'set_aside' then 'set_aside' else 'reopen' end;
    else
      return null;
    end if;
    details := jsonb_build_object('task', rec.task_id, 'person', rec.person_id);
  elsif tg_table_name = 'meeting_brief' then
    if tg_op = 'INSERT' then
      action := 'meeting_brief.prepare';
    elsif tg_op = 'DELETE' then
      action := 'meeting_brief.delete';
    elsif new.topic_status = 'queued' and old.topic_status is distinct from 'queued' then
      action := 'meeting_brief.topic';
    else
      return null;
    end if;
    details := jsonb_build_object('with', rec.with_kind);
  elsif tg_table_name = 'people_prompt' then
    if tg_op = 'INSERT' or new.status is not distinct from old.status then return null; end if;
    action := 'people_prompt.answer';
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), rec.org_id, rec.project_id, app.user_id(), action, tg_table_name, rec.id, details);
  return null;
end $$;
create trigger commitment_checkin_taken_back after delete on commitment_checkin for each row execute function app.audit_commitments();
create trigger commitment_checkin_gone after delete on commitment_checkin for each row execute function app.notify_plan();
