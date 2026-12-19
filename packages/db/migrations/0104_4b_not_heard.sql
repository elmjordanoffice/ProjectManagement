-- Phase 4b: Not heard yet, the silence radar (docs/foresight.md section 8; decisions E100 to E103).
--
-- The radar lists records the project expected word on by now and has not had: commitments without a
-- check-in as their date nears, parties with nothing recorded while they owe work soon, review periods
-- ending, replies awaited, dependencies, contract duties owed to us, and risks past their review. It is
-- about records, never people: it reads only the dates on project records, never sign-ins, page views,
-- read marks, Ask's questions, What Deputy did or the audit trail, and no line is counted, sorted,
-- filtered or grouped by person.
--
-- `app.not_heard(project)` gives the managers the facts each line is judged from. It is written as a
-- SQL-standard body (BEGIN ATOMIC), so the catalogue records every table and function it reads, and
-- packages/db/test/not-heard.test.ts reads those dependencies to prove what it does not read. The
-- thresholds are counted in working days on the project's calendar, and a commitment's due date and a
-- contract duty's date are worked out by the Schedule's engine and the contract calendar, so the lines
-- themselves are judged by packages/domain/src/notHeard.ts on the server, from these facts.
--
-- Answers ("Ask for word", "We heard; nothing to record", "Not needed") are kept in not_heard_answer,
-- with who and when, for the managers. An ask on our side is a note to the owner, which they read
-- through app.my_word_requests; an ask to another party is an outgoing draft of the new kind
-- 'word_request', which reaches no one until the project manager approves it and marks it sent.

alter type outgoing_kind add value 'word_request';

-- A request for word goes to another party, names records and their dates, and has no outcome of its
-- own: what the party answers is recorded on the records it names. The new kind is compared as text,
-- because a value added to an enum cannot be used in the transaction that adds it.
alter table outgoing
  drop constraint outgoing_kind_3c,
  add constraint outgoing_kind_4b check (kind::text in ('payment_request', 'change_request', 'report', 'word_request')),
  add constraint outgoing_word_request check (kind::text <> 'word_request' or (to_party_id is not null and outcome is null));

-- Working days on the project's own calendar: its working weekdays and the holidays it holds.
create function app.add_working_days(p_project uuid, p_from date, p_days integer) returns date
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr public.project;
  v_on date := p_from;
  v_left integer := abs(p_days);
  v_step integer := case when p_days < 0 then -1 else 1 end;
begin
  select * into pr from public.project where id = p_project;
  if pr.id is null or cardinality(pr.working_weekdays) = 0 then return null; end if;
  while v_left > 0 loop
    v_on := v_on + v_step;
    if extract(dow from v_on)::smallint = any (pr.working_weekdays) and not (v_on = any (pr.holidays)) then
      v_left := v_left - 1;
    end if;
  end loop;
  return v_on;
end $$;

create table not_heard_answer (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  -- The line: its kind and record, and for a contract duty the date it fell on.
  line_key text not null check (line_key ~ '^(commitment|party|review|reply|dependency|duty|risk):[0-9a-f-]{36}(:[0-9]{4}-[0-9]{2}-[0-9]{2})?$'),
  answer text not null check (answer in ('asked', 'heard', 'not_needed')),
  -- "We heard" takes a short note, "Not needed" a reason.
  note text check (length(btrim(note)) between 1 and 500),
  -- The project's day it was answered.
  answered_on date not null,
  -- An ask and "We heard" quiet the line for 10 working days.
  quiet_until date,
  -- "Not needed": the record's date when answered. The line opens again when that date changes.
  record_on date,
  -- An ask on our side: the owners asked, each of whom reads it once, beside their own record.
  asked_person_ids uuid[] check (cardinality(asked_person_ids) between 1 and 20),
  -- An ask to another party: the message prepared, which the project manager approves and marks sent.
  outgoing_id uuid,
  answered_by uuid not null references app_user(id),
  answered_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, outgoing_id) references outgoing(project_id, id) on delete cascade,
  unique (org_id, id),
  check (answer = 'asked' or (asked_person_ids is null and outgoing_id is null)),
  check (answer <> 'asked' or ((asked_person_ids is null) <> (outgoing_id is null) and note is null and quiet_until is not null)),
  check (answer <> 'heard' or (note is not null and quiet_until is not null)),
  check (answer <> 'not_needed' or (note is not null and quiet_until is null)),
  check (answer = 'not_needed' or record_on is null)
);
create index not_heard_answer_line_idx on not_heard_answer(project_id, line_key, answered_at desc);

alter table not_heard_answer enable row level security;

-- The managers' own working notes: they read and add answers; no one changes or removes one, so the
-- answers stay kept with who and when.
create policy not_heard_answer_select on not_heard_answer for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy not_heard_answer_insert on not_heard_answer for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and answered_by = app.user_id());

grant select, insert on not_heard_answer to almodeer_app;

-- The facts the lines are judged from, for the managers; nothing for anyone else. One row per record:
-- its kind, its id, the party it concerns when another party's, and its dates. A commitment's facts
-- hold its owners only so an ask can reach them; the server never returns them in a line.
create function app.not_heard(p_project uuid)
returns table (kind text, record_id uuid, party_id uuid, facts jsonb)
language sql stable security invoker set search_path = pg_catalog, public, pg_temp
begin atomic
  -- Unfinished tasks with owners: the latest check-in by any of them, and whose side they are on.
  select 'commitment', t.id, (select pe.party_id from public.task_assignment a join public.person pe on pe.id = a.person_id
                              join public.party pa on pa.id = pe.party_id
                              where a.task_id = t.id and pa.kind <> 'internal' order by a.created_at limit 1),
    jsonb_build_object('name', t.name,
      'owners', (select jsonb_agg(jsonb_build_object('personId', pe.id, 'ourSide', pa.kind = 'internal', 'hasAccount', pe.user_id is not null) order by a.created_at)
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
    jsonb_build_object('documentKind', o.kind::text, 'sequence', o.sequence, 'title', o.title, 'sentOn', o.sent_on, 'dueOn', o.due_on)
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
        select jsonb_build_object('personId', pe.id, 'partyId', pe.party_id, 'ourSide', pa.kind = 'internal', 'hasAccount', pe.user_id is not null)
        from public.person pe join public.party pa on pa.id = pe.party_id where pe.id = e.owner_person_id) end)
  from public.register_entry e
  where e.project_id = p_project and app.manages_project(p_project) and e.state = 'confirmed' and e.status = 'open'
    and e.kind in ('dependency', 'risk')
  union all
  -- The answers given, the latest last, with the state of a message prepared.
  select 'answer', n.id, null::uuid,
    jsonb_build_object('lineKey', n.line_key, 'answer', n.answer, 'note', n.note, 'answeredOn', n.answered_on, 'quietUntil', n.quiet_until,
      'recordOn', n.record_on, 'askedOwners', n.asked_person_ids is not null, 'outgoingId', n.outgoing_id,
      'outgoingStatus', o.status::text, 'sentOn', o.sent_on, 'answeredAt', n.answered_at)
  from public.not_heard_answer n left join public.outgoing o on o.id = n.outgoing_id
  where n.project_id = p_project and app.manages_project(p_project);
end;

-- An answer to a line, by a manager. "We heard; nothing to record" takes a note and quiets the line
-- for 10 working days; "Not needed" takes a reason and closes the line until the record's date, given
-- as it stood, changes. Returns the answer's id.
create function app.answer_not_heard(p_project uuid, p_key text, p_answer text, p_note text, p_record_on date) returns uuid
language plpgsql volatile security invoker set search_path = pg_catalog, public, pg_temp as $$
declare
  v_id uuid := app.uuidv7();
  -- The project's day, pinned in development and tests (app.today), as app.project_day gives it.
  v_today date := coalesce(nullif(current_setting('app.today', true), '')::date,
    (select (now() at time zone pr.time_zone)::date from public.project pr where pr.id = p_project));
begin
  if not app.manages_project(p_project) then raise exception 'notAllowed' using errcode = '42501'; end if;
  if p_answer not in ('heard', 'not_needed') then raise exception 'invalid' using errcode = '22023'; end if;
  if p_note is null or length(btrim(p_note)) not between 1 and 500 then raise exception 'noteRequired' using errcode = '22023'; end if;
  if p_answer = 'not_needed' and p_record_on is null then raise exception 'invalid' using errcode = '22023'; end if;
  insert into public.not_heard_answer (id, org_id, project_id, line_key, answer, note, answered_on, quiet_until, record_on, answered_by)
  values (v_id, app.org_id(), p_project, p_key, p_answer, btrim(p_note), v_today,
    case when p_answer = 'heard' then app.add_working_days(p_project, v_today, 10) end,
    case when p_answer = 'not_needed' then p_record_on end, app.user_id());
  return v_id;
end $$;

-- "Ask for word". For a record owned on our side, a note to its owners with an account, each of whom
-- reads it beside their own record (app.my_word_requests). For another party, a draft message of kind
-- 'word_request' naming the records and their dates, as the server composed it, which reaches no one
-- until the project manager approves it and marks it sent. Refused while an earlier ask on the line
-- still stands. The line reads "Asked on {date}" for 10 working days. Returns the answer's id.
create function app.ask_for_word(p_project uuid, p_key text, p_people uuid[], p_party uuid, p_title text, p_language locale, p_content jsonb)
returns uuid
language plpgsql volatile security invoker set search_path = pg_catalog, public, pg_temp as $$
declare
  v_id uuid := app.uuidv7();
  -- The project's day, pinned in development and tests (app.today), as app.project_day gives it.
  v_today date := coalesce(nullif(current_setting('app.today', true), '')::date,
    (select (now() at time zone pr.time_zone)::date from public.project pr where pr.id = p_project));
  v_outgoing uuid;
begin
  if not app.manages_project(p_project) then raise exception 'notAllowed' using errcode = '42501'; end if;
  if (p_people is null) = (p_party is null) then raise exception 'invalid' using errcode = '22023'; end if;
  if exists (select 1 from public.not_heard_answer n left join public.outgoing o on o.id = n.outgoing_id
             where n.project_id = p_project and n.line_key = p_key and n.answer = 'asked' and n.quiet_until >= v_today
               and (o.id is null or o.status <> 'cancelled')) then
    raise exception 'alreadyAsked' using errcode = '22023';
  end if;
  if p_people is not null then
    -- Only owners on our side with an account: a note reaches no one else.
    if cardinality(p_people) = 0 or exists (
         select 1 from unnest(p_people) x(id)
         where not exists (select 1 from public.person pe join public.party pa on pa.id = pe.party_id
                           where pe.id = x.id and pe.project_id = p_project and pa.kind = 'internal' and pe.user_id is not null)) then
      raise exception 'notOurSide' using errcode = '22023';
    end if;
  else
    if not exists (select 1 from public.party pa where pa.id = p_party and pa.project_id = p_project and pa.kind in ('client', 'vendor')) then
      raise exception 'notAParty' using errcode = '22023';
    end if;
    v_outgoing := app.uuidv7();
    insert into public.outgoing (id, org_id, project_id, kind, sequence, title, language, to_party_id, content, content_hash, created_by)
    values (v_outgoing, app.org_id(), p_project, 'word_request', 1, p_title, p_language, p_party, p_content, repeat('0', 64), app.user_id());
  end if;
  insert into public.not_heard_answer (id, org_id, project_id, line_key, answer, answered_on, quiet_until, asked_person_ids, outgoing_id, answered_by)
  values (v_id, app.org_id(), p_project, p_key, 'asked', v_today, app.add_working_days(p_project, v_today, 10), p_people, v_outgoing, app.user_id());
  return v_id;
end $$;

-- The asks for word that reach the caller: on their own records, while the ask stands and they have not
-- checked in on it since. Read by the person asked alone; the managers read the answers themselves.
create function app.my_word_requests(p_project uuid)
returns table (answer_id uuid, line_key text, task_id uuid, asked_by text, asked_on date)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select n.id, n.line_key, split_part(n.line_key, ':', 2)::uuid, u.name, n.answered_on
  from public.not_heard_answer n
  join public.person me on me.project_id = n.project_id and me.user_id = app.user_id() and me.id = any (n.asked_person_ids)
  join public.app_user u on u.id = n.answered_by
  where n.project_id = p_project and n.org_id = app.org_id() and app.can_see_project(p_project)
    and n.answer = 'asked' and n.line_key like 'commitment:%' and n.quiet_until >= app.project_day(p_project)
    and not exists (select 1 from public.commitment_checkin c
                    where c.task_id = split_part(n.line_key, ':', 2)::uuid and c.person_id = me.id and c.created_at >= n.answered_at)
  order by n.answered_at
$$;

revoke execute on function app.add_working_days(uuid, date, integer) from public;
grant execute on function app.add_working_days(uuid, date, integer), app.not_heard(uuid), app.answer_not_heard(uuid, text, text, text, date),
  app.ask_for_word(uuid, text, uuid[], uuid, text, locale, jsonb), app.my_word_requests(uuid) to almodeer_app;

-- The read-only guard of migration 0083 covers the new table: an archived project's answers stay as they were.
select app.install_archive_guards();
