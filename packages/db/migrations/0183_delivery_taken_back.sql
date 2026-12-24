-- A delivery recorded by mistake is taken back a step at a time, and what a client told us stays (docs/living-plans.md section 6.1),
-- from the code review of 24 December 2026.
--
-- "Undo", just after "Deliver again", removed the whole delivery: the round before it, its day, the defects the client had listed,
-- their note and their day, and that the client was asked. A new round now keeps the one it replaced, and its Undo puts that back.
-- A delivery is only removed whole while it is the first and has no answer.

-- What stood before the last "Deliver again", as the row held it: written by the trigger below alone, and cleared once it is put
-- back. It holds what the client may have written, so it is read with the row, by the managers.
alter table acceptance add column replaced jsonb;
alter table acceptance add constraint acceptance_replaced_check check (replaced is null or round > 1);
comment on column acceptance.replaced is 'The round the last new delivery replaced, for its Undo; null for a first delivery, or one a release gave.';

-- As migration 0013 has it, and a new round keeps the one before it.
create or replace function app.freeze_acceptance() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
  v_frozen boolean := exists (select 1 from public.outgoing o where o.acceptance_id = old.id and o.status in ('approved', 'sent'));
begin
  if tg_op = 'DELETE' then
    -- Removing a whole project (the demo is replaced this way) takes its acceptances with it. That
    -- cascade runs as the table owner after the project row is gone; the app cannot delete a project.
    if v_owner and not exists (select 1 from public.project p where p.id = old.project_id) then
      return old;
    end if;
    if v_frozen then
      raise exception 'an acceptance with an approved payment request does not change' using errcode = '42501';
    end if;
    -- Deleting the milestone cascades here as the table owner, past the delete policy, so the rule
    -- that only a delivery still waiting (or sent back with defects) may go is kept here too.
    if old.status not in ('delivered', 'defects') then
      raise exception 'an accepted delivery is not deleted' using errcode = '42501';
    end if;
    return old;
  end if;
  if v_frozen and (to_jsonb(new) - 'version' - 'updated_at') is distinct from (to_jsonb(old) - 'version' - 'updated_at') then
    raise exception 'an acceptance with an approved payment request does not change' using errcode = '42501';
  end if;
  -- A new round keeps the one it replaces, for its Undo. One that a delivered release gave keeps none: the release would still
  -- say that it was delivered.
  if new.round = old.round + 1 then
    new.replaced := case when not v_owner then jsonb_build_object(
      'status', old.status, 'delivered_on', old.delivered_on, 'review_rule_id', old.review_rule_id, 'review_due', old.review_due,
      'shared_at', old.shared_at, 'shared_by', old.shared_by, 'defects_on', old.defects_on, 'defects_note', old.defects_note,
      'answered_by', old.answered_by, 'answered_at', old.answered_at) end;
  end if;
  -- The database's own functions run as the owner of this table and set exactly what they check.
  if v_owner then
    return new;
  end if;
  if new.status = 'deemed' and old.status <> 'deemed' then
    raise exception 'only the project manager counts a delivery as accepted' using errcode = '42501';
  end if;
  if new.evidence = 'in_app' and old.evidence is distinct from 'in_app' then
    raise exception 'only the client answers in the app' using errcode = '42501';
  end if;
  if new.round <> old.round then
    if new.round <> old.round + 1 or new.status <> 'delivered' then
      raise exception 'a new delivery is the next round, waiting for an answer' using errcode = '23514';
    end if;
    if old.status not in ('delivered', 'defects') then
      raise exception 'alreadyAnswered' using errcode = '22023';
    end if;
    new.shared_at := null;
    new.shared_by := null;
    new.answered_by := null;
    new.answered_at := null;
    new.accepted_on := null;
    new.evidence := null;
    new.evidence_note := null;
    new.defects_on := null;
    new.defects_note := null;
    return new;
  end if;
  -- The client's answer in the app, and a delivery the project manager counted as accepted, stay as given.
  if (old.answered_by is not null or old.status = 'deemed')
     and (new.status, new.accepted_on, new.evidence, new.evidence_note, new.defects_on, new.defects_note, new.delivered_on,
          new.review_rule_id, new.review_due)
     is distinct from (old.status, old.accepted_on, old.evidence, old.evidence_note, old.defects_on, old.defects_note, old.delivered_on,
          old.review_rule_id, old.review_due) then
    raise exception 'an answer given in the app or counted by the project manager stays as given' using errcode = '42501';
  end if;
  return new;
end $$;

-- As migration 0013 has it, and what is taken back is said to be: a round, or an answer recorded by mistake.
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
    elsif (new.outcome, new.outcome_on) is distinct from (old.outcome, old.outcome_on) then
      action := 'outgoing.outcome';
    elsif new.invoice_received_on is distinct from old.invoice_received_on then
      action := 'outgoing.invoice_received';
    else
      action := 'outgoing.edit';
    end if;
    details := jsonb_build_object('kind', rec.kind, 'status', rec.status, 'version', rec.version, 'acceptance', rec.acceptance_id);
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), rec.org_id, rec.project_id, app.user_id(), action, tg_table_name, rec.id, jsonb_strip_nulls(details));
  return null;
end $$;

-- The managers take back a delivery made again, while nobody has answered it and nobody was asked about it: the round before it
-- stands as it stood, with the client's answer, or the one recorded for them.
create function app.take_back_delivery(p_id uuid, p_version integer) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  a public.acceptance;
  b public.acceptance;
  v_version integer;
begin
  select * into a from public.acceptance where id = p_id and org_id = app.org_id() for update;
  if a.id is null then raise exception 'acceptance not found' using errcode = 'P0002'; end if;
  if not app.manages_project(a.project_id) then
    raise exception 'only the managers take back a delivery' using errcode = '42501';
  end if;
  if a.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if a.status <> 'delivered' then raise exception 'alreadyAnswered' using errcode = '22023'; end if;
  if a.replaced is null or a.shared_at is not null then raise exception 'noLongerValid' using errcode = '22023'; end if;
  b := jsonb_populate_record(null::public.acceptance, a.replaced);
  update public.acceptance
  set round = a.round - 1, status = b.status, delivered_on = b.delivered_on, review_rule_id = b.review_rule_id, review_due = b.review_due,
      shared_at = b.shared_at, shared_by = b.shared_by, defects_on = b.defects_on, defects_note = b.defects_note,
      answered_by = b.answered_by, answered_at = b.answered_at, replaced = null, updated_at = now(), version = version + 1
  where id = a.id returning version into v_version;
  return v_version;
end $$;
revoke execute on function app.take_back_delivery(uuid, integer) from public;
grant execute on function app.take_back_delivery(uuid, integer) to almodeer_app;

-- What a round replaced is the trigger's to write, so a new delivery brings none.
drop policy acceptance_insert on acceptance;
create policy acceptance_insert on acceptance for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and recorded_by = app.user_id()
  and status = 'delivered' and shared_at is null and answered_at is null and deemed_on is null and replaced is null
  and exists (select 1 from plan_task t where t.id = task_id and t.project_id = acceptance.project_id and t.owed_to_party_id = party_id));

-- Removed whole only while it is the first and has no answer: what the client said, in any round, doesn't go with it.
drop policy acceptance_delete on acceptance;
create policy acceptance_delete on acceptance for delete using (
  org_id = app.org_id() and app.is_project_manager(project_id) and status = 'delivered' and round = 1);

-- "Since you last looked", as migration 0111 has it: a release is said to be accepted only where the answer accepted it. It was said
-- of one sent back with defects too, and would have gone on being said of an answer taken back.
create or replace function app.changes_since(p uuid, p_since timestamptz)
returns table (at timestamptz, subject_type text, subject_id uuid, action text, fields text[], actor_id uuid, actor_name text, events integer, total integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with w as (
    select greatest(coalesce(p_since, '-infinity'::timestamptz), now() - interval '30 days') as since,
      app.manages_project(p) as manages, app.sees_plan(p) as plan, app.register_role(p) as reg, app.guest_party(p) as party,
      app.runs_sprints(p) as lead, app.is_product_owner(p) as po, app.reading_party(p) as reading
    where app.can_see_project(p)),
  ev as (
    select e.* from public.audit_event e, w where e.org_id = app.org_id() and e.project_id = p and e.at > w.since),
  mine as (select c.task_id from app.my_party_commitments(p) c where c.relation = 'owes'),
  shared as (select x as task_id from w, app.shared_task_ids(p, w.reading) x where w.reading is not null),
  task_lines as (
    select e.at, 'plan_task'::text as subject_type, t.id as subject_id, e.action,
      case when e.subject_type = 'task_link' then array['links']
           else coalesce((select array_agg(f) from jsonb_array_elements_text(e.details->'changed') f), '{}') end as fields,
      case when w.plan then e.actor_user_id end as actor_id, case when w.plan then u.name end as actor_name, 1 as events
    from ev e cross join w
    join public.plan_task t on t.id = case when e.subject_type = 'task_link' then (e.details->>'task')::uuid else e.subject_id end
    left join public.app_user u on u.id = e.actor_user_id
    where e.subject_type in ('plan_task', 'task_link') and t.project_id = p
      and (w.plan or (w.party is not null and t.id in (select task_id from mine) and e.action = 'plan_task.update'
                      and (e.details->'changed') ?| array['dates', 'duration', 'constraint', 'deadline']))),
  entry_lines as (
    select e.at, 'register_entry'::text, x.id, e.action, null::text[], null::uuid, null::text, 1
    from ev e cross join w
    join public.register_entry x on x.id = e.subject_id and x.project_id = p
    where e.subject_type = 'register_entry'
      and (w.manages or (x.state = 'confirmed'
        and e.details->>'state' = 'confirmed' and e.at >= x.confirmed_at
        and (w.reg = 'sponsor' or (w.reg = 'team' and app.names_me(x.owner_person_id, x.named_person_ids)))
        and e.action in ('register_entry.add', 'register_entry.confirm', 'register_entry.change', 'register_entry.status', 'register_entry.apply')))),
  budget_lines as (
    select max(e.at), 'budget'::text, null::uuid,
      case when e.subject_type = 'budget_line' then 'budget.lines' else 'budget.costs' end, null::text[], null::uuid, null::text, count(*)::integer
    from ev e cross join w
    where e.subject_type in ('budget_line', 'cost_entry', 'cost_import') and w.reg in ('manager', 'sponsor')
    group by case when e.subject_type = 'budget_line' then 'budget.lines' else 'budget.costs' end),
  sprint_lines as (
    select e.at, 'sprint'::text, e.subject_id, e.action, null::text[],
      case when w.plan then e.actor_user_id end, case when w.plan then u.name end, 1
    from ev e cross join w
    left join public.app_user u on u.id = e.actor_user_id
    where e.action in ('sprint.start', 'sprint.close') and (w.plan or w.po)),
  answer_lines as (
    select e.at, 'plan_task'::text, t.id, e.action, null::text[],
      case when w.plan then e.actor_user_id end, case when w.plan then u.name end, 1
    from ev e cross join w
    join public.plan_task t on t.id = (e.details->>'task')::uuid and t.project_id = p
    left join public.app_user u on u.id = e.actor_user_id
    where e.action in ('item_acceptance.accepted', 'item_acceptance.returned')
      and (w.manages or w.lead or w.po
           or (w.plan and exists (select 1 from public.task_assignment a where a.task_id = t.id and app.is_me(a.person_id)))
           or t.id in (select task_id from shared))),
  release_lines as (
    select e.at, 'release'::text, r.id, case when e.subject_type = 'release' then 'release.deliver' else 'release.accept' end, null::text[],
      e.actor_user_id, u.name, 1
    from ev e cross join w
    join public.release r on r.project_id = p
      and ((e.subject_type = 'release' and r.id = e.subject_id)
           or (e.subject_type = 'acceptance' and r.milestone_id = (select a.task_id from public.acceptance a where a.id = e.subject_id)))
    left join public.app_user u on u.id = e.actor_user_id
    where (e.action = 'release.deliver'
           or (e.action in ('acceptance.answer', 'acceptance.record', 'acceptance.deem') and e.details->>'status' in ('accepted', 'deemed')))
      and w.reg in ('manager', 'sponsor')),
  ask_lines as (
    select e.at, case when e.action = 'backlog.order_shared' then 'backlog' else 'change_request' end, e.subject_id,
      case when e.action = 'backlog.order_shared' then e.action else 'backlog.client_request' end, null::text[],
      e.actor_user_id, u.name, coalesce((e.details->>'count')::integer, 1)
    from ev e cross join w
    left join public.app_user u on u.id = e.actor_user_id
    where w.manages
      and (e.action = 'backlog.order_shared'
           or (e.action = 'change_request.record' and exists (
                 select 1 from public.change_request c join public.membership m on m.org_id = c.org_id and m.user_id = c.created_by and m.role = 'guest'
                 where c.id = e.subject_id and c.origin = 'client')))),
  share_lines as (
    select e.at, 'backlog_share'::text, coalesce((e.details->>'task')::uuid, (e.details->>'release')::uuid), e.action,
      array[e.details->>'subject'], null::uuid, null::text, 1
    from ev e cross join w
    where e.action = 'backlog_share.share' and w.reading is not null and (e.details->>'party')::uuid = w.reading),
  stuck_lines as (
    select a.at, 'standup_answer'::text, a.id, 'standup_answer.stuck', null::text[], null::uuid, null::text, jsonb_array_length(a.stuck)
    from public.standup_answer a cross join w
    where a.project_id = p and a.at > w.since and jsonb_array_length(a.stuck) > 0 and w.lead),
  -- Phase 5b: a benefit's verdict, to those who read the benefit, by the benefit's own rule (register_entry's policy).
  verdict_lines as (
    select e.at, 'register_entry'::text, x.id, e.action, null::text[], e.actor_user_id, u.name, 1
    from ev e cross join w
    join public.register_entry x on x.id = (e.details->>'benefit')::uuid and x.project_id = p and x.kind = 'benefit' and x.state = 'confirmed'
    left join public.app_user u on u.id = e.actor_user_id
    where e.subject_type = 'benefit_verdict'
      and (w.manages or w.reg = 'sponsor' or (w.reg = 'team' and app.names_me(x.owner_person_id, x.named_person_ids)))),
  -- Phase 5's join: a closure pack answered, to the managers, and to the sponsor when the pack was shared with them.
  pack_lines as (
    select e.at, 'outgoing'::text, o.id, e.action,
      array[case
        when e.action = 'closure_pack.answer' then case when (e.details->>'accepted')::boolean then 'accepted' else 'returned' end
        else case when (e.details->>'signed')::boolean then 'signed' else 'returned' end
      end],
      e.actor_user_id, u.name, 1
    from ev e cross join w
    join public.outgoing o on o.id = e.subject_id and o.project_id = p and o.kind::text = 'closure_pack'
    left join public.app_user u on u.id = e.actor_user_id
    where e.subject_type = 'outgoing' and e.action in ('closure_pack.answer', 'closure_pack.record_answer')
      and (w.manages or (w.reg = 'sponsor' and exists (select 1 from app.shared_outgoing(p) s where s.id = o.id)))),
  lines as (
    select * from task_lines union all select * from entry_lines union all select * from budget_lines union all select * from sprint_lines
    union all select * from answer_lines union all select * from release_lines union all select * from ask_lines union all select * from share_lines
    union all select * from stuck_lines union all select * from verdict_lines union all select * from pack_lines)
  select l.*, (count(*) over ())::integer from lines l
  order by l.at desc, l.subject_id
  limit 200
$$;
