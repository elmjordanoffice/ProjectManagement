-- One press asks the owners of late work for a day (migration 0104, docs/ui/house-style.md section 20), so whoever
-- asked can take it back: on the day they asked, and while nobody has answered it. An ask that is taken back was
-- never given: its row goes, the owner no longer reads it beside their work, and the work can be asked about again.
-- Everything else in not_heard_answer stays kept, and so does an ask that is a message to another party. Who took an
-- ask back, and about which work, is in the audit log.
create function app.take_back_ask(p_project uuid, p_tasks uuid[], p_today date) returns setof uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  n record;
  v_found boolean := false;
begin
  if not app.manages_project(p_project) then
    raise exception 'only the managers ask' using errcode = '42501';
  end if;
  for n in
    select a.id, a.org_id, split_part(a.line_key, ':', 2)::uuid as task_id
    from public.not_heard_answer a
    where a.project_id = p_project and a.org_id = app.org_id() and a.answer = 'asked' and a.outgoing_id is null
      and a.line_key = any (select 'commitment:' || t.id from unnest(p_tasks) t(id))
      and a.answered_by = app.user_id() and a.answered_on = p_today
      and not exists (select 1 from public.commitment_checkin c
                      where c.task_id = split_part(a.line_key, ':', 2)::uuid and c.created_at >= a.answered_at)
    order by a.answered_at
  loop
    delete from public.not_heard_answer a where a.id = n.id;
    insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
    values (app.uuidv7(), n.org_id, p_project, app.user_id(), 'not_heard.take_back', 'not_heard_answer', n.id, jsonb_build_object('task', n.task_id));
    v_found := true;
    return next n.task_id;
  end loop;
  if not v_found then
    raise exception 'an ask is taken back on its own day by whoever asked, while nobody has answered it' using errcode = '22023';
  end if;
end $$;
revoke all on function app.take_back_ask(uuid, uuid[], date) from public;
grant execute on function app.take_back_ask(uuid, uuid[], date) to almodeer_app;
