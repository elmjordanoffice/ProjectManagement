-- The day a payment request's invoice arrived, or the day it was paid, can be corrected (docs/living-plans.md section 6.4).
--
-- Each was recorded once and for good, so one wrong press said that a payment had come in. The project manager, who records the two
-- days, can now give another day or take one back. The request itself stays sent, as it was: only the day changes, and the due date with
-- the invoice's. The audit log keeps the day it was and the day it is, who changed it and when. A report or a closure pack that was given
-- keeps what it said.

-- Nothing but the function below changes a day that was recorded: it says for which document while it does.
create or replace function app.freeze_outgoing() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_corrects boolean := current_setting('app.corrects_day', true) is not distinct from old.id::text;
begin
  if old.status <> 'draft' and (new.kind, new.title, new.language, new.content, new.to_party_id, new.acceptance_id,
       new.trigger_fact_id, new.trigger_fact_key, new.trigger_fact_hash, new.trigger_fact_label, new.trigger_on, new.trigger_note,
       new.org_id, new.project_id, new.sequence, new.created_by, new.rule_id, new.occurs_on, new.period_from, new.period_to)
     is distinct from (old.kind, old.title, old.language, old.content, old.to_party_id, old.acceptance_id,
       old.trigger_fact_id, old.trigger_fact_key, old.trigger_fact_hash, old.trigger_fact_label, old.trigger_on, old.trigger_note,
       old.org_id, old.project_id, old.sequence, old.created_by, old.rule_id, old.occurs_on, old.period_from, old.period_to) then
    raise exception 'only a draft document changes' using errcode = '42501';
  end if;
  if old.status in ('sent', 'cancelled') and new.status is distinct from old.status then
    raise exception 'a sent or cancelled document keeps its status' using errcode = '42501';
  end if;
  if old.status = 'cancelled' and (to_jsonb(new) - 'version' - 'updated_at') is distinct from (to_jsonb(old) - 'version' - 'updated_at') then
    raise exception 'a cancelled document does not change' using errcode = '42501';
  end if;
  if old.status = 'sent' and (new.sent_by, new.sent_at, new.sent_on, new.shared_with_roles, new.approved_by, new.approved_at, new.recipients)
     is distinct from (old.sent_by, old.sent_at, old.sent_on, old.shared_with_roles, old.approved_by, old.approved_at, old.recipients) then
    raise exception 'a sent document keeps how it was sent' using errcode = '42501';
  end if;
  -- Recorded once, and changed after that only as a correction of that one day (app.correct_payment_day).
  if old.invoice_received_on is not null and not v_corrects
     and (new.invoice_received_on, new.due_on) is distinct from (old.invoice_received_on, old.due_on) then
    raise exception 'the invoice receipt is recorded once' using errcode = '42501';
  end if;
  if old.outcome is not null and not (v_corrects and old.outcome = 'paid') and (new.outcome, new.outcome_on, new.outcome_by) is distinct from (old.outcome, old.outcome_on, old.outcome_by) then
    raise exception 'the outcome is recorded once' using errcode = '42501';
  end if;
  return new;
end $$;

-- As 0183 has it, with a day that is corrected said as that, and with both days.
create or replace function app.audit_living() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  rec record;
  action text;
  details jsonb := '{}';
begin
  if tg_op = 'DELETE' then rec := old; else rec := new; end if;
  -- A write that changes nothing but the row version is not an event.
  if tg_op = 'UPDATE' and (to_jsonb(new) - 'version' - 'updated_at') = (to_jsonb(old) - 'version' - 'updated_at') then
    return null;
  end if;
  if tg_table_name = 'contract_setup' then
    action := 'contract_setup.confirm';
    details := jsonb_build_object('version', rec.version);
  elsif tg_table_name = 'due_rule' then
    if tg_op = 'INSERT' then
      action := 'due_rule.confirm';
    elsif new.status = 'stopped' and old.status <> 'stopped' then
      action := 'due_rule.stop';
    elsif new.status = 'off_calendar' and old.status <> 'off_calendar' then
      action := 'due_rule.off_calendar';
    else
      action := 'due_rule.change';
    end if;
    details := jsonb_build_object('kind', rec.kind, 'status', rec.status, 'version', rec.version, 'task', rec.anchor_task_id);
  elsif tg_table_name = 'due_mark' then
    action := 'due_mark.' || case when tg_op = 'DELETE' then 'undo' else 'mark' end;
    details := jsonb_build_object('rule', rec.rule_id, 'status', rec.status);
  elsif tg_table_name = 'acceptance' then
    if tg_op = 'INSERT' then
      action := 'acceptance.deliver';
    elsif tg_op = 'DELETE' then
      action := 'acceptance.delete';
    elsif new.round < old.round or (new.round = old.round and old.status = 'defects' and new.status = 'delivered') then
      action := 'acceptance.take_back';
    elsif new.round <> old.round then
      action := 'acceptance.deliver_again';
    elsif new.shared_at is not null and old.shared_at is null then
      action := 'acceptance.share';
    elsif new.status is distinct from old.status then
      action := case
        when new.status = 'deemed' then 'acceptance.deem'
        when new.answered_by is not null and old.answered_by is null then 'acceptance.answer'
        else 'acceptance.record' end;
    else
      action := 'acceptance.change';
    end if;
    details := jsonb_build_object('status', rec.status, 'version', rec.version, 'task', rec.task_id, 'rule', rec.review_rule_id);
  elsif tg_table_name = 'outgoing' then
    if tg_op = 'INSERT' then
      action := 'outgoing.compose';
    elsif new.status is distinct from old.status then
      action := 'outgoing.' || case new.status when 'approved' then 'approve' when 'draft' then 'reopen' when 'cancelled' then 'cancel' else 'sent' end;
    elsif old.outcome is not null and (new.outcome, new.outcome_on) is distinct from (old.outcome, old.outcome_on) then
      action := 'outgoing.correct_paid';
      details := jsonb_build_object('was', old.outcome_on, 'now', new.outcome_on);
    elsif old.invoice_received_on is not null and new.invoice_received_on is distinct from old.invoice_received_on then
      action := 'outgoing.correct_invoice';
      details := jsonb_build_object('was', old.invoice_received_on, 'now', new.invoice_received_on);
    elsif (new.outcome, new.outcome_on) is distinct from (old.outcome, old.outcome_on) then
      action := 'outgoing.outcome';
    elsif new.invoice_received_on is distinct from old.invoice_received_on then
      action := 'outgoing.invoice_received';
    else
      action := 'outgoing.edit';
    end if;
    details := details || jsonb_build_object('kind', rec.kind, 'status', rec.status, 'version', rec.version, 'acceptance', rec.acceptance_id);
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), rec.org_id, rec.project_id, app.user_id(), action, tg_table_name, rec.id, jsonb_strip_nulls(details));
  return null;
end $$;

-- Gives another day, or takes the day back where none is given. `p_which`: the day the invoice arrived, or the day it was paid.
create function app.correct_payment_day(p_id uuid, p_version integer, p_which text, p_on date, p_due_on date) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.outgoing;
  v_version integer;
begin
  select * into o from public.outgoing where id = p_id and org_id = app.org_id() for update;
  if o.id is null then raise exception 'document not found' using errcode = 'P0002'; end if;
  if not app.is_project_manager(o.project_id) then
    raise exception 'only the project manager corrects a day of a payment' using errcode = '42501';
  end if;
  if o.kind <> 'payment_request' or o.status <> 'sent' or p_which is null or p_which not in ('invoice', 'paid')
     or (p_which = 'invoice' and o.invoice_received_on is null) or (p_which = 'paid' and o.outcome is distinct from 'paid') then
    raise exception 'only a day that was recorded is corrected' using errcode = '22023';
  end if;
  if o.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if p_which = 'invoice' and p_on is not null then perform app.check_due_on(o.content, p_on, p_due_on); end if;
  perform set_config('app.corrects_day', o.id::text, true);
  if p_which = 'invoice' then
    update public.outgoing set invoice_received_on = p_on, due_on = case when p_on is not null then p_due_on end, updated_at = now(), version = version + 1
    where id = o.id returning version into v_version;
  else
    update public.outgoing set outcome = case when p_on is not null then o.outcome end, outcome_on = p_on, outcome_by = case when p_on is not null then app.user_id() end,
      updated_at = now(), version = version + 1
    where id = o.id returning version into v_version;
  end if;
  perform set_config('app.corrects_day', '', true);
  return v_version;
end $$;
revoke all on function app.correct_payment_day(uuid, integer, text, date, date) from public;
grant execute on function app.correct_payment_day(uuid, integer, text, date, date) to almodeer_app;
