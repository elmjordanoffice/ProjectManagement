-- One honest schedule story (UX pass): where a deadline comes from and whether the contract gives a
-- second date for it, and an owner's own date for an overdue commitment. Additive only.

-- A deadline's source ("Clause 4.4"), and, while the contract gives two dates for the same thing,
-- the other date and its source. An open conflict is a second date not yet settled with the client;
-- settling it keeps one date and clears the other.
alter table plan_task
  add column deadline_source text check (deadline_source is null or length(btrim(deadline_source)) between 1 and 80),
  add column alt_deadline date,
  add column alt_deadline_source text check (alt_deadline_source is null or length(btrim(alt_deadline_source)) between 1 and 80),
  add constraint plan_task_alt_deadline_check check (alt_deadline is null or (deadline is not null and alt_deadline <> deadline)),
  add constraint plan_task_alt_source_check check (alt_deadline_source is null or alt_deadline is not null);

grant update (deadline_source, alt_deadline, alt_deadline_source) on plan_task to almodeer_app;

-- The task history records a change to a deadline's source or second date as a deadline change.
-- A change to the deadline itself is already recorded by app.audit_plan, so it is not counted twice.
create function app.audit_deadline_terms() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if new.deadline is distinct from old.deadline then return null; end if;
  if new.deadline_source is not distinct from old.deadline_source
     and new.alt_deadline is not distinct from old.alt_deadline
     and new.alt_deadline_source is not distinct from old.alt_deadline_source then
    return null;
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), new.org_id, new.project_id, app.user_id(), 'plan_task.update', 'plan_task', new.id,
    jsonb_build_object('changed', jsonb_build_array('deadline'), 'percent', new.percent_complete, 'duration', new.duration));
  return null;
end $$;

create trigger plan_task_deadline_terms_audit after update of deadline_source, alt_deadline, alt_deadline_source on plan_task
  for each row execute function app.audit_deadline_terms();

-- How many dates the contract still gives two ways, for readiness: an open conflict is an issue not
-- yet settled with the client. A count only, so it is the same for everyone who sees readiness and
-- shows nothing of the plan; null for anyone else.
create function app.open_date_conflicts(p uuid) returns integer
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select case when not app.sees_readiness(p) then null else (
    select count(*)::int from public.plan_task t
    where t.project_id = p and t.org_id = app.org_id() and t.alt_deadline is not null)
  end
$$;

-- When an overdue commitment will land, in its owner's words. The plan keeps its own dates until
-- the project manager chooses to use this one.
alter table commitment_checkin
  add column expected_on date,
  add constraint commitment_checkin_expected_check check (expected_on is null or expected_on >= checked_on);

-- A check-in that gives a date instead of a confidence: the owner says the work will land later than
-- agreed, and when. The same people may give it as may check in (app.check_in decides, and records
-- the progress and any progress draft it confirms); the date is then added to that check-in.
create function app.expect_landing(p_task uuid, p_person uuid, p_expected date, p_percent smallint, p_note text, p_draft uuid, p_today date)
returns table (checkin_id uuid, task_version integer)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  r record;
begin
  if p_expected is null or p_today is null or p_expected < p_today then
    raise exception 'the expected date is today or later' using errcode = '22023';
  end if;
  select c.checkin_id, c.task_version into r from app.check_in(p_task, p_person, 'will_miss', p_percent, p_note, p_draft, p_today) c;
  update public.commitment_checkin set expected_on = p_expected where id = r.checkin_id;
  return query select r.checkin_id, r.task_version;
end $$;

revoke all on function app.audit_deadline_terms(), app.open_date_conflicts(uuid),
  app.expect_landing(uuid, uuid, date, smallint, text, uuid, date) from public;
grant execute on function app.open_date_conflicts(uuid), app.expect_landing(uuid, uuid, date, smallint, text, uuid, date) to almodeer_app;
