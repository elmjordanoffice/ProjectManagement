-- One rule for what is late, met and done, on a representative's page as on the plan (the truth-first
-- work of 22 December 2026; docs/architecture.md section 3.19). 0121 to 0125 are kept for work on
-- another branch.
--
-- - `app.work_pieces(project)` is that rule for the functions a client's or vendor's page reads: each
--   piece of the plan with the date it is due and whether it counts as done. While the contract gives two
--   dates for one, the earlier is the date it is due (packages/domain/src/deadlines.ts), whichever was
--   entered second; these functions read the first alone. A milestone owed to a party counts as done once
--   its acceptance is recorded, accepted or counted as accepted, before anyone marks it done in the plan
--   (docs/reports-and-sponsor.md section 9.2; packages/domain `isMet`): a client's page called a milestone
--   late that the client had accepted.
-- - `app.milestone_done_day(task)`: the day a milestone was done is the day it was delivered, where a delivery is
--   recorded and stands, and so how late it was (E164, 23 December 2026). It gave the day the plan was marked
--   done, or the day the client accepted, so the client's own time to answer was counted as our lateness.
--   When a benefit is measured from stays what it was, `app.benefit_measured_from(task)`.
-- - `app.accepted_milestones(project)` names them for whoever reads the plan: a team member reads the plan
--   and not its acceptances, and would read a milestone as late that a manager reads as accepted.
-- - `app.my_party_done_days(project)`: the day each finished piece of a representative's own page was done.
--   Their page said only that it was kept, and the date it had been due.
-- - `app.key_date_done(project)`: whether the milestone on the contract's finish date is done, and the day,
--   for those who read no forecast and so counted the days past the contract date of a finished project.
-- - `app.my_party_commitments(project)` names who waits on a piece only where they are of the reader's own
--   party, and says of anyone else that the project team waits (`team_waits`; E165, 23 December 2026). It
--   gave a client the name of every one of our people whose work waited on theirs.
-- - The status's evidence (migration 0038) no longer counts an owner's "at risk" on a milestone already accepted.
-- - A milestone delivered and waiting for its party is not late (E168, 23 December 2026): how late it was stopped on
--   the day it was delivered, and nothing is asked of its owner. `app.milestone_waiting_since(task)` is that day;
--   `app.work_pieces` carries it, and what reads lateness here reads it there. `app.delivered_milestones(project)`
--   gives the days to whoever reads the plan, as `app.accepted_milestones` gives the accepted ones, and
--   `app.my_party_delivered(project)` to a representative, of a delivery they were asked about. It is not done
--   either: what waits for it still waits, and the status's evidence keeps it as unfinished work.

-- A milestone owed to a party outside the team whose acceptance is recorded. Internal: it does not ask who reads.
create function app.milestone_met(p_task uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (
    select 1 from public.plan_task t
    join public.party pa on pa.id = t.owed_to_party_id and pa.kind not in ('internal', 'sponsor')
    join public.acceptance a on a.task_id = t.id and a.status in ('accepted', 'deemed')
    where t.id = p_task)
$$;

-- The day the delivery of a milestone that stands was made: as its party's acceptance records it, unless they sent
-- it back and it has not been delivered again; for one owed to nobody, the day of the release that delivers it.
-- Null when none is recorded. Internal, as above.
create function app.milestone_delivered_day(p_task uuid) returns date
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select case when a.id is null then r.delivered_on when a.status <> 'defects' then a.delivered_on end
  from public.plan_task t
  left join public.acceptance a on a.task_id = t.id
  left join public.release r on r.milestone_id = t.id
  where t.id = p_task
$$;

-- The same day while the milestone waits: for its party to accept it, or, owed to nobody, for somebody to mark it
-- done. Null once it is met or done (packages/domain/src/trouble.ts `isDelivered`). Internal, as above.
create function app.milestone_waiting_since(p_task uuid) returns date
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select app.milestone_delivered_day(t.id) from public.plan_task t
  where t.id = p_task and t.status <> 'done' and not app.milestone_met(t.id)
$$;
-- Whom a delivery waits for: the client, another party outside the team, or nobody (null), when it only waits to be
-- marked done. Internal, as above.
create function app.milestone_owed_to(p_task uuid) returns text
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select case when pa.kind in ('internal', 'sponsor') then null when pa.kind = 'client' then 'client' else 'party' end
  from public.plan_task t join public.party pa on pa.id = t.owed_to_party_id
  where t.id = p_task
$$;
revoke all on function app.milestone_delivered_day(uuid), app.milestone_waiting_since(uuid), app.milestone_owed_to(uuid) from public;

-- Internal, as above. `delivered_on`: the day it was delivered, while it waits for its party.
create function app.work_pieces(p_project uuid)
returns table (id uuid, name text, due date, other date, contract boolean, percent smallint, status task_status, delivered_on date, owed_to_party_id uuid, version integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with base as (
    select b.tasks from public.plan_baseline b where b.project_id = p_project order by b.saved_at desc limit 1
  )
  select t.id, t.name,
    -- least and greatest leave out a null: with one date, that date.
    coalesce(least(t.deadline, t.alt_deadline), ((select tasks from base) -> t.id::text ->> 'finish')::date),
    case when t.alt_deadline is not null then greatest(t.deadline, t.alt_deadline) end,
    t.deadline is not null,
    case when m.met then 100::smallint else t.percent_complete end,
    case when m.met then 'done'::task_status else t.status end,
    app.milestone_waiting_since(t.id),
    t.owed_to_party_id, t.version
  from public.plan_task t
  cross join lateral (select app.milestone_met(t.id) as met) m
  where t.project_id = p_project and t.org_id = app.org_id()
    and not exists (select 1 from public.plan_task c where c.parent_id = t.id)
$$;

revoke all on function app.milestone_met(uuid), app.work_pieces(uuid) from public;

-- What a representative's page lists (migration 0011), read from the rule above. Dropped first: it gives one
-- column more, whether anyone outside the reader's party waits on the piece.
drop function app.my_party_commitments(uuid);
create function app.my_party_commitments(p_project uuid)
returns table (task_id uuid, name text, due date, percent smallint, status task_status, relation text, owners jsonb, waiting jsonb, team_waits boolean, version integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with me as (
    select app.guest_party(p_project) as party where app.can_see_project(p_project)
  ),
  leaf as materialized (
    select w.* from app.work_pieces(p_project) w where (select party from me) is not null
  ),
  owes as (
    select distinct l.id from leaf l
    join public.task_assignment a on a.task_id = l.id
    join public.person pe on pe.id = a.person_id
    where pe.party_id = (select party from me)
  ),
  owed as (
    select l.id from leaf l where l.owed_to_party_id = (select party from me) and l.id not in (select id from owes)
  ),
  waits as (
    select distinct k.predecessor_id as id from public.task_link k
    join owes o on o.id = k.successor_id
    join leaf s on s.id = k.successor_id and s.status <> 'done'
    join leaf l on l.id = k.predecessor_id
    where k.type in ('FS', 'SS') and l.status <> 'done'
      and k.predecessor_id not in (select id from owes) and k.predecessor_id not in (select id from owed)
  ),
  chosen as (
    select id, 'owes' as relation from owes
    union all select id, 'owed' from owed
    union all select id, 'waits_on' from waits
  ),
  -- Who waits on each: whoever is assigned to the unfinished work after it, other than its own owners.
  waiter as (
    select distinct k.predecessor_id as id, pe.id as person_id, pe.name, pe.party_id = (select party from me) as own
    from chosen c
    join public.task_link k on k.predecessor_id = c.id and k.type in ('FS', 'SS')
    join public.plan_task s on s.id = k.successor_id and s.status <> 'done'
    join public.task_assignment a on a.task_id = k.successor_id
    join public.person pe on pe.id = a.person_id
    where pe.id not in (select a2.person_id from public.task_assignment a2 where a2.task_id = c.id)
  )
  select l.id, l.name, l.due, l.percent, l.status, c.relation,
    (select coalesce(jsonb_agg(jsonb_build_object(
              'personId', pe.id, 'name', pe.name, 'partyName', pa.name,
              'confidence', case when pe.party_id = (select party from me) then ci.confidence end,
              'checkedOn', case when pe.party_id = (select party from me) then ci.checked_on end) order by pe.name), '[]'::jsonb)
       from public.task_assignment a
       join public.person pe on pe.id = a.person_id
       join public.party pa on pa.id = pe.party_id
       left join lateral (
         select x.confidence, x.checked_on from public.commitment_checkin x
         where x.task_id = l.id and x.person_id = pe.id order by x.checked_on desc, x.created_at desc limit 1) ci on true
       where a.task_id = l.id),
    (select coalesce(jsonb_agg(jsonb_build_object('personId', w.person_id, 'name', w.name) order by w.name), '[]'::jsonb) from waiter w where w.id = l.id and w.own),
    exists (select 1 from waiter w where w.id = l.id and not w.own),
    l.version
  from chosen c join leaf l on l.id = c.id
  order by 3 nulls last, l.name
$$;
revoke all on function app.my_party_commitments(uuid) from public;
grant execute on function app.my_party_commitments(uuid) to almodeer_app;

-- How the pieces of a representative's page wait on one another (migration 0118), by the same rule.
create or replace function app.my_party_links(p_project uuid)
returns table (predecessor_id uuid, successor_id uuid, holds boolean, late_behind boolean)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with recursive mine as (
    select m.task_id from app.my_party_commitments(p_project) m
  ),
  -- The unfinished pieces of work, each with whether it is late: past its due date, and not delivered and waiting.
  piece as (
    select w.id, w.status, w.delivered_on is not null as delivered, w.delivered_on is null and w.due < app.project_day(p_project) as late
    from app.work_pieces(p_project) w where w.status <> 'done' and exists (select 1 from mine)
  ),
  held as (
    select k.predecessor_id, k.successor_id
    from public.task_link k join piece before on before.id = k.predecessor_id join piece after on after.id = k.successor_id
    where k.project_id = p_project and k.org_id = app.org_id() and after.status = 'not_started' and not after.delivered
      and (k.type = 'FS' or (k.type = 'SS' and before.status = 'not_started'))
  ),
  -- For each piece on the page, what keeps it from starting, directly or further back.
  behind(piece_id, id) as (
    select h.successor_id, h.predecessor_id from held h where h.successor_id in (select task_id from mine)
    union
    select b.piece_id, h.predecessor_id from behind b join held h on h.successor_id = b.id
  )
  select k.predecessor_id, k.successor_id, x.holds,
    x.holds and exists (
      select 1 from behind b join piece p on p.id = b.id
      where b.piece_id = k.predecessor_id and p.late and p.id not in (select task_id from mine))
  from public.task_link k
  cross join lateral (select exists (select 1 from held h where h.predecessor_id = k.predecessor_id and h.successor_id = k.successor_id) as holds) x
  where k.project_id = p_project and k.org_id = app.org_id() and k.type in ('FS', 'SS')
    and k.predecessor_id in (select task_id from mine)
    and k.successor_id in (select task_id from mine)
  order by k.predecessor_id, k.successor_id
$$;

-- The pieces of the page whose date is the contract's, each with the later of its two dates while the contract
-- gives two (migration 0126): the date the page is given for it is the earlier.
create or replace function app.my_party_deadlines(p_project uuid)
returns table (task_id uuid, other date)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select m.task_id, w.other
  from app.my_party_commitments(p_project) m
  join app.work_pieces(p_project) w on w.id = m.task_id
  where w.contract
  order by m.task_id
$$;

-- The day something was done, once it is (migration 0111, with E164): the day it was delivered, else its actual
-- finish. The day it was accepted would come last, and is never reached: an acceptance is not recorded without
-- the day of the delivery it answers. Null while it is not done, and when no day is recorded.
create or replace function app.milestone_done_day(p_task uuid) returns date
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(app.milestone_delivered_day(t.id), t.actual_finish_on)
  from public.plan_task t where t.id = p_task and (t.status = 'done' or app.milestone_met(t.id))
$$;

-- The day a benefit measured from a milestone starts (migration 0111's order, which E164 leaves alone): the day the
-- plan recorded the milestone as done, else the day it was accepted, else delivered. Internal, as above.
create function app.benefit_measured_from(p_task uuid) returns date
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(t.actual_finish_on,
    case when t.status = 'done' or app.milestone_met(t.id) then (select coalesce(a.accepted_on, a.delivered_on) from public.acceptance a where a.task_id = t.id) end)
  from public.plan_task t where t.id = p_task
$$;
revoke all on function app.benefit_measured_from(uuid) from public;

create or replace function app.benefit_start_day(p_project uuid, p_fields jsonb) returns date
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select case
    when p_fields->'measureFrom' ? 'date' then
      case when (p_fields->'measureFrom'->>'date')::date <= app.project_day(p_project) then (p_fields->'measureFrom'->>'date')::date end
    else (select d.on_day from public.plan_task t
          cross join lateral (select app.benefit_measured_from(t.id) as on_day) d
          where t.project_id = p_project and d.on_day <= app.project_day(p_project)
            and t.id = coalesce((p_fields->'measureFrom'->>'milestone')::uuid, app.benefit_key_milestone(p_project)))
  end
$$;

-- The accepted milestones, for whoever reads the plan: nothing of the acceptance but that it is recorded.
create function app.accepted_milestones(p_project uuid) returns table (task_id uuid)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select t.id from public.plan_task t
  where t.project_id = p_project and t.org_id = app.org_id() and app.sees_plan(p_project) and t.owed_to_party_id is not null and app.milestone_met(t.id)
  order by t.id
$$;
revoke all on function app.accepted_milestones(uuid) from public;
grant execute on function app.accepted_milestones(uuid) to almodeer_app;

-- The milestones delivered and waiting for their party, each with its day and whom it waits for, for whoever reads the
-- plan: nothing else of the acceptance. The managers read the rest where they manage it.
create function app.delivered_milestones(p_project uuid) returns table (task_id uuid, delivered_on date, delivered_to text)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select t.id, d.on_day, app.milestone_owed_to(t.id) from public.plan_task t
  cross join lateral (select app.milestone_waiting_since(t.id) as on_day) d
  where t.project_id = p_project and t.org_id = app.org_id() and app.sees_plan(p_project) and d.on_day is not null
    -- Only what holds a delivery can be delivered: every page that shows the plan asks this.
    and t.id in (select a.task_id from public.acceptance a where a.project_id = p_project
                 union all select r.milestone_id from public.release r where r.project_id = p_project and r.delivered_on is not null)
  order by t.id
$$;
revoke all on function app.delivered_milestones(uuid) from public;
grant execute on function app.delivered_milestones(uuid) to almodeer_app;

-- The pieces of a representative's own page that are delivered and wait, so that none is called late there. The day,
-- and the day the review ends, are given for a delivery the reader's own party was asked to answer in the app, as
-- `app.my_party_acceptances` gives them (migration 0013); of any other, null: a manager has not told them of it.
create function app.my_party_delivered(p_project uuid) returns table (task_id uuid, delivered_on date, review_due date)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select m.task_id, a.delivered_on, a.review_due
  from app.my_party_commitments(p_project) m
  left join app.my_party_acceptances(p_project) a on a.task_id = m.task_id and a.status = 'delivered'
  where app.milestone_waiting_since(m.task_id) is not null
  order by m.task_id
$$;
revoke all on function app.my_party_delivered(uuid) from public;
grant execute on function app.my_party_delivered(uuid) to almodeer_app;

-- The day each finished piece of a representative's own page was done, by the rule above; null for "done" with no
-- day. No piece that is not on the page, and none open.
create function app.my_party_done_days(p_project uuid) returns table (task_id uuid, done_on date)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select m.task_id, app.milestone_done_day(m.task_id)
  from app.my_party_commitments(p_project) m where m.status = 'done'
  order by m.task_id
$$;
revoke all on function app.my_party_done_days(uuid) from public;
grant execute on function app.my_party_done_days(uuid) to almodeer_app;

-- Whether the milestone on the contract's finish date is done, and the day; and while it is delivered and waits for
-- its party, the day it was delivered and whom it waits for, which a representative reads as `app.my_party_delivered`
-- gives it. For whoever reads the plan or leads the organisation, and for a representative when that milestone is on
-- their own page; nothing for anyone else, who then reads nothing of it: a representative whose page does not hold it,
-- and one who was not told yet that it was delivered, so that no page counts days past its date.
create function app.key_date_done(p_project uuid) returns table (done boolean, done_on date, delivered_on date, delivered_to text)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select t.status = 'done' or app.milestone_met(t.id), app.milestone_done_day(t.id), w.on_day,
    case when w.on_day is not null then app.milestone_owed_to(t.id) end
  from public.plan_task t
  cross join lateral (
    select case when app.sees_plan(p_project) or app.leads_organisation() then app.milestone_waiting_since(t.id)
                else (select d.delivered_on from app.my_party_delivered(p_project) d where d.task_id = t.id) end as on_day) w
  where t.id = app.benefit_key_milestone(p_project) and t.org_id = app.org_id() and app.can_see_project(p_project)
    and (app.sees_plan(p_project) or app.leads_organisation()
         or (t.id in (select m.task_id from app.my_party_commitments(p_project) m) and (w.on_day is not null or app.milestone_waiting_since(t.id) is null)))
$$;
revoke all on function app.key_date_done(uuid) from public;
grant execute on function app.key_date_done(uuid) to almodeer_app;

-- The asks for word that reach the caller (migration 0104), as before but for one line: nobody is asked for word of
-- what they have delivered while it waits for its party.
create or replace function app.my_word_requests(p_project uuid)
returns table (answer_id uuid, line_key text, task_id uuid, asked_by text, asked_on date)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select n.id, n.line_key, split_part(n.line_key, ':', 2)::uuid, u.name, n.answered_on
  from public.not_heard_answer n
  join public.person me on me.project_id = n.project_id and me.user_id = app.user_id() and me.id = any (n.asked_person_ids)
  join public.app_user u on u.id = n.answered_by
  where n.project_id = p_project and n.org_id = app.org_id() and app.can_see_project(p_project)
    and n.answer = 'asked' and n.line_key like 'commitment:%' and n.quiet_until >= app.project_day(p_project)
    and app.milestone_waiting_since(split_part(n.line_key, ':', 2)::uuid) is null
    and not exists (select 1 from public.commitment_checkin c
                    where c.task_id = split_part(n.line_key, ':', 2)::uuid and c.person_id = me.id and c.created_at >= n.answered_at)
  order by n.answered_at
$$;

-- What the status rule reads (migrations 0038 and 0045), as before but for one line: a milestone accepted, or delivered
-- and waiting for its party, is no longer an unfinished commitment that its owner said is at risk.
create or replace function app.status_evidence_base(p uuid, p_day date) returns table (evidence jsonb, fingerprint text)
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
