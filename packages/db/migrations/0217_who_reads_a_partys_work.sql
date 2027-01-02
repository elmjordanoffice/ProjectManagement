-- What a client's or a vendor's side owes, is owed and answers is read by whoever represents it, and by nobody who only observes the
-- project from there (docs/prd.md section 3.2: an observer reads no promise and nobody's confidence).
--
-- `app.guest_party` says which party a guest comes from, whatever their role, because an auditor from outside sees only their own party
-- and ours. These two asked it alone, so an observer, or a sponsor, who is a guest of the client's or of a vendor's read that side's
-- work and check-ins in the database. The server gave them none of it, and now the database holds to it by itself.

alter policy commitment_checkin_select on commitment_checkin using (
  org_id = app.org_id()
  and ((app.sees_plan(project_id) and app.project_role(project_id) is distinct from 'sponsor')
       or app.is_me(person_id)
       or (app.project_role(project_id) in ('client_rep', 'vendor_rep') and app.in_my_party(person_id, project_id))));

-- As migration 0127 has it, for those who represent the party. Its links, its contract dates, its deliveries and its done days
-- (app.my_party_links, my_party_deadlines, my_party_delivered, my_party_done_days) are read through it.
create or replace function app.my_party_commitments(p_project uuid)
returns table (task_id uuid, name text, due date, percent smallint, status task_status, relation text, owners jsonb, waiting jsonb, team_waits boolean, version integer)
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  with me as (
    select app.guest_party(p_project) as party where app.can_see_project(p_project) and app.project_role(p_project) in ('client_rep', 'vendor_rep')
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
