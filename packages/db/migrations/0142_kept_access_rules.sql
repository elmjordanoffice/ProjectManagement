-- The rules every row is asked, worked out with a plan the connection keeps (docs/architecture.md section 3.18.1).
--
-- Whether the reader is in the organisation, which role they hold on the project, and whether they see its plan
-- or manage it are asked by the row level rules of the plan, its links, its assignments and most other tables,
-- once for each row. Written in SQL these functions were prepared afresh at every call, and `app.sees_plan`
-- asked the same three questions twice through the two it was made of: about 0.28 ms a row, so 120 ms to read
-- the 408 tasks of one plan, and the same again for its links and for its assignments. In PL/pgSQL the plan is
-- kept, and the two rules ask each question once: about 0.03 ms a row.
--
-- The answers are the same (packages/db/test/access-rules.test.ts asks both ways for everyone and every
-- project): a role on a project is held only by a member of the project's organisation, so a reader with one
-- sees the project, and `app.can_see_project` had nothing to add but that the project is this organisation's.
--
-- The rules asked once for each person, party, document or milestone are kept the same way, word for word.
-- Who the reader is --------------------------------------------------------------------------------------

create or replace function app.org_role() returns org_role
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v org_role;
begin
  select m.role into v from public.membership m where m.org_id = app.org_id() and m.user_id = app.user_id();
  return v;
end $$;

create or replace function app.project_role(p uuid) returns project_role
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v project_role;
begin
  select pm.role into v
  from public.project_member pm
  join public.membership m on m.org_id = pm.org_id and m.user_id = pm.user_id
  where pm.project_id = p and pm.user_id = app.user_id() and pm.org_id = app.org_id() and pm.access_ended_at is null;
  return v;
end $$;

create or replace function app.can_see_project(p uuid) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  return coalesce(
    exists (select 1 from public.project pr where pr.id = p and pr.org_id = app.org_id())
    and (app.org_role() in ('owner', 'admin', 'portfolio_lead') or app.project_role(p) is not null),
    false);
end $$;

create or replace function app.manages_project(p uuid) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  return coalesce(
    app.project_role(p) in ('manager', 'co_manager')
    and exists (select 1 from public.project pr where pr.id = p and pr.org_id = app.org_id()),
    false);
end $$;

create or replace function app.sees_plan(p uuid) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  return coalesce(
    app.project_role(p) in ('manager', 'co_manager', 'team', 'sponsor')
    and exists (select 1 from public.project pr where pr.id = p and pr.org_id = app.org_id()),
    false);
end $$;

create or replace function app.guest_party(p uuid) returns uuid
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v uuid;
begin
  select pm.party_id into v
  from public.project_member pm
  where pm.project_id = p and pm.user_id = app.user_id() and pm.org_id = app.org_id() and pm.access_ended_at is null
    and (app.org_role() = 'guest' or pm.role in ('client_rep', 'vendor_rep'));
  return v;
end $$;

-- What of a project they read ----------------------------------------------------------------------------

create or replace function app.party_visible(party uuid) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v boolean;
begin
  select app.can_see_project(pa.project_id)
     and (app.guest_party(pa.project_id) is null
          or pa.id = app.guest_party(pa.project_id)
          or pa.kind in ('internal', 'sponsor'))
  into v from public.party pa where pa.id = party;
  return coalesce(v, false);
end $$;

create or replace function app.is_me(p_person uuid) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v boolean;
begin
  select pe.user_id = app.user_id() into v from public.person pe where pe.id = p_person and pe.org_id = app.org_id();
  return coalesce(v, false);
end $$;

create or replace function app.in_my_party(p_person uuid, p_project uuid) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v boolean;
begin
  select pe.party_id = app.guest_party(p_project) into v from public.person pe where pe.id = p_person and pe.org_id = app.org_id();
  return coalesce(v, false);
end $$;

create or replace function app.document_access(d uuid) returns text
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v text;
begin
  select case
      when not app.can_see_project(sd.project_id) then 'none'
      when app.project_role(sd.project_id) is null then 'metadata'
      when app.project_role(sd.project_id) in ('manager', 'co_manager') then 'content'
      when app.guest_party(sd.project_id) is not null then
        case when app.guest_party(sd.project_id) = any (sd.shared_with_parties) then 'content' else 'none' end
      when app.project_role(sd.project_id) = any (sd.shared_with_roles) then 'content'
      else 'none'
    end
  into v from public.source_document sd where sd.id = d;
  return coalesce(v, 'none');
end $$;

-- How a milestone stands --------------------------------------------------------------------------------

create or replace function app.milestone_met(p_task uuid) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  return exists (
    select 1 from public.plan_task t
    join public.party pa on pa.id = t.owed_to_party_id and pa.kind not in ('internal', 'sponsor')
    join public.acceptance a on a.task_id = t.id and a.status in ('accepted', 'deemed')
    where t.id = p_task);
end $$;

create or replace function app.milestone_delivered_day(p_task uuid) returns date
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v date;
begin
  select case when a.id is null then r.delivered_on when a.status <> 'defects' then a.delivered_on end into v
  from public.plan_task t
  left join public.acceptance a on a.task_id = t.id
  left join public.release r on r.milestone_id = t.id
  where t.id = p_task;
  return v;
end $$;

create or replace function app.milestone_waiting_since(p_task uuid) returns date
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v date;
begin
  select app.milestone_delivered_day(t.id) into v from public.plan_task t
  where t.id = p_task and t.status <> 'done' and not app.milestone_met(t.id);
  return v;
end $$;

create or replace function app.milestone_done_day(p_task uuid) returns date
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v date;
begin
  select coalesce(app.milestone_delivered_day(t.id), t.actual_finish_on) into v
  from public.plan_task t where t.id = p_task and (t.status = 'done' or app.milestone_met(t.id));
  return v;
end $$;

create or replace function app.milestone_done_on(p_task uuid) returns date
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v date;
begin
  select app.milestone_done_day(t.id) into v from public.plan_task t where t.id = p_task and t.org_id = app.org_id() and app.sees_plan(t.project_id);
  return v;
end $$;
