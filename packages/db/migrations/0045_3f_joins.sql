-- Step 3f-a, fifth part: how agile work joins the rest (docs/delivery-and-agile.md sections 17, 18, 20
-- and 21; docs/architecture.md sections 3.14 and 4.1).
--   * The status evidence gains, for a project whose work runs in sprints, its sprints, releases,
--     phases that run in sprints, each backlog item's kind, sprint, release, estimate and status, and the
--     releases' planned dates in the latest baseline: no name and no person, in a fixed order. A project
--     in Step by step gets exactly the evidence it got before, so its fingerprint and its rule's version
--     1 do not change. The rule's version 2 is the server's (packages/domain/src/status.ts).
--   * Readiness gains four counts on a project whose work runs in sprints.
--   * "Since you last looked" gains a sprint started or closed, an item accepted or returned, a release
--     delivered or accepted, the client's product owner's reorders and requests, items newly shared with
--     a party, and stuck items on the stand-up, each only to the readers section 17.6 names; the status's
--     changes name the rule's version.
--   * Reports learn the blocks `sprints`, `releases` and `velocity`. A client report holds only items
--     shared with its party and releases of milestones owed to it, and its velocity, a release's forecast
--     or a sprint's burndown only when included on purpose. Custom reports learn `items_done` and
--     `points_done`.
--   * Deputy's new task, `suggest_approach`, about the project.
--   * A baseline keeps each release's planned date.
--   * Deleting tasks keeps what the agile records hold of them, so putting them back restores it.
--   * The audit trail and live updates learn the new tables.

-- A baseline keeps each release's planned date as the release rows give it when it is saved (section
-- 17.1), whatever the writer passes.
alter table plan_baseline add column releases jsonb not null default '{}' check (jsonb_typeof(releases) = 'object');
create function app.baseline_releases() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  new.releases := coalesce((select jsonb_object_agg(r.id, r.planned_on order by r.number) from public.release r
                            where r.project_id = new.project_id and r.planned_on is not null), '{}');
  return new;
end $$;
create trigger plan_baseline_releases before insert on plan_baseline for each row execute function app.baseline_releases();

-- The agile part of the status evidence, for a project whose work runs in sprints; null otherwise. Not
-- for the app: app.status_evidence reads it.
create function app.agile_evidence(p uuid) returns jsonb
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select jsonb_build_object(
    'cadence', s.cadence, 'sprintWeeks', s.sprint_weeks, 'estimates', s.estimates,
    'sprints', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'number', x.number, 'phaseId', x.phase_id, 'startsOn', x.starts_on,
                  'endsOn', x.ends_on, 'state', x.state, 'startedOn', x.started_on, 'closedOn', x.closed_on, 'plannedItems', x.planned_items,
                  'plannedPoints', x.planned_points, 'plannedUnestimated', x.planned_unestimated, 'doneItems', x.done_items,
                  'donePoints', x.done_points, 'doneUnestimated', x.done_unestimated) order by x.number), '[]')
                from public.sprint x where x.project_id = p),
    'releases', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'number', r.number, 'milestoneId', r.milestone_id,
                   'plannedOn', r.planned_on, 'deliveredOn', r.delivered_on) order by r.number), '[]')
                 from public.release r where r.project_id = p),
    'phases', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'plannedSprints', t.planned_sprints) order by t.id), '[]')
               from public.plan_task t where t.project_id = p and t.in_sprints),
    'items', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'kind', t.kind, 'inBacklog', t.backlog_rank is not null, 'sprintId', t.sprint_id,
                'releaseId', t.release_id, 'estimate', t.estimate, 'status', t.status) order by t.id), '[]')
              from public.plan_task t where t.project_id = p and (t.kind <> 'task' or t.backlog_rank is not null)),
    'baselineReleases', (select b.releases from public.plan_baseline b where b.project_id = p order by b.saved_at desc, b.id desc limit 1))
  from public.agile_setup s where s.project_id = p
$$;

-- The status evidence (migration 0038), with the agile part for a project whose work runs in sprints.
-- A project in Step by step gets the evidence it got before, with the same fingerprint.
alter function app.status_evidence(uuid, date) rename to status_evidence_base;
revoke execute on function app.status_evidence_base(uuid, date) from almodeer_app;

create function app.status_evidence(p uuid, p_day date) returns table (evidence jsonb, fingerprint text)
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v jsonb;
  a jsonb;
begin
  select b.evidence into v from app.status_evidence_base(p, p_day) b;
  if v is null then return; end if;
  a := app.agile_evidence(p);
  if a is not null then v := v || jsonb_build_object('agile', a); end if;
  return query select v, encode(sha256(convert_to(v::text, 'UTF8')), 'hex');
end $$;

-- Readiness (migration 0023), with four counts on a project whose work runs in sprints (section 17.7):
-- whether a product owner is named, the lines of the definition of done, the first release's items and
-- those with no estimate (and whether the team counts items), and the closed sprints with no review or
-- no retrospective. A project in Step by step gets what it got before.
alter function app.readiness_evidence(uuid, date) rename to readiness_evidence_base;
revoke execute on function app.readiness_evidence_base(uuid, date) from almodeer_app;

create function app.readiness_evidence(p uuid, p_today date default null) returns jsonb
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with b as (select app.readiness_evidence_base(p, p_today) as e),
  first_release as (select r.id from public.release r where r.project_id = p order by r.number limit 1)
  select case
    when b.e is null or not exists (select 1 from public.agile_setup s where s.project_id = p) then b.e
    else b.e || jsonb_build_object('agile', (
      select jsonb_build_object(
        'productOwnerNamed', s.product_owner_id is not null,
        'definitionOfDoneLines', jsonb_array_length(s.definition_of_done),
        'countsItems', s.estimates = 'items',
        'releases', (select count(*) from public.release r where r.project_id = p),
        'firstReleaseItems', (select count(*) from public.plan_task t where t.release_id = (select id from first_release) and t.backlog_rank is not null),
        'firstReleaseUnestimated', (select count(*) from public.plan_task t
                                    where t.release_id = (select id from first_release) and t.backlog_rank is not null and t.estimate is null),
        'closedSprints', (select count(*) from public.sprint x where x.project_id = p and x.state = 'closed'),
        'closedSprintsUnrecorded', (select count(*) from public.sprint x
                                    where x.project_id = p and x.state = 'closed'
                                      and (not exists (select 1 from public.sprint_review v where v.sprint_id = x.id)
                                           or not exists (select 1 from public.retrospective o where o.sprint_id = x.id))))
      from public.agile_setup s where s.project_id = p))
  end
  from b
$$;

-- What changed in a project after a moment, for "Since you last looked" (migration 0036), each line only
-- when the reader may read its subject under that subject's own rule (docs/reports-and-sponsor.md
-- section 13; docs/delivery-and-agile.md section 17.6):
--   tasks, entries, budget:   as before;
--   sprints:                  a sprint started or closed, to those who read the plan and to the product
--                             owner, with who did it for those who read the plan;
--   item answers:             an item accepted or returned (action `item_acceptance.*`, subject the item),
--                             to the managers, the team lead, the product owner, the item's owners, and
--                             a client or vendor representative for an item shared with their party;
--   releases:                 a release delivered, or the delivery of its milestone answered, to the
--                             managers and the sponsor;
--   the client's asks:        the client's product owner's reorders of the shared items (`events` how
--                             many) and their requests, to the managers, with their name;
--   shares:                   an item, epic or release newly shared with a party (subject the item,
--                             epic or release; `fields` its kind), to that party's representatives;
--   stuck items:              a stand-up answer with stuck items (`events` how many), to the managers and
--                             the team lead.
-- At most 30 days back and 200 lines, newest first; `total` is how many lines there were in all.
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
  lines as (
    select * from task_lines union all select * from entry_lines union all select * from budget_lines union all select * from sprint_lines
    union all select * from answer_lines union all select * from release_lines union all select * from ask_lines union all select * from share_lines
    union all select * from stuck_lines)
  select l.*, (count(*) over ())::integer from lines l
  order by l.at desc, l.subject_id
  limit 200
$$;

-- The status's changes (migration 0040), naming the rule's version, so "Since you last looked" says
-- when how the status is set changed.
drop function app.status_changes(uuid, timestamptz);
create function app.status_changes(p uuid, p_since timestamptz)
returns table (snapshot_id uuid, status project_status, since_on date, updated_at timestamptz, likely_on date, earliest_on date, latest_on date,
  computed_on date, rule_version smallint)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select case when w.r <> 'leader' then x.id end, x.status, x.since_on, x.computed_at,
    case when w.r <> 'leader' then x.likely_on end,
    case when w.r <> 'leader' then x.earliest_on end,
    case when w.r <> 'leader' then x.latest_on end,
    x.computed_on, x.rule_version
  from public.status_snapshot x, (select app.status_reader(p) as r) w
  where x.project_id = p and x.org_id = app.org_id() and w.r is not null
    and x.computed_at > greatest(coalesce(p_since, '-infinity'::timestamptz), now() - interval '30 days')
  order by x.computed_at desc, x.id desc
  limit 200
$$;

-- The blocks a report may hold, with step 3f's three (section 17.5).
create or replace function app.report_block_keys() returns text[]
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select array['heading', 'summary', 'points', 'status', 'milestones', 'milestones_expected', 'stages', 'work', 'budget', 'risks', 'issues',
    'decisions', 'changes', 'we_owe', 'you_owe', 'deliveries', 'payments', 'final_payments', 'coming_up', 'needs_from_sponsor',
    'changed_since', 'milestone', 'follow_ups', 'handover', 'still_open', 'lessons', 'benefits', 'custom', 'sprints', 'releases', 'velocity']
$$;

-- How an audience gets a value of a saved custom report (migration 0039), with the counts of items and
-- points done: a count over the project's items takes in items not shared with a client, so a client
-- never gets one.
create or replace function app.custom_measure_rule(m text, a report_audience) returns text
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select case
    when m in ('tasks', 'tasks_late', 'working_days_late', 'work_done_days', 'commitments', 'commitments_overdue') then case a when 'client' then 'flagged' else 'in' end
    when m in ('milestones_due', 'milestones_missed') then 'in'
    when m in ('risks_open', 'risks_attention', 'risks_past_review', 'issues_open', 'decisions', 'decisions_overdue') then case a when 'sponsor' then 'in' else 'flagged' end
    when m in ('change_requests', 'client_requests', 'documents_sent') then case a when 'sponsor' then 'in' else 'never' end
    when m = 'deliveries' then case a when 'client' then 'never' else 'in' end
    when m in ('amount_requested', 'amount_paid', 'amount_overdue') then case a when 'client' then 'never' when 'team' then 'flagged' else 'in' end
    when m in ('budget', 'spent', 'work_done_value') then case a when 'client' then 'flagged' when 'team' then 'never' else 'in' end
    when m in ('items_done', 'points_done') then case a when 'client' then 'never' else 'in' end
    else 'never' end
$$;

-- A report's backlog items and releases, on approval (section 17.5). Its content lists the items it holds
-- (`items`, ids of backlog items of the project; unknownItem otherwise) and the releases (`releases`).
-- A report for a client holds only items shared with the party it is addressed to and releases of
-- milestones owed to that party (notForAudience), and holds the velocity block, a `releases` block with
-- its `forecast` (the likely date and the chart's forecast) or a `sprints` block with its `burndown` only
-- when that block is included on purpose (flaggedNotIncluded).
create function app.check_report_items() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  c jsonb := new.content;
  r public.report;
  v_items text[] := case when jsonb_typeof(c->'items') = 'array' then array(select jsonb_array_elements_text(c->'items')) else '{}' end;
  v_releases text[] := case when jsonb_typeof(c->'releases') = 'array' then array(select jsonb_array_elements_text(c->'releases')) else '{}' end;
  v_included text[] := app.included_on_purpose(new.content);
begin
  select * into r from public.report where outgoing_id = new.id;
  if (c ? 'items' and jsonb_typeof(c->'items') <> 'array') or (c ? 'releases' and jsonb_typeof(c->'releases') <> 'array')
     or exists (select 1 from unnest(v_items) i where i !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                  or not exists (select 1 from public.plan_task t where t.id = i::uuid and t.project_id = new.project_id and t.backlog_rank is not null))
     or exists (select 1 from unnest(v_releases) i where i !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                  or not exists (select 1 from public.release x where x.id = i::uuid and x.project_id = new.project_id)) then
    raise exception 'unknownItem' using errcode = '22023';
  end if;
  if r.audience <> 'client' then return new; end if;
  if exists (select 1 from unnest(v_items) i where i::uuid not in (select app.shared_task_ids(new.project_id, new.to_party_id)))
     or exists (select 1 from unnest(v_releases) i join public.release x on x.id = i::uuid
                left join public.plan_task m on m.id = x.milestone_id
                where m.owed_to_party_id is distinct from new.to_party_id) then
    raise exception 'notForAudience' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(case when jsonb_typeof(c->'blocks') = 'array' then c->'blocks' else '[]' end) b
    where ((b->>'key' = 'velocity')
           or (b->>'key' = 'releases' and coalesce(jsonb_typeof(b->'forecast'), 'null') <> 'null')
           or (b->>'key' = 'sprints' and coalesce(jsonb_typeof(b->'burndown'), 'null') <> 'null'))
      and (b->>'key') <> all (v_included)) then
    raise exception 'flaggedNotIncluded' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger outgoing_report_items_approval before update of status on outgoing
  for each row when (old.status = 'draft' and new.status = 'approved' and new.kind = 'report') execute function app.check_report_items();

-- Deputy suggests how the work runs (section 18): `suggest_approach`, about the project itself, with its
-- checked answer and, through an event on it, whether the project manager's choice matched it.
alter table assistant_action drop constraint assistant_action_task_check;
alter table assistant_action add constraint assistant_action_task_check check (task in ('read_documents', 'draft_plan', 'challenge_plan',
  'draft_kickoff', 'draft_progress', 'brief_topic', 'check_request', 'decision_options', 'draft_report', 'draft_minutes', 'draft_registers',
  'custom_report_query', 'suggest_approach'));
alter table assistant_action drop constraint assistant_action_3c;
alter table assistant_action add constraint assistant_action_3f check (
  task in ('read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff', 'draft_progress', 'brief_topic',
    'check_request', 'decision_options', 'draft_registers', 'draft_report', 'custom_report_query', 'suggest_approach')
  and subject_type in ('extraction_run', 'plan_run', 'kickoff_draft', 'progress_draft', 'meeting_brief', 'decision', 'project', 'outgoing')
  and (task not in ('check_request', 'decision_options') or subject_type = 'decision')
  and (task not in ('draft_registers', 'custom_report_query', 'suggest_approach') or (subject_type = 'project' and subject_id = project_id))
  and (task <> 'draft_report' or subject_type = 'outgoing')
  and (subject_type not in ('decision', 'project', 'outgoing')
       or task in ('check_request', 'decision_options', 'draft_registers', 'draft_report', 'custom_report_query', 'suggest_approach'))
  and (proposal is null or task in ('check_request', 'decision_options', 'draft_registers', 'draft_report', 'custom_report_query', 'suggest_approach')));

alter table job drop constraint job_kind_check;
alter table job add constraint job_kind_check check (kind in ('parse_document', 'read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff',
  'draft_progress', 'brief_topic', 'draft_registers', 'check_request', 'decision_options', 'prepare_report', 'draft_report', 'custom_report_query',
  'suggest_approach'));
-- One suggestion queued or running at a time for each project.
create unique index job_suggest_approach_idx on job (subject_id) where kind = 'suggest_approach' and status in ('queued', 'running');

-- Deleting tasks (migration 0021) keeps what the agile records hold of them: their history, the product
-- owner's answers, the shares of them, and what a feedback line, a retrospective note, a release or a
-- sprint pointed at; putting them back restores each, unless someone has since pointed it elsewhere.
alter function app.delete_tasks(uuid, jsonb) rename to delete_plan_rows;
revoke execute on function app.delete_plan_rows(uuid, jsonb) from almodeer_app;
alter function app.restore_tasks(uuid) rename to restore_plan_rows;
revoke execute on function app.restore_plan_rows(uuid) from almodeer_app;

create function app.delete_tasks(p_project uuid, p_tasks jsonb) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_all uuid[];
  v_saved jsonb;
  v_trash uuid;
begin
  with recursive under(id) as (
    select t.id from public.plan_task t
    where t.project_id = p_project and t.org_id = app.org_id()
      and t.id in (select (x->>'id')::uuid from jsonb_array_elements(case when jsonb_typeof(p_tasks) = 'array' then p_tasks else '[]' end) x)
    union
    select c.id from public.plan_task c join under u on c.parent_id = u.id)
  select coalesce(array_agg(id), '{}') into v_all from under;
  v_saved := jsonb_build_object(
    'item_state', (select coalesce(jsonb_agg(to_jsonb(s)), '[]') from public.item_state s where s.task_id = any (v_all)),
    'item_acceptance', (select coalesce(jsonb_agg(to_jsonb(a)), '[]') from public.item_acceptance a where a.task_id = any (v_all)),
    'backlog_share', (select coalesce(jsonb_agg(to_jsonb(b)), '[]') from public.backlog_share b where b.task_id = any (v_all)),
    'review_feedback', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'task_id', f.became_task_id)), '[]')
                        from public.review_feedback f where f.became_task_id = any (v_all)),
    'retro_note', (select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'task_id', n.became_task_id)), '[]')
                   from public.retro_note n where n.became_task_id = any (v_all)),
    'release', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'task_id', r.milestone_id)), '[]')
                from public.release r where r.milestone_id = any (v_all)),
    'sprint', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'task_id', x.phase_id)), '[]')
               from public.sprint x where x.phase_id = any (v_all)));
  v_trash := app.delete_plan_rows(p_project, p_tasks);
  update public.plan_trash set saved = saved || jsonb_build_object('agile', v_saved) where id = v_trash;
  return v_trash;
end $$;

create function app.restore_tasks(p_trash uuid) returns table (task_id uuid, version integer)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_agile jsonb;
begin
  select x.saved->'agile' into v_agile from public.plan_trash x where x.id = p_trash and x.org_id = app.org_id() and x.deleted_by = app.user_id();
  -- Rows come back parents first, as a backlog item's place under its epic or phase is checked when it is
  -- written, and without a column, sprint or release that has gone since.
  update public.plan_trash x set saved = jsonb_set(x.saved, '{plan_task}', coalesce((
    with recursive saved_rows as (select r from jsonb_array_elements(x.saved->'plan_task') r),
    depth(id, n) as (
      select (s.r->>'id')::uuid, 0 from saved_rows s
      where s.r->>'parent_id' is null or not exists (select 1 from saved_rows o where o.r->>'id' = s.r->>'parent_id')
      union all
      select (c.r->>'id')::uuid, d.n + 1 from depth d join saved_rows c on (c.r->>'parent_id')::uuid = d.id where d.n < 200)
    select jsonb_agg(s.r || jsonb_build_object(
        'board_column_id', case when exists (select 1 from public.board_column b where b.id = (s.r->>'board_column_id')::uuid) then s.r->'board_column_id' else 'null'::jsonb end,
        'sprint_id', case when exists (select 1 from public.sprint b where b.id = (s.r->>'sprint_id')::uuid) then s.r->'sprint_id' else 'null'::jsonb end,
        'release_id', case when exists (select 1 from public.release b where b.id = (s.r->>'release_id')::uuid) then s.r->'release_id' else 'null'::jsonb end)
      order by d.n)
    from saved_rows s join depth d on d.id = (s.r->>'id')::uuid), '[]'))
  where x.id = p_trash and x.org_id = app.org_id() and x.deleted_by = app.user_id();
  perform set_config('app.item_cause', 'restore', true);
  return query select r.task_id, r.version from app.restore_plan_rows(p_trash) r;
  if v_agile is null then
    perform set_config('app.item_cause', '', true);
    return;
  end if;
  insert into public.item_state
    select * from jsonb_populate_recordset(null::public.item_state, v_agile->'item_state') s
    where exists (select 1 from public.plan_task t where t.id = s.task_id)
    on conflict do nothing;
  insert into public.item_acceptance
    select (jsonb_populate_record(a, jsonb_build_object('review_id',
             case when exists (select 1 from public.sprint_review v where v.id = a.review_id) then a.review_id end))).*
    from jsonb_populate_recordset(null::public.item_acceptance, v_agile->'item_acceptance') a
    where exists (select 1 from public.plan_task t where t.id = a.task_id) and exists (select 1 from public.person pe where pe.id = a.product_owner_id)
    on conflict do nothing;
  insert into public.backlog_share
    select * from jsonb_populate_recordset(null::public.backlog_share, v_agile->'backlog_share') b
    where exists (select 1 from public.plan_task t where t.id = b.task_id) and exists (select 1 from public.party pa where pa.id = b.party_id)
      and (b.stopped_at is not null or not exists (select 1 from public.backlog_share o where o.party_id = b.party_id and o.task_id = b.task_id and o.stopped_at is null))
    on conflict do nothing;
  update public.review_feedback f set became_task_id = s.task_id
    from jsonb_to_recordset(v_agile->'review_feedback') as s(id uuid, task_id uuid)
    where f.id = s.id and f.became_task_id is null and f.became = 'item' and exists (select 1 from public.plan_task t where t.id = s.task_id);
  update public.retro_note n set became_task_id = s.task_id
    from jsonb_to_recordset(v_agile->'retro_note') as s(id uuid, task_id uuid)
    where n.id = s.id and n.became_task_id is null and n.became_entry_id is null and exists (select 1 from public.plan_task t where t.id = s.task_id);
  update public.release r set milestone_id = s.task_id
    from jsonb_to_recordset(v_agile->'release') as s(id uuid, task_id uuid)
    where r.id = s.id and r.milestone_id is null and exists (select 1 from public.plan_task t where t.id = s.task_id and t.duration = 0)
      and not exists (select 1 from public.release o where o.milestone_id = s.task_id);
  update public.sprint x set phase_id = s.task_id
    from jsonb_to_recordset(v_agile->'sprint') as s(id uuid, task_id uuid)
    where x.id = s.id and x.phase_id is null and exists (select 1 from public.plan_task t where t.id = s.task_id and t.in_sprints);
  perform set_config('app.item_cause', '', true);
end $$;

-- The plan's audit (migration 0006), learning a row's kind, sprint, release, estimate, column, acceptance
-- criteria and planned sprints, and, for a row a template's outline made, the template it came from.
create or replace function app.audit_plan() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  rec record;
  action text := tg_table_name || '.' || lower(tg_op);
  details jsonb := '{}';
  changed text[] := '{}';
begin
  if tg_op = 'DELETE' then rec := old; else rec := new; end if;
  if tg_table_name = 'plan_task' and tg_op = 'UPDATE' then
    if new.name is distinct from old.name then changed := array_append(changed, 'name'); end if;
    if new.duration is distinct from old.duration then changed := array_append(changed, 'duration'); end if;
    if new.mode is distinct from old.mode or new.manual_start is distinct from old.manual_start then changed := array_append(changed, 'dates'); end if;
    if new.constraint_type is distinct from old.constraint_type or new.constraint_date is distinct from old.constraint_date then changed := array_append(changed, 'constraint'); end if;
    if new.deadline is distinct from old.deadline then changed := array_append(changed, 'deadline'); end if;
    if new.percent_complete is distinct from old.percent_complete or new.status is distinct from old.status then changed := array_append(changed, 'progress'); end if;
    if new.parent_id is distinct from old.parent_id then changed := array_append(changed, 'outline');
    -- A change of position alone is recorded when the person moved this task (its version changes),
    -- not when it shifted because a task next to it was added or moved.
    elsif new.position is distinct from old.position and new.version <> old.version then changed := array_append(changed, 'order'); end if;
    if new.notes is distinct from old.notes then changed := array_append(changed, 'notes'); end if;
    if new.owed_to_party_id is distinct from old.owed_to_party_id then changed := array_append(changed, 'owed_to'); end if;
    if new.kind is distinct from old.kind then changed := array_append(changed, 'kind'); end if;
    if new.sprint_id is distinct from old.sprint_id then changed := array_append(changed, 'sprint'); end if;
    if new.release_id is distinct from old.release_id then changed := array_append(changed, 'release'); end if;
    if new.estimate is distinct from old.estimate then changed := array_append(changed, 'estimate'); end if;
    if new.board_column_id is distinct from old.board_column_id then changed := array_append(changed, 'column'); end if;
    if new.criteria is distinct from old.criteria then changed := array_append(changed, 'criteria'); end if;
    if (new.in_sprints, new.planned_sprints) is distinct from (old.in_sprints, old.planned_sprints) then changed := array_append(changed, 'sprints'); end if;
    if cardinality(changed) = 0 then return null; end if;
    details := jsonb_build_object('changed', to_jsonb(changed), 'percent', new.percent_complete, 'duration', new.duration);
  elsif tg_table_name = 'plan_task' and tg_op = 'INSERT' and nullif(current_setting('app.from_template', true), '') is not null then
    details := jsonb_build_object('template', current_setting('app.from_template', true));
  elsif tg_table_name = 'task_link' then
    details := jsonb_build_object('task', rec.successor_id, 'predecessor', rec.predecessor_id, 'type', rec.type, 'lag', rec.lag, 'unit', rec.lag_unit);
  elsif tg_table_name = 'task_assignment' then
    details := jsonb_build_object('task', rec.task_id, 'person', rec.person_id, 'allocation', rec.allocation);
  elsif tg_table_name = 'task_comment' then
    if tg_op = 'UPDATE' then return null; end if;
    details := jsonb_build_object('task', rec.task_id);
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), rec.org_id, rec.project_id, app.user_id(), action, tg_table_name, rec.id, details);
  return null;
end $$;

-- Audit of the step's tables: ids, states, kinds and versions only, never a goal, a line, a reason, a
-- stuck line or a name. A stand-up answer is recorded with its sprint and person and whether it was told,
-- not what it says.
create function app.audit_agile() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  rec record;
  action text;
  details jsonb := '{}';
  changed text[] := '{}';
  v_project uuid;
  v_subject uuid;
begin
  if tg_op = 'DELETE' then rec := old; else rec := new; end if;
  -- Answers and shares put back with deleted work were recorded when they were first given.
  if tg_table_name in ('item_acceptance', 'backlog_share') and current_setting('app.item_cause', true) = 'restore' then return null; end if;
  if tg_table_name = 'project_template' then
    if tg_op = 'UPDATE' and new.status is not distinct from old.status then return null; end if;
    insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
    values (app.uuidv7(), rec.org_id, null, app.user_id(), case when tg_op = 'INSERT' then 'project_template.save' else 'project_template.retire' end,
      'project_template', rec.id, jsonb_build_object('approach', rec.approach));
    return null;
  end if;
  v_project := rec.project_id;
  if tg_table_name = 'agile_setup' then
    v_subject := rec.project_id;
    action := 'agile_setup.' || case tg_op when 'INSERT' then 'add' when 'DELETE' then 'remove' else 'change' end;
    if tg_op = 'UPDATE' then
      if new.cadence is distinct from old.cadence then changed := array_append(changed, 'cadence'); end if;
      if new.sprint_weeks is distinct from old.sprint_weeks then changed := array_append(changed, 'sprintWeeks'); end if;
      if new.estimates is distinct from old.estimates then changed := array_append(changed, 'estimates'); end if;
      if new.client_part is distinct from old.client_part then changed := array_append(changed, 'clientPart'); end if;
      if new.product_owner_id is distinct from old.product_owner_id then changed := array_append(changed, 'productOwner'); end if;
      if new.team_lead_id is distinct from old.team_lead_id then changed := array_append(changed, 'teamLead'); end if;
      if new.definition_of_done is distinct from old.definition_of_done then changed := array_append(changed, 'definitionOfDone'); end if;
      if cardinality(changed) = 0 then return null; end if;
    end if;
    details := jsonb_build_object('changed', to_jsonb(changed), 'cadence', rec.cadence, 'client_part', rec.client_part);
  else
    v_subject := rec.id;
  end if;
  if tg_table_name = 'agile_setup' then
    null;
  elsif tg_table_name = 'board_column' then
    action := 'board_column.' || case tg_op when 'INSERT' then 'add' when 'DELETE' then 'remove' else 'change' end;
    if tg_op = 'UPDATE' and new.version = old.version then return null; end if;
    details := jsonb_build_object('category', rec.category, 'limit', rec.item_limit, 'position', rec.position);
  elsif tg_table_name = 'sprint' then
    if tg_op = 'INSERT' then action := 'sprint.plan';
    elsif tg_op = 'DELETE' then action := 'sprint.delete';
    elsif new.state is distinct from old.state then
      action := 'sprint.' || case new.state when 'active' then 'start' when 'closed' then 'close' else 'cancel' end;
    elsif new.version <> old.version then action := 'sprint.change';
    else return null;
    end if;
    details := jsonb_build_object('number', rec.number, 'state', rec.state);
  elsif tg_table_name = 'release' then
    if tg_op = 'INSERT' then action := 'release.add';
    elsif tg_op = 'DELETE' then action := 'release.delete';
    elsif new.delivered_at is not null and old.delivered_at is null then action := 'release.deliver';
    elsif new.version <> old.version then action := 'release.change';
    else return null;
    end if;
    details := jsonb_build_object('number', rec.number, 'milestone', rec.milestone_id);
  elsif tg_table_name = 'item_acceptance' then
    action := 'item_acceptance.' || rec.outcome;
    details := jsonb_build_object('task', rec.task_id, 'evidence', rec.evidence);
  elsif tg_table_name = 'backlog_share' then
    if tg_op = 'INSERT' then action := 'backlog_share.share';
    elsif new.stopped_at is not null and old.stopped_at is null then action := 'backlog_share.stop';
    else return null;
    end if;
    details := jsonb_strip_nulls(jsonb_build_object('party', rec.party_id, 'subject', rec.subject, 'task', rec.task_id, 'release', rec.release_id));
  elsif tg_table_name = 'standup_answer' then
    action := 'standup_answer.answer';
    details := jsonb_build_object('sprint', rec.sprint_id, 'person', rec.person_id, 'as_told', rec.as_told);
  elsif tg_table_name in ('sprint_review', 'retrospective') then
    if tg_op = 'UPDATE' and new.version = old.version then return null; end if;
    action := tg_table_name || case tg_op when 'INSERT' then '.record' else '.change' end;
    details := jsonb_build_object('sprint', rec.sprint_id);
  elsif tg_table_name = 'review_feedback' then
    action := 'review_feedback.' || case tg_op when 'INSERT' then 'add' when 'DELETE' then 'remove' else 'became' end;
    details := jsonb_build_object('review', rec.review_id, 'became', rec.became);
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), rec.org_id, v_project, app.user_id(), action, tg_table_name, v_subject, details);
  return null;
end $$;

create trigger project_template_audit after insert or update on project_template for each row execute function app.audit_agile();
create trigger agile_setup_audit after insert or update or delete on agile_setup for each row execute function app.audit_agile();
create trigger board_column_audit after insert or update or delete on board_column for each row execute function app.audit_agile();
create trigger sprint_audit after insert or update or delete on sprint for each row execute function app.audit_agile();
create trigger release_audit after insert or update or delete on release for each row execute function app.audit_agile();
create trigger item_acceptance_audit after insert on item_acceptance for each row execute function app.audit_agile();
create trigger backlog_share_audit after insert or update on backlog_share for each row execute function app.audit_agile();
create trigger standup_answer_audit after insert or update on standup_answer for each row execute function app.audit_agile();
create trigger sprint_review_audit after insert or update on sprint_review for each row execute function app.audit_agile();
create trigger review_feedback_audit after insert or update or delete on review_feedback for each row execute function app.audit_agile();
create trigger retrospective_audit after insert or update on retrospective for each row execute function app.audit_agile();

-- Live updates: a screen showing any of these fetches again. Ids only.
create trigger agile_setup_notify after insert or update or delete on agile_setup for each row execute function app.notify_plan();
create trigger board_column_notify after insert or update or delete on board_column for each row execute function app.notify_plan();
create trigger sprint_notify after insert or update or delete on sprint for each row execute function app.notify_plan();
create trigger release_notify after insert or update or delete on release for each row execute function app.notify_plan();
create trigger item_acceptance_notify after insert on item_acceptance for each row execute function app.notify_plan();
create trigger backlog_share_notify after insert or update on backlog_share for each row execute function app.notify_plan();
create trigger standup_answer_notify after insert or update on standup_answer for each row execute function app.notify_plan();
create trigger sprint_review_notify after insert or update on sprint_review for each row execute function app.notify_plan();
create trigger review_feedback_notify after insert or update or delete on review_feedback for each row execute function app.notify_plan();
create trigger retrospective_notify after insert or update on retrospective for each row execute function app.notify_plan();
create trigger retro_note_notify after insert or update or delete on retro_note for each row execute function app.notify_plan();

-- Privileges.
revoke execute on all functions in schema app from public;
grant execute on function
  app.status_evidence(uuid, date),
  app.readiness_evidence(uuid, date),
  app.changes_since(uuid, timestamptz),
  app.status_changes(uuid, timestamptz),
  app.report_block_keys(),
  app.delete_tasks(uuid, jsonb),
  app.restore_tasks(uuid)
  to almodeer_app;
