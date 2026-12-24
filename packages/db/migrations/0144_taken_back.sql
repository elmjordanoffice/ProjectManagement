-- "Useful" or "Not for this project" said of a lesson can be taken back, as a check-in (0145) and an answer on Not heard yet
-- (0143) can: its row goes, and the lesson is offered to the project again. Only whoever answered, on the project's day they
-- answered. A lesson made into a risk is not taken back here: the risk stands in the register, where it can be set aside.
create function app.take_back_lesson_answer(p_project uuid, p_lesson uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.lesson_offer;
begin
  select l.* into o from public.lesson_offer l where l.project_id = p_project and l.lesson_id = p_lesson and l.org_id = app.org_id();
  if o.id is null or not app.manages_project(o.project_id) then
    raise exception 'answer not found' using errcode = 'P0002';
  end if;
  if o.answered_by is distinct from app.user_id() then
    raise exception 'only its author takes an answer back' using errcode = '42501';
  end if;
  if o.answer = 'made_risk' or o.offered_on is distinct from app.project_day(o.project_id) then
    raise exception 'an answer is taken back on its own day, while nothing stands on it' using errcode = '22023';
  end if;
  delete from public.lesson_offer l where l.id = o.id;
  -- Its row said who answered and when, so the audit log says that it was taken back.
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), o.org_id, o.project_id, app.user_id(), 'lesson_offer.take_back', 'lesson_offer', o.id, jsonb_build_object('lesson', o.lesson_id, 'answer', o.answer));
end $$;
revoke all on function app.take_back_lesson_answer(uuid, uuid) from public;
grant execute on function app.take_back_lesson_answer(uuid, uuid) to almodeer_app;

-- A draft of an entry that was set aside by a slip goes back among the drafts: by whoever set it aside, within a day of it. An entry
-- that was once confirmed stays set aside, with its reason. app.register_state trusts this function, as the owner of the tables,
-- and clears who set the draft aside; the audit says that it was put back.
create function app.put_back_draft(p_entry uuid) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  e public.register_entry;
  v integer;
begin
  select r.* into e from public.register_entry r where r.id = p_entry and r.org_id = app.org_id();
  if e.id is null or not app.manages_project(e.project_id) then
    raise exception 'draft not found' using errcode = 'P0002';
  end if;
  if e.state <> 'set_aside' or e.set_aside_by is distinct from app.user_id() then
    raise exception 'only whoever set a draft aside puts it back' using errcode = '42501';
  end if;
  if e.confirmed_at is not null or e.set_aside_at < now() - interval '1 day' then
    raise exception 'a draft is put back within a day, and never once it was confirmed' using errcode = '22023';
  end if;
  update public.register_entry r set state = 'draft' where r.id = e.id returning r.version into v;
  return v;
end $$;
revoke all on function app.put_back_draft(uuid) from public;
grant execute on function app.put_back_draft(uuid) to almodeer_app;

create or replace function app.audit_registers() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  rec record;
  action text;
  details jsonb := '{}';
  v_act text := nullif(current_setting('app.register_act', true), '');
begin
  if tg_op = 'DELETE' then rec := old; else rec := new; end if;
  -- A write that changes nothing but the row version is not an event.
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'version' - 'updated_at') = (to_jsonb(old) - 'version' - 'updated_at') then
    return null;
  end if;
  if tg_table_name in ('register_entry', 'stakeholder', 'raci_assignment', 'communication_item', 'quality_check') then
    action := tg_table_name || '.' || case
      when tg_op = 'INSERT' then case when new.state = 'confirmed' then 'add' else 'draft' end
      when tg_op = 'DELETE' then 'delete'
      when new.state is distinct from old.state then case new.state when 'confirmed' then 'confirm' when 'draft' then 'put_back' else 'set_aside' end
      when v_act = 'status' then 'status'
      when v_act = 'scope' then 'scope'
      when v_act like 'proposal:%' then 'apply'
      else 'change' end;
    details := jsonb_build_object('state', rec.state, 'origin', rec.origin, 'version', rec.version,
      'proposal', case when v_act like 'proposal:%' then substr(v_act, 10) end);
    if tg_table_name = 'register_entry' then
      details := details || jsonb_build_object('kind', rec.kind, 'status', rec.status, 'number', rec.number,
        'scope', case when rec.kind = 'lesson' then rec.scope end);
    elsif tg_table_name = 'raci_assignment' then
      details := details || jsonb_build_object('person', rec.person_id, 'task', rec.task_id);
    elsif tg_table_name = 'quality_check' then
      details := details || jsonb_build_object('status', rec.status, 'task', rec.task_id);
    end if;
  elsif tg_table_name = 'register_proposal' then
    action := 'register_proposal.' || case when tg_op = 'INSERT' then 'propose' else new.state end;
    details := jsonb_build_object('subject', rec.subject_table, 'row', rec.subject_id, 'read_version', rec.read_version,
      'action', rec.action, 'origin', rec.origin, 'state', rec.state);
  elsif tg_table_name = 'stakeholder_assessment' then
    action := 'stakeholder_assessment.add';
    details := jsonb_build_object('stakeholder', rec.stakeholder_id);
  elsif tg_table_name = 'budget_line' then
    action := 'budget_line.' || case tg_op when 'INSERT' then 'add' when 'DELETE' then 'delete' else 'change' end;
    details := jsonb_build_object('origin', rec.origin, 'task', rec.task_id, 'version', rec.version);
  elsif tg_table_name = 'cost_import' then
    action := 'cost_import.' || case tg_op when 'INSERT' then 'import' else 'undo' end;
    details := jsonb_build_object('rows_read', rec.rows_read, 'rows_kept', rec.rows_kept);
  elsif tg_table_name = 'cost_entry' then
    action := 'cost_entry.' || case tg_op when 'INSERT' then 'add' when 'DELETE' then 'delete' else 'change' end;
    details := jsonb_build_object('line', rec.line_id, 'source', rec.source, 'import', rec.import_id, 'version', rec.version);
  elsif tg_table_name = 'change_request' then
    action := 'change_request.' || case tg_op when 'INSERT' then 'record' else 'change' end;
    details := jsonb_build_object('origin', rec.origin, 'number', rec.number, 'version', rec.version);
  elsif tg_table_name = 'decision' then
    action := 'decision.' || case
      when tg_op = 'INSERT' then 'raise'
      when tg_op = 'DELETE' then 'delete'
      when new.status is distinct from old.status then 'decide'
      when new.outcome is distinct from old.outcome then 'outcome'
      else 'change' end;
    details := jsonb_build_object('kind', rec.kind, 'status', rec.status, 'outcome', rec.outcome, 'version', rec.version,
      'request', rec.change_request_id, 'task', rec.task_id, 'replaces', rec.replaces_id);
  elsif tg_table_name = 'record_link' then
    action := 'record_link.' || case tg_op when 'INSERT' then 'link' else 'unlink' end;
    details := jsonb_build_object('relation', rec.relation, 'from_type', rec.from_type, 'from', rec.from_id, 'to_type', rec.to_type, 'to', rec.to_id);
  elsif tg_table_name = 'gap_check_answer' then
    action := 'gap_check.' || case tg_op when 'DELETE' then 'reopen' else 'dismiss' end;
    details := jsonb_build_object('check', rec.check_code, 'version', rec.version);
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), rec.org_id, rec.project_id, app.user_id(), action, tg_table_name, rec.id, jsonb_strip_nulls(details));
  return null;
end $$;
