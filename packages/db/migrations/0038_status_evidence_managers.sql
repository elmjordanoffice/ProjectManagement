-- Step 3c: the status evidence stays with the managers (docs/reports-and-sponsor.md section 9.5;
-- docs/architecture.md sections 3.9 and 4.1). Migration 0026 gave app.status_evidence to everyone
-- app.sees_readiness admits, so team members, observers and the organisation's owners, admins and
-- portfolio leads read the budget's totals, spent and work done through it, which app.budget_summary
-- gives none of them. No route returned it, but the database must not give it either.
--
-- The server already runs the rule as a manager of the project for every reader, the sponsor and the
-- leaders included (apps/server/src/status/pipeline.ts): it finds the project manager, or the
-- co-manager, as the reader, then reads the evidence, runs the rule and records the snapshot in a
-- transaction of that manager's. So the evidence, and recording the status, now admit the managers
-- only. Every reader still triggers the same run and reads the same snapshot through
-- app.project_status; the status cannot differ by reader.
--
-- Readiness's "Reports going out on schedule" read the report rules and their marks from the evidence
-- as the reader. It now has its own narrow function, app.report_rule_dates, which gives those
-- app.sees_readiness admits only what dating the rules needs: the project's calendar and finish, the
-- active report rules owed by us with their marks, and the id, key and fingerprint of the facts they
-- rest on. No amount, task, person or fact's fields.

-- The evidence the status rule reads, and its fingerprint, for the managers of the project only: the
-- server's status pipeline acts as one of them for every reader (docs/architecture.md section 3.9.2),
-- so the status is the same whoever reads it, and the evidence's budget totals and Schedule reach no
-- one else at the database either. Its parts, each in a fixed order so equal evidence
-- always gives the same text:
--   day:          the project's day the rule runs for;
--   project:      its start and finish dates, time zone, working weekdays, holidays and currency;
--   parties:      each party's id and kind, so a task owed to a party outside the team is known;
--   tasks:        the Schedule's tasks with no name, note or person: outline, duration, mode and
--                 constraint, deadline and its source, a second contract date, progress, the party
--                 the task is owed to;
--   links:        the Schedule's links;
--   baseline:     the latest baseline, with when it was saved (UTC);
--   acceptances:  each delivery and its answer;
--   requests:     client requests, when received and whether their decision is made;
--   payments:     payment requests marked sent, with their due dates and outcomes;
--   duties:       our contract rules (owed by us or both) that are active, with their marks;
--   facts:        the confirmed facts those rules rest on;
--   budget:       the totals of app.budget_totals;
--   confidence:   for each day the count changes, how many unfinished commitments owed to a party
--                 outside the team or carrying a contract date have an owner whose latest check-in
--                 by that day says at risk or will miss. Counts only: no task, person or check-in.
-- Its output stays on the server: no route returns it.
create or replace function app.status_evidence(p uuid, p_day date) returns table (evidence jsonb, fingerprint text)
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v jsonb;
  utc constant text := 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"';
begin
  if p_day is null or not app.manages_project(p) then return; end if;
  select jsonb_build_object(
    'day', p_day,
    'project', jsonb_build_object('startsOn', pr.starts_on, 'finishesOn', pr.finishes_on, 'timeZone', pr.time_zone,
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
        where t.project_id = p and t.status <> 'done'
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

-- Records the status the server computed for the project's day, from the evidence whose fingerprint
-- it gives. Refused when that fingerprint is not the evidence's now (evidenceChanged), for a day
-- before the latest snapshot's (staleDay), or with reasons the rule does not write (badReasons). A
-- row is added only when the status, the day it holds since, the finish, the reasons or the rule's
-- version changed; otherwise the latest snapshot stands. Only a manager of the project records it: the
-- server's pipeline acts as one, inside whichever reader's request runs the rule first, so the row names
-- no one. Returns the latest snapshot and whether it was added.
create or replace function app.record_status(p_project uuid, p_day date, p_fingerprint text, p_status project_status, p_since date, p_likely date,
  p_earliest date, p_latest date, p_reasons jsonb, p_rule_version integer) returns table (snapshot_id uuid, appended boolean)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  s public.status_snapshot;
  v_org uuid;
  v_key text;
  v_reasons jsonb;
  v_id uuid := app.uuidv7();
begin
  if not app.manages_project(p_project) then raise exception 'project not found' using errcode = 'P0002'; end if;
  if p_day is null or p_status is null or p_since is null or p_rule_version is null then
    raise exception 'the status, its day and the rule''s version are required' using errcode = '23502';
  end if;
  if p_reasons is null or not app.valid_status_reasons(p_reasons) then raise exception 'badReasons' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_project::text || 'status_snapshot', 0));
  select e.fingerprint into v_key from app.status_evidence(p_project, p_day) e;
  if v_key is null or v_key is distinct from p_fingerprint then raise exception 'evidenceChanged' using errcode = '22023'; end if;
  v_reasons := app.normal_reasons(p_reasons);
  select * into s from public.status_snapshot x where x.project_id = p_project order by x.computed_at desc, x.id desc limit 1;
  if s.id is not null and s.computed_on > p_day then raise exception 'staleDay' using errcode = '22023'; end if;
  if s.id is not null
     and (s.status, s.since_on, s.likely_on, s.earliest_on, s.latest_on, s.reasons, s.rule_version::integer)
         is not distinct from (p_status, p_since, p_likely, p_earliest, p_latest, v_reasons, p_rule_version) then
    return query select s.id, false;
    return;
  end if;
  select pr.org_id into v_org from public.project pr where pr.id = p_project;
  insert into public.status_snapshot (id, org_id, project_id, status, since_on, computed_on, likely_on, earliest_on, latest_on, reasons,
    rule_version, evidence_key)
  values (v_id, v_org, p_project, p_status, p_since, p_day, p_likely, p_earliest, p_latest, v_reasons, p_rule_version, v_key);
  return query select v_id, true;
end $$;

-- What readiness's "Reports going out on schedule" needs to date the report rules, the same for
-- everyone app.sees_readiness admits: the project's calendar and finish, each active report rule owed
-- by us, as the evidence gives it, with its marks, and the facts those rules rest on, by id, key and
-- fingerprint only.
create function app.report_rule_dates(p uuid) returns jsonb
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select jsonb_build_object(
    'project', jsonb_build_object('finishesOn', pr.finishes_on,
      'workingWeekdays', (select coalesce(jsonb_agg(w order by w), '[]') from unnest(pr.working_weekdays) w),
      'holidays', (select coalesce(jsonb_agg(h order by h), '[]') from unnest(pr.holidays) h)),
    'rules', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'mode', r.mode, 'owedBy', r.owed_by, 'source', r.source,
                'factId', r.fact_fact_id, 'factKey', r.fact_fact_key, 'anchor', r.anchor, 'anchorOn', r.anchor_on, 'offsetN', r.offset_n,
                'offsetUnit', r.offset_unit, 'offsetDirection', r.offset_direction, 'everyN', r.every_n, 'everyUnit', r.every_unit,
                'firstOn', r.first_on, 'untilOn', r.until_on, 'remindDays', r.remind_days, 'confirmedOn', r.confirmed_on,
                'marks', (select coalesce(jsonb_agg(jsonb_build_object('on', m.occurs_on, 'status', m.status) order by m.occurs_on), '[]')
                          from public.due_mark m where m.rule_id = r.id)) order by r.id), '[]')
              from public.due_rule r where r.project_id = p and r.kind = 'report' and r.status = 'active' and r.owed_by in ('supplier', 'both')),
    'facts', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'key', f.key, 'hash', f.hash) order by f.id), '[]')
              from app.confirmed_facts(p) f
              where exists (select 1 from public.due_rule r
                            where r.project_id = p and r.kind = 'report' and r.status = 'active' and r.owed_by in ('supplier', 'both')
                              and (f.id in (r.fact_fact_id, r.anchor_fact_id) or f.key in (r.fact_fact_key, r.anchor_fact_key)))))
  from public.project pr
  where pr.id = p and pr.org_id = app.org_id() and app.sees_readiness(p)
$$;

revoke execute on function app.report_rule_dates(uuid) from public;
grant execute on function app.report_rule_dates(uuid) to almodeer_app;
