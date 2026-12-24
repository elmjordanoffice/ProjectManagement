-- Two pages could take back an ask, each through a function of its own: app.take_back_not_heard (0143) by the answer, and
-- app.take_back_ask (0151) by the work. An ask is one kept answer, so there is one way back for all of them, by the answers a
-- press wrote. It keeps what each of the two asked for: whoever gave the answer, on its own day, while it is the last on its
-- line and nobody has checked in on the work since. One that is already gone is passed over, as is one the reader may not see,
-- which reads the same: a part of a press may go back on its own before the press does. Of several, those that still can go
-- back do. It is refused when none can, and it finds nothing when all of them are gone. Who took what back is in the audit log.
drop function app.take_back_ask(uuid, uuid[], date);
drop function app.take_back_not_heard(uuid);
create function app.take_back_not_heard(p_answers uuid[]) returns setof uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_answer uuid;
  a public.not_heard_answer;
  v_found boolean := false;
  v_taken boolean := false;
begin
  foreach v_answer in array p_answers loop
    select n.* into a from public.not_heard_answer n where n.id = v_answer and n.org_id = app.org_id();
    continue when a.id is null or not app.manages_project(a.project_id);
    v_found := true;
    if a.answered_by is distinct from app.user_id() then
      raise exception 'only its author takes an answer back' using errcode = '42501';
    end if;
    continue when a.answered_on is distinct from app.project_day(a.project_id) or a.outgoing_id is not null
      or exists (select 1 from public.not_heard_answer l where l.project_id = a.project_id and l.line_key = a.line_key and (l.answered_at, l.id) > (a.answered_at, a.id))
      or (a.answer = 'asked' and a.line_key like 'commitment:%' and exists (
        select 1 from public.commitment_checkin c where c.task_id = split_part(a.line_key, ':', 2)::uuid and c.created_at >= a.answered_at));
    delete from public.not_heard_answer n where n.id = a.id;
    insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
    values (app.uuidv7(), a.org_id, a.project_id, app.user_id(), 'not_heard.take_back', 'not_heard_answer', a.id, jsonb_build_object('line', a.line_key, 'answer', a.answer));
    v_taken := true;
    return next a.id;
  end loop;
  if not v_found then
    raise exception 'answer not found' using errcode = 'P0002';
  end if;
  if not v_taken then
    raise exception 'an answer is taken back on its own day, while nothing stands on it' using errcode = '22023';
  end if;
end $$;
revoke all on function app.take_back_not_heard(uuid[]) from public;
grant execute on function app.take_back_not_heard(uuid[]) to almodeer_app;
