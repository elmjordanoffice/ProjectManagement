-- Step 3c, first part: one status for everyone, the budget as totals, the questions addressed to the
-- sponsor, and "Since you last looked" (docs/reports-and-sponsor.md sections 7, 9, 11 and 13;
-- docs/architecture.md sections 3.9 and 4.1). Migration 0027 adds the reports.
--
-- The status. The rule lives in packages/domain/src/status.ts and runs on the server; the database
-- keeps its result honest:
--   * app.status_evidence(project, day) returns the same evidence to everyone app.sees_readiness
--     admits, never to a guest: the contract's dates and duties, deliveries, payment requests, the
--     Schedule and its baseline with no people, budget totals, and confidence as counts per day of the
--     commitments owed to a party or carrying a contract date whose owners say at risk or will miss.
--     It names no person and holds no task under a confidence count. Its fingerprint is the SHA-256 of
--     its JSON text, which is canonical.
--   * app.record_status takes the snapshot the server computed, recomputes the fingerprint, refuses a
--     snapshot computed from other evidence (evidenceChanged), and appends a row only when the status,
--     the day it holds since, the finish, the reasons or the rule's version change. The app role
--     cannot write status_snapshot, and no one changes or deletes a row of it.
--   * app.project_status(project) returns the latest snapshot and the project manager's newest note to
--     the managers, team members, the sponsor and observers, and the status alone (its word, since when
--     and when it was updated) to the organisation's leaders without a project role. Reasons still
--     building up go to the managers only. Guests get nothing.
-- A snapshot's reasons hold the rule's keys, counts, days and the ids of the tasks, contract duties or
-- payment requests behind a dated reason. The confidence reason holds its key, count and first day
-- only. No reason holds an amount or a person.
--
-- The budget reaches the sponsor as totals only, through app.budget_summary, computed here exactly as
-- packages/domain/src/budget.ts computes the managers' budget, with the forecast to completion.
--
-- The sponsor decides what is addressed to them. A decision gains who it is addressed to (a sponsor
-- on the project), what is asked (decide, approve, escalate) and when the project manager asked it.
-- The co-manager may prepare a question; only the project manager asks it, and only then does the
-- sponsor read it. app.decide_decision lets the person addressed answer, with a reason of one line.
--
-- "Since you last looked": last_seen keeps, per person, project and space, when the person last
-- cleared the list and the lines opened since. Only its owner reads it, and only through the functions
-- below does it change: a visit creates the row and clears nothing; opening the last line listed, or
-- "Mark all as seen", moves seen_at to the newest line listed and empties the ids. app.changes_since
-- reads the audit trail for the list's task, register and budget lines, giving each reader only what
-- the subject's own rule lets them read. The list reaches back 30 days and holds 200 lines.

create type project_status as enum ('on_track', 'at_risk', 'off_track');

-- One snapshot of the status as the rule computed it, for the project's day it was computed on. The
-- day it holds since, the finish forecast (likely, earliest and latest dates), the reasons, the
-- rule's version, and the fingerprint of the evidence it was computed from. No author: the row is the
-- rule's, whoever's request ran it. Append-only.
create table status_snapshot (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  status project_status not null,
  since_on date not null,
  computed_on date not null,
  likely_on date,
  earliest_on date,
  latest_on date,
  reasons jsonb not null default '[]' check (octet_length(reasons::text) <= 20000),
  rule_version smallint not null check (rule_version >= 1),
  evidence_key char(64) not null check (evidence_key ~ '^[0-9a-f]{64}$'),
  computed_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (org_id, id),
  unique (project_id, id),
  check (since_on <= computed_on),
  check (earliest_on is null or likely_on is null or earliest_on <= likely_on),
  check (likely_on is null or latest_on is null or likely_on <= latest_on),
  check (earliest_on is null or latest_on is null or earliest_on <= latest_on)
);
create index status_snapshot_project_idx on status_snapshot(project_id, computed_at desc, id desc);

-- The project manager's note beside the status, with the snapshot it was written under. Append-only:
-- the newest shows, and earlier notes stay one tap away.
create table status_note (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  snapshot_id uuid not null,
  body text not null check (length(btrim(body)) between 1 and 500),
  written_by uuid not null references app_user(id),
  written_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, snapshot_id) references status_snapshot(project_id, id) on delete cascade,
  unique (org_id, id)
);
create index status_note_project_idx on status_note(project_id, written_at desc, id desc);

-- What each person has cleared of "Since you last looked", per project and space.
create table last_seen (
  org_id uuid not null,
  project_id uuid not null,
  user_id uuid not null references app_user(id) on delete cascade,
  space text not null check (space in ('today', 'plan', 'run', 'report', 'sponsor_home')),
  seen_at timestamptz not null,
  opened uuid[] not null default '{}' check (cardinality(opened) <= 200),
  updated_at timestamptz not null default now(),
  primary key (user_id, project_id, space),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade
);

-- A decision addressed to the sponsor: who it is addressed to, what is asked, and when the project
-- manager asked it. An approval offers approve and decline, an escalation "I will take this on" and
-- "Back to the project, with my guidance"; a question to decide offers its own options.
alter table decision
  add column addressed_to_person_id uuid,
  add column asks text check (asks in ('decide', 'approve', 'escalate')),
  add column asked_by uuid references app_user(id),
  add column asked_at timestamptz,
  add foreign key (project_id, addressed_to_person_id) references person(project_id, id),
  add constraint decision_addressed check ((addressed_to_person_id is null) = (asks is null)),
  add constraint decision_addressed_general check (addressed_to_person_id is null or kind = 'general'),
  add constraint decision_asked check ((asked_by is null) = (asked_at is null) and (asked_at is null or addressed_to_person_id is not null));
create index decision_addressed_idx on decision(addressed_to_person_id) where addressed_to_person_id is not null;

-- Rows that are only ever added. A project removed takes its rows with it; nothing else changes or
-- deletes one.
create function app.append_only() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if tg_op = 'DELETE' and not exists (select 1 from public.project p where p.id = old.project_id) then
    return old;
  end if;
  raise exception '% rows are only added', tg_table_name using errcode = '42501';
end $$;

create trigger status_snapshot_append_only before update or delete on status_snapshot for each row execute function app.append_only();
create trigger status_note_append_only before update or delete on status_note for each row execute function app.append_only();

-- A snapshot's reasons as the rule writes them: each a JSON object with the reason's key, its count,
-- whether it counts yet, and the day it began to count or was first recorded; a reason that rests on
-- dated records also holds their ids. A reason that applies at once always counts. The confidence
-- reason, and the reasons from figures, hold no ids. Each key at most once.
create function app.valid_status_reasons(r jsonb) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select jsonb_typeof(r) = 'array' and jsonb_array_length(r) <= 8
    and (select count(distinct x->>'key') = count(*) from jsonb_array_elements(r) x)
    and not exists (
      select 1 from jsonb_array_elements(r) x
      where jsonb_typeof(x) <> 'object'
         or exists (select 1 from jsonb_object_keys(x) k where k not in ('key', 'count', 'counting', 'from', 'ids'))
         or coalesce(x->>'key', '') not in ('key_date_missed', 'spent_over_budget', 'likely_after_contract', 'contract_date_missed', 'duty_missed',
              'payment_overdue', 'cost_forecast_over', 'owed_work_at_risk')
         or jsonb_typeof(x->'count') is distinct from 'number' or (x->>'count') !~ '^\d{1,4}$'
         or jsonb_typeof(x->'counting') is distinct from 'boolean'
         or app.jsonb_date(x->'from') is null
         or (x->>'counting' = 'false' and x->>'key' not in ('likely_after_contract', 'cost_forecast_over', 'owed_work_at_risk'))
         or (x ? 'ids' and (x->>'key' not in ('key_date_missed', 'contract_date_missed', 'duty_missed', 'payment_overdue')
              or jsonb_typeof(x->'ids') <> 'array' or jsonb_array_length(x->'ids') > 50
              or exists (select 1 from jsonb_array_elements(x->'ids') i
                         where jsonb_typeof(i) <> 'string' or (i #>> '{}') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'))))
$$;
alter table status_snapshot add constraint status_snapshot_reasons check (app.valid_status_reasons(reasons));

-- The reasons in one order, each reason's ids sorted, so the same reasons always compare equal.
create function app.normal_reasons(r jsonb) returns jsonb
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(jsonb_agg(
    case when x ? 'ids' then jsonb_set(x, '{ids}', (select coalesce(jsonb_agg(i order by i #>> '{}'), '[]') from jsonb_array_elements(x->'ids') i)) else x end
    order by x->>'key'), '[]')
  from jsonb_array_elements(r) x
$$;

-- The budget's totals, as packages/domain/src/budget.ts computes them: each leaf task of the Schedule
-- belongs to the nearest line that names it or a task above it, and to every line that names no task
-- when no such line holds it; a line's work done is its budget times its tasks' percent complete,
-- weighted by duration (a plain average when all are milestones), rounded half up to the smallest
-- unit. Not granted to the app role: app.budget_summary and app.status_evidence read it.
create function app.budget_totals(p uuid, out budget_minor numeric, out spent_minor numeric, out earned_minor numeric, out costs_to date,
  out lines integer, out costs integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with recursive
  t as (select id, parent_id, duration, percent_complete from public.plan_task where project_id = p),
  leaf as (select * from t where not exists (select 1 from t c where c.parent_id = t.id)),
  up (leaf_id, at_id, depth) as (
    select id, id, 0 from leaf
    union all
    select u.leaf_id, t.parent_id, u.depth + 1 from up u join t on t.id = u.at_id where t.parent_id is not null and u.depth < 200),
  line as (select b.id, b.planned_minor, b.task_id from public.budget_line b where b.project_id = p),
  owner as (
    select distinct on (u.leaf_id) u.leaf_id, l.id as line_id
    from up u join line l on l.task_id = u.at_id
    order by u.leaf_id, u.depth),
  counted as (
    select o.line_id, l.duration, l.percent_complete from owner o join leaf l on l.id = o.leaf_id
    union all
    select n.id, l.duration, l.percent_complete from leaf l join line n on n.task_id is null
    where not exists (select 1 from owner o where o.leaf_id = l.id)),
  per_line as (
    select l.id, l.planned_minor::numeric as planned,
      coalesce(sum(greatest(c.duration, 0)), 0)::numeric as weight,
      coalesce(sum(greatest(c.duration, 0) * least(100, greatest(0, c.percent_complete))), 0)::numeric as weighted,
      count(c.line_id)::numeric as n,
      coalesce(sum(least(100, greatest(0, c.percent_complete))), 0)::numeric as plain
    from line l left join counted c on c.line_id = l.id
    group by l.id, l.planned_minor)
  select
    coalesce((select sum(planned) from per_line), 0),
    coalesce((select sum(c.amount_minor) from public.cost_entry c where c.project_id = p), 0)::numeric,
    coalesce((select sum(case
      when weight > 0 then div(planned * weighted * 2 + weight * 100, weight * 200)
      when n > 0 then div(planned * plain * 2 + n * 100, n * 200)
      else 0 end) from per_line), 0),
    (select max(c.incurred_on) from public.cost_entry c where c.project_id = p),
    (select count(*)::integer from line),
    (select count(*)::integer from public.cost_entry c where c.project_id = p)
$$;

-- The budget as the managers and the sponsor read it, totals only (docs/reports-and-sponsor.md
-- section 7): the budget, the costs entered and the newest cost date, the work done, and the forecast
-- to completion two ways. If the rest goes as budgeted: spent plus the budget not yet earned. At the
-- rate so far: spent plus the budget not yet earned times what each unit of work has cost, never less
-- than the budget's own rate, and only once the work done reaches 5% of the budget and a cost is
-- entered. Amounts in the currency's smallest unit, rounded half up. Nothing to anyone else.
create function app.budget_summary(p uuid)
returns table (currency char(3), budget_minor numeric, spent_minor numeric, work_done_minor numeric, costs_to date, as_budgeted_minor numeric,
  at_rate_minor numeric, lines integer, costs integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select pr.currency, b.budget_minor, b.spent_minor, b.earned_minor, b.costs_to,
    b.spent_minor + b.budget_minor - b.earned_minor,
    case when b.costs > 0 and b.earned_minor > 0 and b.earned_minor * 20 >= b.budget_minor then
      b.spent_minor + case when b.spent_minor > b.earned_minor
        then div((b.budget_minor - b.earned_minor) * b.spent_minor * 2 + b.earned_minor, b.earned_minor * 2)
        else b.budget_minor - b.earned_minor end
    end,
    b.lines, b.costs
  from public.project pr, app.budget_totals(pr.id) b
  where pr.id = p and pr.org_id = app.org_id() and app.register_role(p) in ('manager', 'sponsor')
$$;

-- The evidence the status rule reads, the same for everyone it admits (those app.sees_readiness
-- admits, never a guest), and its fingerprint. Its parts, each in a fixed order so equal evidence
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
create function app.status_evidence(p uuid, p_day date) returns table (evidence jsonb, fingerprint text)
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v jsonb;
  utc constant text := 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"';
begin
  if p_day is null or not app.sees_readiness(p) then return; end if;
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
-- version changed; otherwise the latest snapshot stands. Anyone who reads the status may record it,
-- inside their own request, because the rule runs before every read: the row names no one. Returns
-- the latest snapshot and whether it was added.
create function app.record_status(p_project uuid, p_day date, p_fingerprint text, p_status project_status, p_since date, p_likely date,
  p_earliest date, p_latest date, p_reasons jsonb, p_rule_version integer) returns table (snapshot_id uuid, appended boolean)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  s public.status_snapshot;
  v_org uuid;
  v_key text;
  v_reasons jsonb;
  v_id uuid := app.uuidv7();
begin
  if not app.sees_readiness(p_project) then raise exception 'project not found' using errcode = 'P0002'; end if;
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

-- Who reads the status, and how much: 'manager' for the project manager and co-manager; 'reader' for
-- team members, the sponsor and observers who are members of the organisation; 'leader' for the
-- organisation's owners, admins and portfolio leads without a project role, who read the status word,
-- since when and when it was updated; null for everyone else, every guest included.
create function app.status_reader(p uuid) returns text
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select case
    when app.manages_project(p) then 'manager'
    when not app.sees_readiness(p) then null
    when app.project_role(p) in ('team', 'sponsor', 'observer') then 'reader'
    when app.project_role(p) is null then 'leader'
  end
$$;

-- The status as each reader reads it: the latest snapshot and the project manager's newest note, with
-- the status it was written under. The reasons still building up go to the managers only; the
-- organisation's leaders without a project role get the word, since when and when it was updated.
create function app.project_status(p uuid)
returns table (snapshot_id uuid, status project_status, since_on date, updated_at timestamptz, likely_on date, earliest_on date, latest_on date,
  reasons jsonb, rule_version smallint, note_id uuid, note text, note_by uuid, note_by_name text, note_at timestamptz, note_status project_status)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with who as (select app.status_reader(p) as r),
  s as (
    select x.* from public.status_snapshot x, who
    where x.project_id = p and x.org_id = app.org_id() and who.r is not null
    order by x.computed_at desc, x.id desc limit 1),
  n as (
    select sn.id, sn.body, sn.written_by, u.name, sn.written_at, ss.status as under
    from public.status_note sn
    join public.status_snapshot ss on ss.id = sn.snapshot_id
    join public.app_user u on u.id = sn.written_by, who
    where sn.project_id = p and sn.org_id = app.org_id() and who.r in ('manager', 'reader')
    order by sn.written_at desc, sn.id desc limit 1)
  select
    case when who.r <> 'leader' then s.id end, s.status, s.since_on, s.computed_at,
    case when who.r <> 'leader' then s.likely_on end,
    case when who.r <> 'leader' then s.earliest_on end,
    case when who.r <> 'leader' then s.latest_on end,
    case who.r
      when 'manager' then s.reasons
      when 'reader' then (select coalesce(jsonb_agg(x order by x->>'key'), '[]') from jsonb_array_elements(s.reasons) x where (x->>'counting')::boolean)
    end,
    case when who.r <> 'leader' then s.rule_version end,
    n.id, n.body, n.written_by, n.name, n.written_at, n.under
  from s cross join who left join n on true
$$;

-- The snapshots recorded after a moment, newest first, for "Since you last looked": what the status
-- and the finish became, to those who read the status, and the status word alone to the organisation's
-- leaders without a project role. At most 30 days back and 200 snapshots.
create function app.status_changes(p uuid, p_since timestamptz)
returns table (snapshot_id uuid, status project_status, since_on date, updated_at timestamptz, likely_on date, earliest_on date, latest_on date)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select case when w.r <> 'leader' then x.id end, x.status, x.since_on, x.computed_at,
    case when w.r <> 'leader' then x.likely_on end,
    case when w.r <> 'leader' then x.earliest_on end,
    case when w.r <> 'leader' then x.latest_on end
  from public.status_snapshot x, (select app.status_reader(p) as r) w
  where x.project_id = p and x.org_id = app.org_id() and w.r is not null
    and x.computed_at > greatest(coalesce(p_since, '-infinity'::timestamptz), now() - interval '30 days')
  order by x.computed_at desc, x.id desc
  limit 200
$$;

-- Whether a snapshot is its project's latest, for the note's check.
create function app.is_latest_snapshot(p_snapshot uuid, p uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select p_snapshot is not distinct from (
    select x.id from public.status_snapshot x where x.project_id = p order by x.computed_at desc, x.id desc limit 1)
$$;

-- The note is the project manager's own, written as them, now, under the status as it stands: the
-- latest snapshot. Runs as the writer, so the table owner's own writes keep what they set.
create function app.check_status_note() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
begin
  if not app.is_latest_snapshot(new.snapshot_id, new.project_id) then
    raise exception 'staleSnapshot' using errcode = '22023';
  end if;
  if current_user <> (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid) then
    new.written_by := app.user_id();
    new.written_at := now();
  end if;
  return new;
end $$;
create trigger status_note_check before insert on status_note for each row execute function app.check_status_note();

-- A question addressed to the sponsor (docs/reports-and-sponsor.md section 11.2): to a person of the
-- project who is its sponsor, on a general decision. An approval offers exactly approve and decline,
-- an escalation take_on and back_to_project, a question to decide at least one option. Only the
-- project manager asks it, recorded as them, now; a manager may prepare one before. Once asked, who
-- it is addressed to, what is asked, the question and its options stay as the sponsor read them, and
-- it is never unasked. Runs as the writer, so the database's own writes keep what they set.
create function app.is_project_sponsor(p_person uuid, p_project uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (
    select 1 from public.person pe
    join public.project_member pm on pm.project_id = pe.project_id and pm.user_id = pe.user_id and pm.role = 'sponsor'
    where pe.id = p_person and pe.project_id = p_project)
$$;

create function app.check_decision_ask() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
  v_ids text[];
begin
  if tg_op = 'UPDATE' and old.asked_at is not null then
    if new.asked_at is null then raise exception 'a question asked stays asked' using errcode = '23514'; end if;
    if (new.addressed_to_person_id, new.asks, new.question, new.options) is distinct from (old.addressed_to_person_id, old.asks, old.question, old.options)
       or (new.asked_by, new.asked_at) is distinct from (old.asked_by, old.asked_at) then
      raise exception 'askedChanged' using errcode = '22023';
    end if;
    return new;
  end if;
  if new.addressed_to_person_id is not null
     and (tg_op = 'INSERT' or new.addressed_to_person_id is distinct from old.addressed_to_person_id)
     and not app.is_project_sponsor(new.addressed_to_person_id, new.project_id) then
    raise exception 'notSponsor' using errcode = '22023';
  end if;
  if new.asks is not null then
    select array_agg(o->>'id' order by o->>'id') into v_ids from jsonb_array_elements(new.options) o;
    if (new.asks = 'approve' and v_ids is distinct from array['approve', 'decline'])
       or (new.asks = 'escalate' and v_ids is distinct from array['back_to_project', 'take_on'])
       or (new.asks = 'decide' and v_ids is null) then
      raise exception 'askOptions' using errcode = '22023';
    end if;
  end if;
  if new.asked_at is not null and not v_owner then
    if not app.is_project_manager(new.project_id) then
      raise exception 'only the project manager asks the sponsor' using errcode = '42501';
    end if;
    if new.status <> 'open' then raise exception 'alreadyDecided' using errcode = '22023'; end if;
    new.asked_by := app.user_id();
    new.asked_at := now();
  elsif not v_owner then
    new.asked_by := null;
  end if;
  return new;
end $$;
create trigger decision_ask before insert or update on decision for each row execute function app.check_decision_ask();

-- A team member or the sponsor reads the decisions that involve them, never one on a client request
-- and, for the sponsor, never a slip (migration 0025); from this step the sponsor also reads the
-- questions the project manager asked them.
drop policy decision_select on decision;
create policy decision_select on decision for select using (
  org_id = app.org_id() and (app.manages_project(project_id) or (
    kind <> 'request'
    and ((app.names_me(null, involved_person_ids || agreed_with_person_ids)
          and (app.register_role(project_id) = 'team' or (kind <> 'slip' and app.register_role(project_id) = 'sponsor')))
         or (asked_at is not null and app.register_role(project_id) = 'sponsor' and coalesce(app.is_me(addressed_to_person_id), false))))));

-- Deciding (docs/living-plans.md section 10.5): the project manager, or, for a question they asked the
-- sponsor, the person it is addressed to, who answers with a reason of one line. On an open decision
-- at the version read, choosing one of its options, with a reason of 1 to 2,000 characters, who
-- agreed, the look-back date, a slip's new due date, and the evidence as it stands, which is kept.
-- Returns the decision's new version.
create or replace function app.decide_decision(p_id uuid, p_version integer, p_option text, p_reason text, p_agreed_with uuid[], p_look_back_on date,
  p_new_due_on date, p_evidence jsonb, p_today date) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  d public.decision;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_addressed boolean;
  v_version integer;
begin
  select * into d from public.decision where id = p_id and org_id = app.org_id() for update;
  if d.id is null or not app.can_see_project(d.project_id) then raise exception 'decision not found' using errcode = 'P0002'; end if;
  v_addressed := d.asked_at is not null and app.register_role(d.project_id) = 'sponsor' and coalesce(app.is_me(d.addressed_to_person_id), false);
  if not (app.is_project_manager(d.project_id) or v_addressed) then
    raise exception 'only the project manager decides' using errcode = '42501';
  end if;
  if d.status <> 'open' then raise exception 'alreadyDecided' using errcode = '22023'; end if;
  if length(v_reason) not between 1 and 2000 then
    raise exception 'a decision is made with its reason' using errcode = '23514';
  end if;
  if v_addressed and v_reason ~ '[\r\n  ]' then raise exception 'oneLineReason' using errcode = '22023'; end if;
  if p_today is null then raise exception 'the project date is required' using errcode = '23502'; end if;
  if p_evidence is null or jsonb_typeof(p_evidence) <> 'object' then
    raise exception 'a decision keeps its evidence' using errcode = '23514';
  end if;
  if not exists (select 1 from jsonb_array_elements(d.options) o where o->>'id' = p_option) then
    raise exception 'unknownOption' using errcode = '22023';
  end if;
  if p_new_due_on is not null and d.kind <> 'slip' then
    raise exception 'only a slip moves a due date' using errcode = '23514';
  end if;
  if d.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  update public.decision
  set status = 'decided', chosen_option = p_option, reason = v_reason, evidence = p_evidence,
      agreed_with_person_ids = coalesce(p_agreed_with, '{}'), look_back_on = p_look_back_on, new_due_on = p_new_due_on,
      decided_by = app.user_id(), decided_on = p_today, decided_at = now()
  where id = d.id
  returning version into v_version;
  return v_version;
end $$;

-- "Since you last looked": the caller's row for a project and space. The first visit creates it with
-- seen_at set to that moment; a visit never clears a line.
create function app.visit_seen(p_project uuid, p_space text) returns table (seen_at timestamptz, opened uuid[], first_visit boolean)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
#variable_conflict use_column
declare
  r public.last_seen;
begin
  if app.user_id() is null or not app.can_see_project(p_project) then raise exception 'project not found' using errcode = 'P0002'; end if;
  insert into public.last_seen (org_id, project_id, user_id, space, seen_at)
  values (app.org_id(), p_project, app.user_id(), p_space, now())
  on conflict (user_id, project_id, space) do nothing
  returning * into r;
  if r.user_id is not null then
    return query select r.seen_at, r.opened, true;
    return;
  end if;
  return query select l.seen_at, l.opened, false from public.last_seen l
  where l.user_id = app.user_id() and l.project_id = p_project and l.space = p_space;
end $$;

-- Opening a line adds its id. When nothing listed is left unopened (`p_unopened` is what the list
-- still held unopened, as the server composed it), seen_at moves to the newest line that was listed,
-- never back and never past now, and the ids are emptied. Returns seen_at and the ids opened.
create function app.open_seen_line(p_project uuid, p_space text, p_line uuid, p_unopened uuid[], p_newest timestamptz)
returns table (seen_at timestamptz, opened uuid[])
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
#variable_conflict use_column
declare
  r public.last_seen;
  v_opened uuid[];
begin
  select * into r from public.last_seen l
  where l.user_id = app.user_id() and l.project_id = p_project and l.space = p_space and l.org_id = app.org_id() for update;
  if r.user_id is null or not app.can_see_project(p_project) then raise exception 'no visit yet' using errcode = 'P0002'; end if;
  if p_line is null then raise exception 'the line is required' using errcode = '23502'; end if;
  v_opened := case when p_line = any (r.opened) then r.opened else r.opened || p_line end;
  if not exists (select 1 from unnest(coalesce(p_unopened, '{}')) x where x <> all (v_opened)) then
    if p_newest is null then raise exception 'the newest line listed is required' using errcode = '23502'; end if;
    update public.last_seen l set seen_at = greatest(l.seen_at, least(p_newest, now())), opened = '{}', updated_at = now()
    where l.user_id = r.user_id and l.project_id = r.project_id and l.space = r.space;
  else
    if cardinality(v_opened) > 200 then raise exception 'tooManyOpened' using errcode = '22023'; end if;
    update public.last_seen l set opened = v_opened, updated_at = now()
    where l.user_id = r.user_id and l.project_id = r.project_id and l.space = r.space;
  end if;
  return query select l.seen_at, l.opened from public.last_seen l
  where l.user_id = r.user_id and l.project_id = r.project_id and l.space = r.space;
end $$;

-- "Mark all as seen": seen_at moves to the newest line that was listed, never back and never past
-- now, and the ids are emptied. Returns seen_at.
create function app.mark_all_seen(p_project uuid, p_space text, p_newest timestamptz) returns timestamptz
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_at timestamptz;
begin
  if app.user_id() is null or not app.can_see_project(p_project) then raise exception 'project not found' using errcode = 'P0002'; end if;
  if p_newest is null then raise exception 'the newest line listed is required' using errcode = '23502'; end if;
  insert into public.last_seen as l (org_id, project_id, user_id, space, seen_at)
  values (app.org_id(), p_project, app.user_id(), p_space, least(p_newest, now()))
  on conflict (user_id, project_id, space) do update
    set seen_at = greatest(l.seen_at, least(p_newest, now())), opened = '{}', updated_at = now()
  returning l.seen_at into v_at;
  return v_at;
end $$;

-- What changed in a project's audit trail after a moment, for "Since you last looked", each line only
-- when the reader may read its subject under that subject's own rule (docs/reports-and-sponsor.md
-- section 13):
--   tasks:      a task's own changes and its links, as app.task_history shows them: to whoever sees
--               the plan, with who made the change and the fields it changed; to a client or vendor
--               representative, only their own side's commitments whose dates changed, with no name;
--   entries:    a register entry's changes, to whoever reads the entry under the register's policy,
--               and for anyone but the managers only from its confirming on;
--   budget:     costs and budget lines as two totals, how many changes and when the last was made, to
--               the readers of app.budget_summary only.
-- At most 30 days back and 200 lines, newest first; `total` is how many lines there were in all.
create function app.changes_since(p uuid, p_since timestamptz)
returns table (at timestamptz, subject_type text, subject_id uuid, action text, fields text[], actor_id uuid, actor_name text, events integer, total integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with w as (
    select greatest(coalesce(p_since, '-infinity'::timestamptz), now() - interval '30 days') as since,
      app.manages_project(p) as manages, app.sees_plan(p) as plan, app.register_role(p) as reg, app.guest_party(p) as party
    where app.can_see_project(p)),
  ev as (
    select e.* from public.audit_event e, w where e.org_id = app.org_id() and e.project_id = p and e.at > w.since),
  mine as (select c.task_id from app.my_party_commitments(p) c where c.relation = 'owes'),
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
        and (w.reg = 'sponsor' or (w.reg = 'team' and app.names_me(x.owner_person_id, x.named_person_ids)))
        and e.action in ('register_entry.add', 'register_entry.confirm', 'register_entry.change', 'register_entry.status', 'register_entry.apply')))),
  budget_lines as (
    select max(e.at), 'budget'::text, null::uuid,
      case when e.subject_type = 'budget_line' then 'budget.lines' else 'budget.costs' end, null::text[], null::uuid, null::text, count(*)::integer
    from ev e cross join w
    where e.subject_type in ('budget_line', 'cost_entry', 'cost_import') and w.reg in ('manager', 'sponsor')
    group by case when e.subject_type = 'budget_line' then 'budget.lines' else 'budget.costs' end),
  lines as (select * from task_lines union all select * from entry_lines union all select * from budget_lines)
  select l.*, (count(*) over ())::integer from lines l
  order by l.at desc, l.subject_id
  limit 200
$$;

-- Row-level security.
alter table status_snapshot enable row level security;
alter table status_note enable row level security;
alter table last_seen enable row level security;

-- Snapshots in full are the managers'. Everyone else reads the status through app.project_status,
-- without the reasons still building up.
create policy status_snapshot_select on status_snapshot for select using (org_id = app.org_id() and app.manages_project(project_id));

-- The note is read by everyone who reads the status in full, and written by the project manager.
create policy status_note_select on status_note for select using (org_id = app.org_id() and app.status_reader(project_id) in ('manager', 'reader'));
create policy status_note_insert on status_note for insert with check (
  org_id = app.org_id() and app.is_project_manager(project_id) and written_by = app.user_id());

-- Only its owner reads it, with no exception; it changes only through the functions above.
create policy last_seen_select on last_seen for select using (org_id = app.org_id() and user_id = app.user_id());

-- Audit: ids and states only. Never a note's words, a reason or a date.
create function app.audit_status() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if tg_table_name = 'status_snapshot' then
    insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
    values (app.uuidv7(), new.org_id, new.project_id, null, 'status_snapshot.record', 'status_snapshot', new.id,
      jsonb_build_object('status', new.status, 'rule_version', new.rule_version));
  else
    insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
    values (app.uuidv7(), new.org_id, new.project_id, app.user_id(), 'status_note.write', 'status_note', new.id,
      jsonb_build_object('snapshot', new.snapshot_id));
  end if;
  return null;
end $$;
create trigger status_snapshot_audit after insert on status_snapshot for each row execute function app.audit_status();
create trigger status_note_audit after insert on status_note for each row execute function app.audit_status();

-- Live updates: a screen showing the status fetches again. Ids only.
create trigger status_snapshot_notify after insert on status_snapshot for each row execute function app.notify_plan();
create trigger status_note_notify after insert on status_note for each row execute function app.notify_plan();

-- Privileges. Snapshots are written only by app.record_status, last_seen only by its functions, the
-- question's asker only by the trigger.
revoke execute on all functions in schema app from public;
grant execute on function
  app.budget_summary(uuid),
  app.status_evidence(uuid, date),
  app.record_status(uuid, date, text, project_status, date, date, date, date, jsonb, integer),
  app.status_reader(uuid),
  app.is_latest_snapshot(uuid, uuid),
  app.is_project_sponsor(uuid, uuid),
  app.project_status(uuid),
  app.status_changes(uuid, timestamptz),
  app.decide_decision(uuid, integer, text, text, uuid[], date, date, jsonb, date),
  app.visit_seen(uuid, text),
  app.open_seen_line(uuid, text, uuid, uuid[], timestamptz),
  app.mark_all_seen(uuid, text, timestamptz),
  app.changes_since(uuid, timestamptz)
  to almodeer_app;

grant select on status_snapshot to almodeer_app;
grant select, insert on status_note to almodeer_app;
grant select on last_seen to almodeer_app;

grant select (addressed_to_person_id, asks, asked_by, asked_at) on decision to almodeer_app;
grant update (addressed_to_person_id, asks, asked_at) on decision to almodeer_app;
