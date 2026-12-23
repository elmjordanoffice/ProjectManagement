-- Phase 4a, the time machine: what an applied scenario showed when it was applied (docs/foresight.md
-- section 6.7; docs/architecture.md section 3.16).
--
-- Once applied, a scenario reads as a record of what was applied, frozen: its changes, the names of
-- the records they named, and the result as worked out on the plan just before it was applied. It is
-- never worked out again, so the page never compares an applied scenario with the plan it changed.
-- The server works the result out with the code that ships (packages/domain/src/whatIfApplied.ts) and
-- keeps it in the same transaction as `app.apply_scenario`, through `app.keep_applied_scenario`; no one
-- writes it otherwise, and nothing here changes how a scenario is applied or undone.
--
-- A row belongs to one apply: it carries the scenario's `applied_at`, and is read only while the
-- scenario is applied at that moment, so a record from an earlier apply, undone, is never read as a
-- later one's. Applied again, the row is replaced. The project's managers alone read it.

create table scenario_applied (
  scenario_id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  -- The scenario's `applied_at` when this was kept.
  applied_at timestamptz not null,
  -- The result as worked out when applied, and the names and money it reads (`WhatIfApplied`).
  record jsonb not null check (jsonb_typeof(record) = 'object' and octet_length(record::text) <= 2000000),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, scenario_id) references scenario(project_id, id) on delete cascade
);

alter table scenario_applied enable row level security;

-- The project's managers read it, as they read the scenario; no one writes it but the function below.
create policy scenario_applied_select on scenario_applied for select using (org_id = app.org_id() and app.manages_project(project_id));

-- Keeps what a scenario showed when it was applied: only in the transaction that applied it, by the
-- manager who applied it, so it is what was worked out then and is never written later.
create function app.keep_applied_scenario(p_scenario uuid, p_record jsonb) returns void
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  s public.scenario;
begin
  select * into s from public.scenario where id = p_scenario and org_id = app.org_id();
  if s.id is null or not app.manages_project(s.project_id) then raise exception 'notAllowed' using errcode = '42501'; end if;
  if s.state <> 'applied' or s.applied_at <> now() or s.applied_by is distinct from app.user_id() then raise exception 'invalid' using errcode = '22023'; end if;
  if p_record is null or jsonb_typeof(p_record) <> 'object' then raise exception 'invalid' using errcode = '22023'; end if;
  insert into public.scenario_applied as a (scenario_id, org_id, project_id, applied_at, record)
  values (s.id, s.org_id, s.project_id, s.applied_at, p_record)
  on conflict (scenario_id) do update set applied_at = excluded.applied_at, record = excluded.record;
end $$;

revoke execute on function app.keep_applied_scenario(uuid, jsonb) from public;
grant execute on function app.keep_applied_scenario(uuid, jsonb) to almodeer_app;
grant select on scenario_applied to almodeer_app;

-- An archived project is read-only (step 3h): the table carries the guard.
select app.install_archive_guards();
