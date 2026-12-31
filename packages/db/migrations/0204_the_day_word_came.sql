-- "We heard" on Not heard yet keeps the day the word came beside how it came and what was said (docs/foresight.md section 8.3).
-- The last word on the line is that day. An answer without one, from before this or from a server of the version before, reads as
-- the day it was recorded. The ten quiet days count from the day it was recorded, as they did, or a call of two weeks ago would
-- bring its line back the moment it is written down.
alter table not_heard_answer
  add column heard_on date,
  add constraint not_heard_answer_heard_on check (heard_on is null or (answer = 'heard' and heard_on <= answered_on));

drop function app.answer_not_heard(uuid, text, text, text, date, text);
create function app.answer_not_heard(p_project uuid, p_key text, p_answer text, p_note text, p_record_on date, p_how text default null, p_heard_on date default null) returns uuid
language plpgsql volatile security invoker set search_path = pg_catalog, public, pg_temp as $$
declare
  v_id uuid := app.uuidv7();
  v_note text := nullif(btrim(p_note), '');
  -- The project's day, pinned in development and tests (app.today), as app.project_day gives it.
  v_today date := coalesce(nullif(current_setting('app.today', true), '')::date,
    (select (now() at time zone pr.time_zone)::date from public.project pr where pr.id = p_project));
  v_kind text := split_part(p_key, ':', 1);
  v_record uuid := split_part(p_key, ':', 2)::uuid;
begin
  if not app.manages_project(p_project) then raise exception 'notAllowed' using errcode = '42501'; end if;
  if p_answer not in ('heard', 'not_needed') then raise exception 'invalid' using errcode = '22023'; end if;
  if length(v_note) > 500 or (p_answer = 'heard' and v_note is null and p_how is null) then raise exception 'noteRequired' using errcode = '22023'; end if;
  if p_answer = 'not_needed' and (p_record_on is null or p_heard_on is not null) then raise exception 'invalid' using errcode = '22023'; end if;
  if p_heard_on > v_today then raise exception 'dateInFuture' using errcode = '22023'; end if;
  -- Nor before the matter began: the project itself, or what was raised, sent or delivered in it later.
  if p_heard_on < greatest(
      (select pr.starts_on from public.project pr where pr.id = p_project),
      case
        when v_kind in ('dependency', 'risk') then (select e.raised_on from public.register_entry e where e.id = v_record and e.project_id = p_project)
        when v_kind = 'review' then (select ac.delivered_on from public.acceptance ac where ac.id = v_record and ac.project_id = p_project)
        when v_kind = 'reply' then coalesce(
          (select o.sent_on from public.outgoing o where o.id = v_record and o.project_id = p_project),
          (select d.raised_on from public.decision d where d.id = v_record and d.project_id = p_project))
      end) then
    raise exception 'beforeItBegan' using errcode = '22023';
  end if;
  insert into public.not_heard_answer (id, org_id, project_id, line_key, answer, note, how, heard_on, answered_on, quiet_until, record_on, answered_by)
  values (v_id, app.org_id(), p_project, p_key, p_answer, v_note, case when p_answer = 'heard' then p_how end, case when p_answer = 'heard' then coalesce(p_heard_on, v_today) end, v_today,
    case when p_answer = 'heard' then app.add_working_days(p_project, v_today, 10) end,
    case when p_answer = 'not_needed' then p_record_on end, app.user_id());
  return v_id;
end $$;
revoke all on function app.answer_not_heard(uuid, text, text, text, date, text, date) from public;
grant execute on function app.answer_not_heard(uuid, text, text, text, date, text, date) to almodeer_app;

-- What Not heard yet reads, as migration 0188 has it, with how and when word came.
create or replace function app.not_heard(p_project uuid)
returns table (kind text, record_id uuid, party_id uuid, facts jsonb)
language sql stable security invoker set search_path = pg_catalog, public, pg_temp
begin atomic
  -- Unfinished tasks with owners: the latest check-in by any of them, and whose side they are on.
  select 'commitment', t.id, (select pe.party_id from public.task_assignment a join public.person pe on pe.id = a.person_id
                              join public.party pa on pa.id = pe.party_id
                              where a.task_id = t.id and pa.kind <> 'internal' order by a.created_at limit 1),
    jsonb_build_object('name', t.name,
      'owners', (select jsonb_agg(jsonb_build_object('personId', pe.id, 'ourSide', pa.kind = 'internal', 'hasAccount', app.has_account(pe.id)) order by a.created_at)
                 from public.task_assignment a join public.person pe on pe.id = a.person_id join public.party pa on pa.id = pe.party_id where a.task_id = t.id),
      'lastCheckin', (select max(c.checked_on) from public.commitment_checkin c join public.task_assignment a on a.task_id = c.task_id and a.person_id = c.person_id
                      where c.task_id = t.id))
  from public.plan_task t
  where t.project_id = p_project and app.manages_project(p_project) and t.percent_complete < 100
    and exists (select 1 from public.task_assignment a where a.task_id = t.id)
    and not exists (select 1 from public.plan_task ch where ch.parent_id = t.id)
  union all
  -- Each party outside our organisation, and the last word recorded from it: a check-in by any of its
  -- people, an acceptance or defect list, an outcome on a document sent to it, a request from it.
  select 'party', pa.id, pa.id,
    jsonb_build_object('name', pa.name, 'partyKind', pa.kind::text, 'lastWord', (select max(w.on_day) from (
        select c.checked_on as on_day from public.commitment_checkin c join public.person pe on pe.id = c.person_id where pe.party_id = pa.id
        union all select coalesce(ac.accepted_on, ac.defects_on) from public.acceptance ac where ac.party_id = pa.id and ac.status in ('accepted', 'defects')
        union all select o.outcome_on from public.outgoing o where o.to_party_id = pa.id and o.outcome_on is not null
        union all select cr.received_on from public.change_request cr join public.person pe on pe.id = cr.from_person_id where pe.party_id = pa.id) w))
  from public.party pa
  where pa.project_id = p_project and app.manages_project(p_project) and pa.kind in ('client', 'vendor')
  union all
  -- Deliveries with a party for review, and whether the contract counts its silence as accepting.
  select 'review', ac.id, ac.party_id,
    jsonb_build_object('taskId', ac.task_id, 'taskName', t.name, 'partyName', pa.name, 'deliveredOn', ac.delivered_on, 'reviewDue', ac.review_due,
      'silenceAccepts', coalesce(r.on_silence = 'deemed_accepted', false), 'silenceClause', r.silence_fact_label)
  from public.acceptance ac join public.plan_task t on t.id = ac.task_id join public.party pa on pa.id = ac.party_id
  left join public.due_rule r on r.id = ac.review_rule_id
  where ac.project_id = p_project and app.manages_project(p_project) and ac.status = 'delivered' and ac.review_due is not null
  union all
  -- Documents sent that ask for an answer and have none recorded.
  select 'reply', o.id, o.to_party_id,
    jsonb_build_object('documentKind', o.kind::text, 'sequence', app.paper_number(o.kind, o.content, o.sequence), 'title', o.title, 'sentOn', o.sent_on, 'dueOn', o.due_on)
  from public.outgoing o
  where o.project_id = p_project and app.manages_project(p_project) and o.status = 'sent' and o.outcome is null
    and o.kind::text in ('payment_request', 'change_request')
  union all
  -- Questions put to the sponsor and not yet decided, dated by the project's day they were raised: the
  -- time they were asked is the clock's, which a pinned day does not move.
  select 'reply', d.id, null::uuid,
    jsonb_build_object('documentKind', 'question', 'title', d.question, 'sentOn', d.raised_on, 'dueOn', d.decide_by)
  from public.decision d
  where d.project_id = p_project and app.manages_project(p_project) and d.status = 'open' and d.asked_at is not null
  union all
  -- Open dependencies and risks, with the last word recorded on each.
  select e.kind::text, e.id, null::uuid,
    jsonb_build_object('title', e.title, 'neededBy', e.fields->>'neededBy', 'reviewOn', e.review_on, 'lastReviewedOn', e.last_reviewed_on,
      'raisedOn', e.raised_on, 'owner', case when e.owner_person_id is null then null else (
        select jsonb_build_object('personId', pe.id, 'partyId', pe.party_id, 'ourSide', pa.kind = 'internal', 'hasAccount', app.has_account(pe.id))
        from public.person pe join public.party pa on pa.id = pe.party_id where pe.id = e.owner_person_id) end)
  from public.register_entry e
  where e.project_id = p_project and app.manages_project(p_project) and e.state = 'confirmed' and e.status = 'open'
    and e.kind in ('dependency', 'risk')
  union all
  -- The answers given, the latest last, with the state of a message prepared.
  select 'answer', n.id, null::uuid,
    jsonb_build_object('lineKey', n.line_key, 'answer', n.answer, 'note', n.note, 'answeredOn', n.answered_on, 'quietUntil', n.quiet_until,
      'recordOn', n.record_on, 'askedOwners', n.asked_person_ids is not null, 'outgoingId', n.outgoing_id,
      'outgoingStatus', o.status::text, 'sentOn', o.sent_on, 'answeredAt', n.answered_at, 'how', n.how, 'heardOn', n.heard_on)
  from public.not_heard_answer n left join public.outgoing o on o.id = n.outgoing_id
  where n.project_id = p_project and app.manages_project(p_project);
end;
