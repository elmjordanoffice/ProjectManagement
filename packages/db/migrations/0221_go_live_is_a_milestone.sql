-- Go-live is known by the milestone it is, and never by a date that happens to be equal (docs/ui/pages/sheets-states.md section 12).
--
-- - The project keeps the contract's finish date, and go-live was the milestone due on it. So its contract date changed in one place lost it
--   in the others: no page found a go-live, the status went by the end of all work, and the days late were those of nothing. Now the two
--   dates move as one, wherever either is changed.
-- - Another milestone can be given the same date. From then on the project says which of them is go-live: the one that was.

alter table project add column go_live_task_id uuid;
alter table project add foreign key (id, go_live_task_id) references plan_task(project_id, id) on delete set null (go_live_task_id);

-- The one that the project says, while it is a milestone still; otherwise the last in the plan of those due on the contract's date.
create or replace function app.benefit_key_milestone(p_project uuid) returns uuid
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select t.id from public.plan_task t join public.project pr on pr.id = t.project_id
  where t.project_id = p_project and t.duration = 0 and t.kind = 'task' and pr.finishes_on is not null
    and (t.id = pr.go_live_task_id or t.deadline = pr.finishes_on)
  order by (t.id is not distinct from pr.go_live_task_id) desc, t.position desc, t.id desc limit 1
$$;

-- A milestone given a date: go-live takes the project's with it, and any other that comes to have the same one leaves go-live as it was.
create function app.go_live_keeps_its_date() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr public.project;
  v_was date := case when tg_op = 'UPDATE' then old.deadline end;
  v_key uuid;
begin
  if new.kind <> 'task' then return null; end if;
  select * into pr from public.project where id = new.project_id;
  if pr.finishes_on is null then return null; end if;
  -- Go-live as it was before this. Of rows that came together, as a whole plan does, none was there before another.
  select t.id into v_key from public.plan_task t
  where t.project_id = pr.id and t.duration = 0 and t.kind = 'task' and (tg_op = 'UPDATE' or t.created_at <> new.created_at)
    and (t.id = pr.go_live_task_id or case when t.id = new.id then v_was else t.deadline end = pr.finishes_on)
  order by (t.id is not distinct from pr.go_live_task_id) desc, t.position desc, t.id desc limit 1;
  if v_key = new.id then
    -- Without a date of its own it is go-live no more, and the contract's stays the project's.
    update public.project set go_live_task_id = case when new.deadline is not null then v_key end
    where id = pr.id and go_live_task_id is distinct from case when new.deadline is not null then v_key end;
    update public.project set finishes_on = new.deadline, updated_at = now(), version = version + 1 where id = pr.id and finishes_on <> new.deadline;
  elsif v_key <> new.id and new.deadline = pr.finishes_on and pr.go_live_task_id is null then
    update public.project set go_live_task_id = v_key where id = pr.id;
  end if;
  return null;
end $$;
revoke execute on function app.go_live_keeps_its_date() from public;
create trigger plan_task_go_live after insert or update of deadline on plan_task for each row
  when (new.duration = 0) execute function app.go_live_keeps_its_date();

-- And the project's date changed on the project: go-live has it too. A second date that was open for it is settled by that.
create function app.go_live_follows_the_project() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare v_key uuid;
begin
  select t.id into v_key from public.plan_task t
  where t.project_id = new.id and t.duration = 0 and t.kind = 'task' and (t.id = new.go_live_task_id or t.deadline = old.finishes_on)
  order by (t.id is not distinct from new.go_live_task_id) desc, t.position desc, t.id desc limit 1;
  if v_key is null then return null; end if;
  update public.project set go_live_task_id = v_key where id = new.id and go_live_task_id is distinct from v_key;
  update public.plan_task set deadline = new.finishes_on, alt_deadline = null, alt_deadline_source = null, updated_at = now(), version = version + 1
  where id = v_key and deadline is distinct from new.finishes_on;
  return null;
end $$;
revoke execute on function app.go_live_follows_the_project() from public;
create trigger project_go_live after update of finishes_on on project for each row
  when (old.finishes_on is not null and new.finishes_on is not null and new.finishes_on <> old.finishes_on) execute function app.go_live_follows_the_project();

-- The status's evidence says which milestone is go-live.
create or replace function app.status_evidence_base(p uuid, p_day date) returns table(evidence jsonb, fingerprint text)
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v jsonb;
  utc constant text := 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"';
begin
  if p_day is null or not app.manages_project(p) then return; end if;
  select jsonb_build_object(
    'day', p_day,
    'project', jsonb_build_object('startsOn', pr.starts_on, 'finishesOn', pr.finishes_on, 'goLiveId', app.benefit_key_milestone(pr.id), 'timeZone', pr.time_zone,
      'workingWeekdays', (select coalesce(jsonb_agg(w order by w), '[]') from unnest(pr.working_weekdays) w),
      'holidays', (select coalesce(jsonb_agg(h order by h), '[]') from unnest(pr.holidays) h),
      'currency', pr.currency),
    'parties', (select coalesce(jsonb_agg(jsonb_build_object('id', pa.id, 'kind', pa.kind) order by pa.id), '[]')
                from public.party pa where pa.project_id = p),
    'tasks', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'parentId', t.parent_id, 'position', t.position, 'duration', t.duration,
                'mode', t.mode, 'manualStart', t.manual_start, 'constraintType', t.constraint_type, 'constraintDate', t.constraint_date,
                'deadline', t.deadline, 'deadlineSource', t.deadline_source, 'altDeadline', t.alt_deadline, 'altDeadlineSource', t.alt_deadline_source,
                'percentComplete', t.percent_complete, 'status', t.status, 'owedToPartyId', t.owed_to_party_id) order by t.id), '[]')
              from public.plan_task t where t.project_id = p),
    'links', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'predecessorId', l.predecessor_id, 'successorId', l.successor_id,
                'type', l.type, 'lag', l.lag, 'lagUnit', l.lag_unit) order by l.id), '[]')
              from public.task_link l where l.project_id = p),
    'baseline', (select jsonb_build_object('id', b.id, 'savedAt', to_char(b.saved_at at time zone 'UTC', utc), 'tasks', b.tasks)
                 from public.plan_baseline b where b.project_id = p order by b.saved_at desc, b.id desc limit 1),
    'acceptances', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'taskId', a.task_id, 'partyId', a.party_id, 'round', a.round,
                      'deliveredOn', a.delivered_on, 'reviewDue', a.review_due, 'status', a.status, 'acceptedOn', a.accepted_on,
                      'deemedOn', a.deemed_on, 'reviewRuleId', a.review_rule_id) order by a.id), '[]')
                    from public.acceptance a where a.project_id = p),
    'requests', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'receivedOn', c.received_on, 'assessBy', c.assess_by,
                   'assessRuleId', c.assess_rule_id,
                   'decided', exists (select 1 from public.decision d where d.change_request_id = c.id and d.status = 'decided')) order by c.id), '[]')
                 from public.change_request c where c.project_id = p),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'toPartyId', o.to_party_id, 'sentOn', o.sent_on,
                   'invoiceReceivedOn', o.invoice_received_on, 'dueOn', o.due_on, 'outcome', o.outcome, 'outcomeOn', o.outcome_on) order by o.id), '[]')
                 from public.outgoing o where o.project_id = p and o.kind = 'payment_request' and o.status = 'sent'),
    'duties', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'mode', r.mode, 'owedBy', r.owed_by, 'source', r.source,
                 'factId', r.fact_fact_id, 'factKey', r.fact_fact_key, 'anchor', r.anchor, 'anchorFactId', r.anchor_fact_id,
                 'anchorFactKey', r.anchor_fact_key, 'anchorTaskId', r.anchor_task_id, 'anchorOn', r.anchor_on, 'offsetN', r.offset_n,
                 'offsetUnit', r.offset_unit, 'offsetDirection', r.offset_direction, 'everyN', r.every_n, 'everyUnit', r.every_unit,
                 'firstOn', r.first_on, 'untilOn', r.until_on, 'eventKind', r.event_kind, 'onSilence', r.on_silence,
                 'remindDays', r.remind_days, 'confirmedOn', r.confirmed_on,
                 'marks', (select coalesce(jsonb_agg(jsonb_build_object('on', m.occurs_on, 'status', m.status) order by m.occurs_on), '[]')
                           from public.due_mark m where m.rule_id = r.id)) order by r.id), '[]')
               from public.due_rule r where r.project_id = p and r.status = 'active' and r.owed_by in ('supplier', 'both')),
    'facts', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'kind', f.kind, 'key', f.key, 'hash', f.hash, 'fields', f.fields) order by f.id), '[]')
              from app.confirmed_facts(p) f
              where exists (select 1 from public.due_rule r
                            where r.project_id = p and r.status = 'active' and r.owed_by in ('supplier', 'both')
                              and (f.id in (r.fact_fact_id, r.anchor_fact_id) or f.key in (r.fact_fact_key, r.anchor_fact_key)))),
    'budget', (select jsonb_build_object('budgetMinor', b.budget_minor::text, 'spentMinor', b.spent_minor::text, 'workDoneMinor', b.earned_minor::text,
                 'costsTo', b.costs_to, 'lines', b.lines, 'costs', b.costs) from app.budget_totals(p) b),
    'confidence', (
      with cand as (
        select t.id from public.plan_task t left join public.party pa on pa.id = t.owed_to_party_id
        where t.project_id = p and t.status <> 'done' and not app.milestone_met(t.id) and app.milestone_waiting_since(t.id) is null
          and not exists (select 1 from public.plan_task c where c.parent_id = t.id)
          and (pa.kind not in ('internal', 'sponsor') or (t.deadline is not null and t.deadline_source is not null))),
      checks as (
        select k.id, k.task_id, k.person_id, k.confidence, k.checked_on, k.created_at
        from public.commitment_checkin k
        join cand on cand.id = k.task_id
        join public.task_assignment a on a.task_id = k.task_id and a.person_id = k.person_id
        where k.project_id = p and k.checked_on <= p_day),
      days as (select distinct c.checked_on as d from checks c),
      counts as (
        select d.d, (
          select count(distinct x.task_id) from (
            select distinct on (c.task_id, c.person_id) c.task_id, c.confidence
            from checks c where c.checked_on <= d.d
            order by c.task_id, c.person_id, c.checked_on desc, c.created_at desc, c.id desc) x
          where x.confidence in ('at_risk', 'will_miss')) as n
        from days d),
      runs as (select c.d, c.n, lag(c.n) over (order by c.d) as before from counts c)
      select coalesce(jsonb_agg(jsonb_build_object('on', r.d, 'count', r.n) order by r.d), '[]') from runs r where r.before is distinct from r.n))
  into v
  from public.project pr where pr.id = p and pr.org_id = app.org_id();
  if v is null then return; end if;
  return query select v, encode(sha256(convert_to(v::text, 'UTF8')), 'hex');
end $$;

-- How late go-live was on the finished projects before this one, by the milestone that is theirs.
create or replace function app.outside_view(p uuid) returns jsonb
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_org uuid;
  v_approach text;
  v_n integer;
  v_late integer;
  v_min integer;
  v_max integer;
begin
  if not coalesce(app.manages_project(p), false) then return null; end if;
  select pr.org_id, app.approach_key(pr.id) into v_org, v_approach from public.project pr where pr.id = p;
  with finished as (
    select pr.id, app.benefit_key_milestone(pr.id) as key_id from public.project pr
    where pr.org_id = v_org and pr.id <> p and app.approach_key(pr.id) = v_approach
  ), measured as (
    -- Calendar days from the first baseline's finish to the day it was done.
    select d.on_day
             - ((select b.tasks from public.plan_baseline b where b.project_id = f.id order by b.saved_at, b.id limit 1) -> f.key_id::text ->> 'finish')::date as late_by
    from finished f join public.project pr on pr.id = f.id
    cross join lateral (select app.milestone_done_day(f.key_id) as on_day) d
    where d.on_day is not null and (pr.archived_at is not null or pr.phase = 'closing')
      and exists (select 1 from public.plan_baseline b where b.project_id = f.id)
      and ((select b.tasks from public.plan_baseline b where b.project_id = f.id order by b.saved_at, b.id limit 1) ? f.key_id::text)
  )
  select count(*), count(*) filter (where late_by > 0), min(late_by) filter (where late_by > 0), max(late_by) filter (where late_by > 0)
  into v_n, v_late, v_min, v_max from measured;
  if v_n < 3 then return jsonb_build_object('approach', v_approach, 'n', v_n); end if;
  return jsonb_build_object('approach', v_approach, 'n', v_n, 'late', v_late, 'min', v_min, 'max', v_max);
end $$;
