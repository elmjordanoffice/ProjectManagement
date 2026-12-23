-- Step 3c: "Since you last looked" gives anyone but the managers a register entry's changes only from
-- its confirming on (docs/architecture.md section 3.9). Migration 0026 checked only that the entry is
-- confirmed now, so a draft risk reworded before it was confirmed reached a team member named in it,
-- and the sponsor, as a "risk changed" line dated while it was still a draft, which only the managers
-- read. An entry's audit rows hold the state it was in after each change, so a non-manager now gets
-- only the rows recorded while it was confirmed, at or after the moment it was last confirmed: its
-- confirming (said as "added") and what changed since. The managers still get every row.

-- What changed in a project's audit trail after a moment, for "Since you last looked", each line only
-- when the reader may read its subject under that subject's own rule (docs/reports-and-sponsor.md
-- section 13):
--   tasks:      a task's own changes and its links, as app.task_history shows them: to whoever sees
--               the plan, with who made the change and the fields it changed; to a client or vendor
--               representative, only their own side's commitments whose dates changed, with no name;
--   entries:    a register entry's changes, to whoever reads the entry under the register's policy,
--               and for anyone but the managers only from its confirming on: events recorded while
--               it was confirmed, no earlier than the moment it was last confirmed;
--   budget:     costs and budget lines as two totals, how many changes and when the last was made, to
--               the readers of app.budget_summary only.
-- At most 30 days back and 200 lines, newest first; `total` is how many lines there were in all.
create or replace function app.changes_since(p uuid, p_since timestamptz)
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
        and e.details->>'state' = 'confirmed' and e.at >= x.confirmed_at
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
