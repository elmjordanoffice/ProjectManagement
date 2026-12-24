-- The audit of an answer that is taken back (0145) is named as every audit trigger is, by its ending, so that whoever pauses
-- them all pauses it too: removing the old demo is setup and writes nothing. And it says nothing when a whole project goes,
-- in whatever order its rows do.
drop trigger commitment_checkin_taken_back on commitment_checkin;
create or replace function app.audit_commitments() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  rec record;
  action text;
  details jsonb := '{}';
begin
  if tg_op = 'DELETE' then rec := old; else rec := new; end if;
  if tg_table_name = 'commitment_checkin' then
    -- A check-in also goes with its task, its person or its whole project: only an answer taken back is an act of its own.
    if tg_op = 'DELETE' and not exists (
      select 1 from public.plan_task t join public.person p on p.id = old.person_id join public.project j on j.id = old.project_id where t.id = old.task_id) then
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
create trigger commitment_checkin_taken_back_audit after delete on commitment_checkin for each row execute function app.audit_commitments();
