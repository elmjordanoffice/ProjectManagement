-- What was answered is said to whoever it was asked of or for, and one slip is taken back (docs/closure-and-portfolio.md sections
-- 4.6 and 4.8, docs/delivery-and-agile.md section 8).

-- The link to a closure pack went on asking for an answer after one was given. It says it now: whether the pack was accepted or
-- returned and on which day, and for the certificate who accepted it and with which exceptions. Of an answer on paper the signature
-- says who, and the reason of a return is between the two who have accounts.
create function app.pack_link_answer(p_token text) returns table (outcome text, answered_on date, via text, by_name text, by_role text, reason text)
language sql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
  select o.outcome::text, o.outcome_on, c.answer_via,
    case when c.answer_via = 'app' then u.name end,
    case when c.answer_via = 'app' then (select pe.role_title from public.project_member pm join public.person pe on pe.id = pm.person_id where pm.project_id = o.project_id and pm.user_id = o.outcome_by) end,
    case when o.outcome::text = 'signed' then c.answer_reason end
  from app.live_pack_link(p_token) l
  join public.outgoing o on o.id = l.pack_id
  join public.closure_pack c on c.outgoing_id = o.id
  left join public.app_user u on u.id = o.outcome_by
  where o.outcome is not null
$$;
revoke execute on function app.pack_link_answer(text) from public;
grant execute on function app.pack_link_answer(text) to almodeer_app;

-- A handover accepted with exceptions leaves work to do, and nothing made it work. The task a manager makes of them is kept with the
-- pack; with the task deleted, the exceptions wait again.
alter table closure_pack add column exceptions_task_id uuid;
alter table closure_pack add constraint closure_pack_exceptions_task_fkey
  foreign key (project_id, exceptions_task_id) references plan_task(project_id, id) on delete set null (exceptions_task_id);
alter table closure_pack add constraint closure_pack_exceptions_check check (exceptions_task_id is null or answer_reason is not null);
create index closure_pack_exceptions_idx on closure_pack(exceptions_task_id) where exceptions_task_id is not null;
comment on column closure_pack.exceptions_task_id is 'The task made of the exceptions it was accepted with; null while nobody has made one.';

create function app.make_exceptions_a_task(p_pack uuid, p_task uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  o public.outgoing;
  c public.closure_pack;
begin
  select * into o from public.outgoing x where x.id = p_pack and x.org_id = app.org_id() and x.kind::text = 'closure_pack';
  if o.id is null or not app.manages_project(o.project_id) then raise exception 'pack not found' using errcode = 'P0002'; end if;
  select * into c from public.closure_pack x where x.outgoing_id = o.id for update;
  if o.outcome is distinct from 'signed' or c.answer_reason is null or c.exceptions_task_id is not null then raise exception 'noLongerValid' using errcode = '22023'; end if;
  if not exists (select 1 from public.plan_task t where t.id = p_task and t.project_id = o.project_id) then raise exception 'task not found' using errcode = 'P0002'; end if;
  update public.closure_pack set exceptions_task_id = p_task, updated_at = now() where outgoing_id = o.id;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), o.org_id, o.project_id, app.user_id(), 'closure_pack.exceptions_task', 'outgoing', o.id, jsonb_build_object('task', p_task));
end $$;
revoke execute on function app.make_exceptions_a_task(uuid, uuid) from public;
grant execute on function app.make_exceptions_a_task(uuid, uuid) to almodeer_app;

-- One press accepts an item for the client, and there was no way back from a slip. Whoever accepted it takes that back within the
-- hour, while it is the last answer on the item; an answer that stood longer stays. What was taken back stays in the record of changes.
create or replace function app.append_only_item() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if tg_op = 'DELETE' and (not exists (select 1 from public.project p where p.id = old.project_id)
                           or not exists (select 1 from public.plan_task t where t.id = old.task_id)
                           or (tg_table_name = 'item_acceptance' and current_setting('app.takes_back', true) = old.id::text)) then
    return old;
  end if;
  raise exception '% rows are only added', tg_table_name using errcode = '42501';
end $$;

create function app.take_back_acceptance(p_answer uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  a public.item_acceptance;
begin
  select * into a from public.item_acceptance x where x.id = p_answer and x.org_id = app.org_id() and x.recorded_by = app.user_id();
  if a.id is null or not app.can_see_project(a.project_id) then raise exception 'answer not found' using errcode = 'P0002'; end if;
  perform 1 from public.plan_task t where t.id = a.task_id for update;
  if a.outcome <> 'accepted' or a.at < now() - interval '1 hour' or exists (select 1 from public.item_acceptance x where x.task_id = a.task_id and (x.at, x.id) > (a.at, a.id)) then
    raise exception 'noLongerValid' using errcode = '22023';
  end if;
  perform set_config('app.takes_back', a.id::text, true);
  delete from public.item_acceptance where id = a.id;
  perform set_config('app.takes_back', '', true);
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), a.org_id, a.project_id, app.user_id(), 'item_acceptance.taken_back', 'item_acceptance', a.id, jsonb_build_object('task', a.task_id, 'evidence', a.evidence));
end $$;
revoke execute on function app.take_back_acceptance(uuid) from public;
grant execute on function app.take_back_acceptance(uuid) to almodeer_app;
-- Whoever has the sprint open reads it again, as when the answer came.
drop trigger item_acceptance_notify on item_acceptance;
create trigger item_acceptance_notify after insert or delete on item_acceptance for each row execute function app.notify_plan();

-- The client's product owner reads what became of what they asked for, and on which day: that it is part of the contract, before it
-- is in the backlog too. The reason the decision was made for is written in our own log and is not theirs to read.
drop function app.my_requests(uuid);
create function app.my_requests(p_project uuid) returns table (id uuid, number integer, request text, received_on date, state text, answered_on date, answered_at timestamptz)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select c.id, c.number, c.request, c.received_on,
    case when d.chosen_option = 'change' then 'change' when became.at is not null then 'added' when d.chosen_option = 'in_scope' then 'in_scope' else 'looking' end,
    d.decided_on, greatest(d.decided_at, became.at)
  from public.change_request c
  left join lateral (select x.chosen_option, x.decided_on, x.decided_at from public.decision x
                     where x.change_request_id = c.id and x.status = 'decided' and x.chosen_option in ('change', 'in_scope') order by x.decided_at desc limit 1) d on true
  left join lateral (select l.created_at as at from public.record_link l
                     where l.from_type = 'change_request' and l.from_id = c.id and l.relation = 'became' and l.to_type = 'plan_task' limit 1) became on true
  where c.project_id = p_project and c.org_id = app.org_id() and c.origin = 'client' and c.created_by = app.user_id()
    and app.reading_party(p_project) is not null
  order by c.number
$$;
revoke execute on function app.my_requests(uuid) from public;
grant execute on function app.my_requests(uuid) to almodeer_app;

-- A stand-up that says nothing is no answer: no line for the day, nothing stuck, and no word that day on how sure they are of what
-- they hold in it. That somebody has nothing for the day is an answer once they say so, in their line. It is told of one's own answer,
-- and of anybody's to those who read the stand-ups.
create function app.standup_said(p_answer uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select a.today_line is not null or a.stuck <> '[]' or exists (
    select 1 from public.commitment_checkin k join public.plan_task t on t.id = k.task_id
    where k.project_id = a.project_id and k.person_id = a.person_id and k.checked_on = a.on_day
      and t.backlog_rank is not null and t.sprint_id is not distinct from coalesce(a.sprint_id, t.sprint_id))
  from public.standup_answer a where a.id = p_answer and a.org_id = app.org_id() and (app.is_me(a.person_id) or app.reads_team_records(a.project_id))
$$;
revoke execute on function app.standup_said(uuid) from public;
grant execute on function app.standup_said(uuid) to almodeer_app;

-- As migration 0177 has them, counting and giving the answers that say something.
create or replace function app.standup_summary(p_sprint uuid, p_day date)
returns table (answers jsonb, answered integer, expected integer, still_to_come integer, stuck_items integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with x as (
    select s.* from public.sprint s where s.id = p_sprint and s.org_id = app.org_id() and app.reads_team_records(s.project_id)),
  asked as (
    select distinct ta.person_id from x
    join public.plan_task t on t.sprint_id = x.id and t.backlog_rank is not null
    join public.task_assignment ta on ta.task_id = t.id),
  given as (
    select a.*, pe.name as person_name, u.name as recorded_by_name from x
    join public.standup_answer a on a.sprint_id = x.id and a.on_day = p_day and app.standup_said(a.id)
    join public.person pe on pe.id = a.person_id
    join public.app_user u on u.id = a.recorded_by)
  select
    coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'version', g.version, 'personId', g.person_id, 'name', g.person_name, 'at', g.at,
                'todayLine', g.today_line, 'stuck', g.stuck, 'asTold', g.as_told, 'recordedBy', g.recorded_by_name)
              order by jsonb_array_length(g.stuck) = 0, g.at, g.id) from given g), '[]'),
    (select count(*)::integer from given g where g.person_id in (select person_id from asked)),
    (select count(*)::integer from asked),
    (select count(*)::integer from asked a where a.person_id not in (select g.person_id from given g)),
    (select count(distinct j->>'taskId')::integer from given g, jsonb_array_elements(g.stuck) j)
  from x
$$;

create or replace function app.flow_standup_summary(p_project uuid, p_day date)
returns table (answers jsonb, answered integer, expected integer, still_to_come integer, stuck_items integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with x as (
    select pr.id from public.project pr where pr.id = p_project and pr.org_id = app.org_id() and app.reads_team_records(pr.id) and app.records_open(pr.id, null)),
  asked as (
    select distinct ta.person_id from x
    join public.plan_task t on t.project_id = x.id and t.backlog_rank is not null and t.status = 'in_progress'
    join public.task_assignment ta on ta.task_id = t.id),
  given as (
    select a.*, pe.name as person_name, u.name as recorded_by_name from x
    join public.standup_answer a on a.project_id = x.id and a.sprint_id is null and a.on_day = p_day and app.standup_said(a.id)
    join public.person pe on pe.id = a.person_id
    join public.app_user u on u.id = a.recorded_by)
  select
    coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'version', g.version, 'personId', g.person_id, 'name', g.person_name, 'at', g.at,
                'todayLine', g.today_line, 'stuck', g.stuck, 'asTold', g.as_told, 'recordedBy', g.recorded_by_name)
              order by jsonb_array_length(g.stuck) = 0, g.at, g.id) from given g), '[]'),
    (select count(*)::integer from given g where g.person_id in (select person_id from asked)),
    (select count(*)::integer from asked),
    (select count(*)::integer from asked a where a.person_id not in (select g.person_id from given g)),
    (select count(distinct j->>'taskId')::integer from given g, jsonb_array_elements(g.stuck) j)
  from x
$$;
