-- Commitments (Phase 2): who waits on a commitment.
--
-- Someone waits on a commitment only while their own task that waits for it is still to do. The
-- party view a client or vendor representative reads ignored this in both directions. "Waiting on
-- it" listed the people on every task linked after a commitment, finished or not, so after a
-- start-to-start link it named someone whose task was already done. "What your people wait on"
-- listed the tasks before every task the party owes, finished or not, so once the party's own task
-- was done its predecessors were still shown as waited on. Both now count only unfinished tasks,
-- the same rule as packages/domain (buildCommitments for who waits, whatMattersNow for what a
-- person waits on). Everything else is as in 0006.

create or replace function app.my_party_commitments(p_project uuid)
returns table (task_id uuid, name text, due date, percent smallint, status task_status, relation text, owners jsonb, waiting jsonb, version integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with me as (
    select app.guest_party(p_project) as party where app.can_see_project(p_project)
  ),
  leaf as (
    select t.* from public.plan_task t
    where t.project_id = p_project and t.org_id = app.org_id()
      and not exists (select 1 from public.plan_task c where c.parent_id = t.id)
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
  base as (
    select b.tasks from public.plan_baseline b where b.project_id = p_project order by b.saved_at desc limit 1
  )
  select l.id, l.name,
    coalesce(l.deadline, ((select tasks from base) -> l.id::text ->> 'finish')::date),
    l.percent_complete, l.status, c.relation,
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
    (select coalesce(jsonb_agg(distinct jsonb_build_object('personId', pe.id, 'name', pe.name)), '[]'::jsonb)
       from public.task_link k
       join public.plan_task s on s.id = k.successor_id
       join public.task_assignment a on a.task_id = k.successor_id
       join public.person pe on pe.id = a.person_id
       where k.predecessor_id = l.id and k.type in ('FS', 'SS') and s.status <> 'done'
         and pe.id not in (select a2.person_id from public.task_assignment a2 where a2.task_id = l.id)),
    l.version
  from chosen c join leaf l on l.id = c.id
  where (select party from me) is not null
  order by 3 nulls last, l.name
$$;
