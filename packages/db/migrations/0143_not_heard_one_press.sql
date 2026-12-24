-- One press answers a line of Not heard yet (docs/ui/pages/roles.md section 8), and whoever pressed it can take it back.
--
-- "We heard" says how the word came: by phone, in a message or in a meeting. A note can still stand with it, and one of the
-- two is needed. "Not needed" closes the line by itself, and a reason can be given.
alter table not_heard_answer
  add column how text check (how in ('phone', 'message', 'meeting')),
  add constraint not_heard_answer_how check (how is null or answer = 'heard'),
  drop constraint not_heard_answer_check2,
  drop constraint not_heard_answer_check3,
  add constraint not_heard_answer_heard check (answer <> 'heard' or ((note is not null or how is not null) and quiet_until is not null)),
  add constraint not_heard_answer_not_needed check (answer <> 'not_needed' or quiet_until is null);

drop function app.answer_not_heard(uuid, text, text, text, date);
create function app.answer_not_heard(p_project uuid, p_key text, p_answer text, p_note text, p_record_on date, p_how text default null) returns uuid
language plpgsql volatile security invoker set search_path = pg_catalog, public, pg_temp as $$
declare
  v_id uuid := app.uuidv7();
  v_note text := nullif(btrim(p_note), '');
  -- The project's day, pinned in development and tests (app.today), as app.project_day gives it.
  v_today date := coalesce(nullif(current_setting('app.today', true), '')::date,
    (select (now() at time zone pr.time_zone)::date from public.project pr where pr.id = p_project));
begin
  if not app.manages_project(p_project) then raise exception 'notAllowed' using errcode = '42501'; end if;
  if p_answer not in ('heard', 'not_needed') then raise exception 'invalid' using errcode = '22023'; end if;
  if length(v_note) > 500 or (p_answer = 'heard' and v_note is null and p_how is null) then raise exception 'noteRequired' using errcode = '22023'; end if;
  if p_answer = 'not_needed' and p_record_on is null then raise exception 'invalid' using errcode = '22023'; end if;
  insert into public.not_heard_answer (id, org_id, project_id, line_key, answer, note, how, answered_on, quiet_until, record_on, answered_by)
  values (v_id, app.org_id(), p_project, p_key, p_answer, v_note, case when p_answer = 'heard' then p_how end, v_today,
    case when p_answer = 'heard' then app.add_working_days(p_project, v_today, 10) end,
    case when p_answer = 'not_needed' then p_record_on end, app.user_id());
  return v_id;
end $$;
revoke all on function app.answer_not_heard(uuid, text, text, text, date, text) from public;
grant execute on function app.answer_not_heard(uuid, text, text, text, date, text) to almodeer_app;

-- An answer that is taken back was never given, as a check-in is (0145): its row goes, and the line stands as it did. Only
-- whoever gave it, on the day it was given, while it is the last answer on its line. An ask of the owners on our side goes the
-- same way while none of them has checked in since; an ask by letter is cancelled with its letter instead.
create function app.take_back_not_heard(p_answer uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  a public.not_heard_answer;
begin
  select n.* into a from public.not_heard_answer n where n.id = p_answer and n.org_id = app.org_id();
  if a.id is null or not app.manages_project(a.project_id) then
    raise exception 'answer not found' using errcode = 'P0002';
  end if;
  if a.answered_by is distinct from app.user_id() then
    raise exception 'only its author takes an answer back' using errcode = '42501';
  end if;
  if a.answered_on is distinct from app.project_day(a.project_id) or a.outgoing_id is not null
     or exists (select 1 from public.not_heard_answer l where l.project_id = a.project_id and l.line_key = a.line_key and (l.answered_at, l.id) > (a.answered_at, a.id))
     or (a.answer = 'asked' and exists (
       select 1 from public.commitment_checkin c
       where a.line_key like 'commitment:%' and c.task_id = split_part(a.line_key, ':', 2)::uuid and c.person_id = any (a.asked_person_ids) and c.created_at >= a.answered_at)) then
    raise exception 'an answer is taken back on its own day, while nothing stands on it' using errcode = '22023';
  end if;
  delete from public.not_heard_answer n where n.id = a.id;
end $$;
revoke all on function app.take_back_not_heard(uuid) from public;
grant execute on function app.take_back_not_heard(uuid) to almodeer_app;
