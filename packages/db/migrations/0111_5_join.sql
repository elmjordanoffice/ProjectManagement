-- Phase 5's join (docs/closure-and-portfolio.md sections 4.7, 4.8, 6.3, 6.6, 10.4 and 17; decisions E113 to E115,
-- E126 and E130): what reads across the three parts, now that the closure pack (0108), benefits after go-live
-- (0109) and the portfolio (0110) are built.
--
-- - The portfolio's figures gain the closure keys: closure work done of the items that apply (Closing's
--   readiness, whose Handover item is met from 5a's packs, E115), and the packs sent, answered and accepted.
--   The fixed list `app.portfolio_figure_keys()` is replaced, so the check still admits nothing but these
--   keys, each a whole number of 0 or more.
-- - `app.portfolio_benefits()`: each project's confirmed benefits counted by state, archived projects included,
--   for the organisation's owners, admins and portfolio leads (E130). The rules of each state are those of
--   packages/domain/src/benefits.ts (`benefitState`), and packages/db/test/benefits.test.ts holds the two equal.
--   It returns counts per project: no benefit's title, value, owner or date.
-- - When measuring starts is worked out once: `app.benefit_key_milestone`, `app.milestone_done_day` and
--   `app.benefit_start_day` hold the rule of migration 0109 without asking who reads, for the definer functions
--   that count; 0109's `app.benefit_start_milestone`, `app.milestone_done_on` and `app.benefit_started_on` call
--   them for those who read the plan, as before. A milestone's done day is its recorded evidence (its actual
--   finish, else its acceptance's day, else its delivery's), as the review of Phase 5 (finding 4) fixed 0109.
-- - "Since you last looked" gains the party's answer to a closure pack (section 4.8), for the managers and, when
--   the pack was shared with them, the sponsor: `app.changes_since` reads it from the audit trail as the others.
-- - A project's identity colour is kept with the project (docs/design-system.md section 3.5), so it is the same
--   wherever the project shows and to everyone, and distinct within the organisation: Phase 5's screen review
--   found two of the demo's three projects sharing one colour in the portfolio, where a hash of the id chose it.

-- ---------------------------------------------------------------------------------------------
-- The portfolio's figures: the closure keys.

-- The keys a project's figures may hold (migration 0110), with the closure keys: closure work done and the
-- items of it that apply, and the closure packs sent, answered and accepted (or signed).
create or replace function app.portfolio_figure_keys() returns text[]
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select array[
    'commitmentsOpen', 'commitmentsDone', 'commitmentsOverdue', 'commitmentsLandLate', 'commitmentsBehind',
    'risksOpen', 'risksNeedAttention', 'risksPastReview', 'issuesOpen', 'issuesPastReview',
    'assumptionsOpen', 'assumptionsPastVerify', 'dependenciesOpen', 'dependenciesPastNeeded', 'lessonsConfirmed', 'entriesConfirmed',
    'decisionsOpen', 'decisionsPastDecideBy', 'readyNow', 'readyTotal',
    'budgetSpentMinor', 'budgetWorkDoneMinor', 'budgetForecastMinor',
    'closureDone', 'closureTotal', 'packsSent', 'packsAnswered', 'packsAccepted']
$$;

-- ---------------------------------------------------------------------------------------------
-- When measuring starts, worked out once.

-- The milestone measuring starts from when a benefit names none (migration 0109): the key date's, the milestone
-- due on the project's finish date (go-live), the last of them in the Schedule's order. Internal: it does not
-- ask who reads, so only the functions below call it.
create function app.benefit_key_milestone(p_project uuid) returns uuid
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select t.id from public.plan_task t join public.project pr on pr.id = t.project_id
  where t.project_id = p_project and t.duration = 0 and t.kind = 'task' and pr.finishes_on is not null and t.deadline = pr.finishes_on
  order by t.position desc, t.id desc limit 1
$$;

-- The day a milestone was done, by recorded evidence alone (migration 0109's `app.milestone_done_on`, as the
-- review of Phase 5 fixed it): its actual finish in the progress history; for one done before that history
-- began, the day its acceptance was recorded, or counted, else the day it was delivered. Null while none is
-- recorded: a day is never made up. Internal, as above.
create function app.milestone_done_day(p_task uuid) returns date
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(t.actual_finish_on,
    case when t.status = 'done' then (
      select coalesce(case when a.status in ('accepted', 'deemed') then coalesce(a.accepted_on, a.deemed_on) end, a.delivered_on)
      from public.acceptance a where a.task_id = t.id) end)
  from public.plan_task t where t.id = p_task
$$;

-- 0109's, for whoever reads the Schedule, now through the rule above.
create or replace function app.milestone_done_on(p_task uuid) returns date
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select app.milestone_done_day(t.id) from public.plan_task t where t.id = p_task and t.org_id = app.org_id() and app.sees_plan(t.project_id)
$$;

-- The day measuring started, by the project's today: the milestone's done day once it is done, by the evidence
-- above, or the measure's own date once it has come; null before. Internal, as above.
create function app.benefit_start_day(p_project uuid, p_fields jsonb) returns date
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select case
    when p_fields->'measureFrom' ? 'date' then
      case when (p_fields->'measureFrom'->>'date')::date <= app.project_day(p_project) then (p_fields->'measureFrom'->>'date')::date end
    else (select d.on_day from public.plan_task t
          cross join lateral (select app.milestone_done_day(t.id) as on_day) d
          where t.project_id = p_project and d.on_day <= app.project_day(p_project)
            and t.id = coalesce((p_fields->'measureFrom'->>'milestone')::uuid, app.benefit_key_milestone(p_project)))
  end
$$;

-- Migration 0109's two, for those who read the plan, now through the rule above.
create or replace function app.benefit_start_milestone(p_project uuid) returns uuid
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select app.benefit_key_milestone(p_project) where app.sees_plan(p_project)
$$;

create or replace function app.benefit_started_on(p_project uuid, p_fields jsonb) returns date
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select app.benefit_start_day(p_project, p_fields) where app.sees_plan(p_project)
$$;

revoke execute on function app.benefit_key_milestone(uuid), app.milestone_done_day(uuid), app.benefit_start_day(uuid, jsonb) from public;

-- ---------------------------------------------------------------------------------------------
-- Benefits across the organisation (section 6.6; E130).

-- Each project's confirmed benefits counted by state, active and archived projects alike, for the organisation's
-- owners, admins and portfolio leads; nothing for anyone else. A state is read as packages/domain/src/benefits.ts
-- reads it (`benefitState`, from the facts `readBenefits` gives it), on each project's own today:
-- - the newest verdict, when it is realised, not realised or no longer measured ("measure again" hands the
--   state back to the values);
-- - not measured yet, until how often it is measured is set and measuring has started;
-- - no value yet, with no value since measuring started;
-- - met its target, when the latest value reaches the target by which way is better;
-- - missed its target date, once its target date has passed with it not met;
-- - too early to say, with fewer than three values since measuring started;
-- - short of its target otherwise.
-- The values that count are those not withdrawn and not corrected by a value that is not withdrawn, one per
-- period, the latest recorded. Only counts leave: no title, value, owner, date or person.
create function app.portfolio_benefits() returns table (project_id uuid, state text, benefits integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with b as (
    select e.project_id, e.id,
      app.project_day(e.project_id) as today,
      case when e.fields->>'every' in ('month', 'quarter', 'recorded') then app.benefit_start_day(e.project_id, e.fields) end as started,
      case when e.fields->>'better' in ('up', 'down') then e.fields->>'better' end as better,
      case when jsonb_typeof(e.fields->'targetValue') = 'number' then (e.fields->>'targetValue')::numeric end as target,
      case when jsonb_typeof(e.fields->'targetDate') = 'string' then e.fields->>'targetDate' end as target_date,
      (select d.verdict from public.benefit_verdict d where d.benefit_id = e.id order by d.at desc, d.id desc limit 1) as verdict
    from public.register_entry e join public.project pr on pr.id = e.project_id
    where app.leads_organisation() and pr.org_id = app.org_id() and e.org_id = app.org_id()
      and e.kind = 'benefit' and e.state = 'confirmed'),
  -- The values since measuring started that count, one per period (the latest recorded), and the newest of them.
  measured as (
    select b.id, count(x.for_on)::integer as n, (array_agg(x.value order by x.for_on desc))[1] as latest
    from b left join lateral (
      select distinct on (v.for_on) v.for_on, v.value from public.benefit_value v
      where v.benefit_id = b.id and v.kind = 'value' and v.for_on >= b.started and v.withdrawn_at is null
        and not exists (select 1 from public.benefit_value c where c.replaces_id = v.id and c.withdrawn_at is null)
      order by v.for_on, v.recorded_at desc, v.id desc) x on true
    group by b.id),
  states as (
    select b.project_id,
      case
        when b.verdict in ('realised', 'not_realised', 'stopped') then b.verdict
        when b.started is null then 'not_started'
        when m.n = 0 then 'no_value'
        when b.better is not null and b.target is not null
             and (case b.better when 'down' then m.latest <= b.target else m.latest >= b.target end) then 'met'
        when b.target_date is not null and b.target_date collate "C" < to_char(b.today, 'YYYY-MM-DD') collate "C" then 'missed'
        when m.n < 3 then 'too_early'
        else 'short'
      end as state
    from b join measured m on m.id = b.id)
  select s.project_id, s.state, count(*)::integer
  from states s
  group by s.project_id, s.state
  order by s.project_id, array_position(array['realised', 'met', 'short', 'missed', 'too_early', 'no_value', 'not_realised', 'stopped', 'not_started'], s.state)
$$;

revoke execute on function app.portfolio_benefits() from public;
grant execute on function app.portfolio_benefits() to almodeer_app;

-- ---------------------------------------------------------------------------------------------
-- "Since you last looked": the party's answer to a closure pack (section 4.8).

-- Migration 0109's function with one more kind of line: a closure pack answered, in the app by the party or
-- recorded from paper by the project manager, read from the audit trail, for the managers and for the sponsor
-- when the pack was shared with them (app.shared_outgoing). Its `fields` hold how it was answered: accepted or
-- returned in the app, signed or returned on paper.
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
    where (e.action = 'release.deliver' or e.action in ('acceptance.answer', 'acceptance.record', 'acceptance.deem'))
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

-- ---------------------------------------------------------------------------------------------
-- A project's identity colour (docs/design-system.md section 3.5): one of the six identity colours, by its
-- place in that list, kept with the project. Each project made takes the colour fewest of the organisation's
-- projects hold, the first of them on a tie, so an organisation's first six projects never share one and a
-- project keeps its colour whatever is made, archived or deleted after it. It says nothing about the project
-- but which dot to draw.
alter table project add column identity smallint not null default 0 check (identity between 0 and 5);

create function app.project_identity() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  new.identity := (
    select c.n from generate_series(0, 5) c(n)
    order by (select count(*) from public.project p where p.org_id = new.org_id and p.identity = c.n), c.n
    limit 1);
  return new;
end $$;
revoke execute on function app.project_identity() from public;
create trigger project_identity before insert on project for each row execute function app.project_identity();

-- The projects already made take their colours in the order they were made, an archived one too (the guard's
-- grant lets this one write through, as archiving's own functions do).
insert into archive_write_grant (txid) values (txid_current()) on conflict do nothing;
update project p set identity = x.n
from (select id, ((row_number() over (partition by org_id order by created_at, id)) - 1) % 6 as n from project) x
where x.id = p.id and p.identity <> x.n;
delete from archive_write_grant where txid = txid_current();
