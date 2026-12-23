-- Phase 5b: benefits after go-live (docs/closure-and-portfolio.md section 5; decisions E118 to E124;
-- docs/architecture.md section 3.17).
--
-- - How a benefit is measured: seven fields of the benefit's `fields` (unit, which way is better,
--   decimals, the target value, when measuring starts, how often, where values come from), each with who
--   set it and on which day (`measureSet`). Typed by a manager through `app.set_benefit_measure` alone,
--   which writes under a grant keyed by its transaction (`benefit_measure_grant`, which the app role can
--   neither read nor write): any other write keeps the measure as it was, and a row inserted by the app
--   role carries none, so Deputy's drafts never hold one. `register_entry_benefit_measure` holds each field
--   to its shape.
-- - `benefit_value`: each value a person recorded or imported, for a period that has ended, with who
--   recorded it, on which of the project's days and where it came from. Append-only: a correction is a
--   new row naming the one it replaces, with a reason; undoing an import withdraws its values, which stay.
-- - `benefit_import`: an import from a spreadsheet, applied as one change, undone as one change.
-- - `benefit_verdict`: a person's verdict, append-only, with the facts code showed; the newest is the
--   benefit's state. The entry's `status` column stays `planned` (`register_entry_status_3b`).
--
-- Values, imports and verdicts are read as their benefit is read (`register_entry`'s own policy, asked
-- as the caller), and written only through the definer functions below, which admit the benefit's owner
-- (the person linked to their account) and the project's managers, and never a guest. Benefits are
-- measured after a project closes, so the three tables are exempt from the read-only guard (E122); the
-- benefit itself, its measure and every other record of an archived project stay read-only.

-- ---------------------------------------------------------------------------------------------
-- How a benefit is measured.

-- Each measure field, when present, in its shape (packages/domain/src/benefits.ts, MEASURE_SHAPE).
create function app.valid_benefit_measure(f jsonb) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select
    (not f ? 'unit' or (jsonb_typeof(f->'unit') = 'string' and length(btrim(f->>'unit')) between 1 and 40))
    and (not f ? 'better' or f->>'better' in ('up', 'down'))
    and (not f ? 'decimals' or (jsonb_typeof(f->'decimals') = 'number' and f->>'decimals' in ('0', '1', '2')))
    and (not f ? 'targetValue' or (jsonb_typeof(f->'targetValue') = 'number'
         and abs((f->>'targetValue')::numeric) < 1e12 and round((f->>'targetValue')::numeric, 2) = (f->>'targetValue')::numeric))
    and (not f ? 'measureFrom' or (jsonb_typeof(f->'measureFrom') = 'object' and (
         (f->'measureFrom' ?& array['milestone'] and (select count(*) from jsonb_object_keys(f->'measureFrom')) = 1
          and f->'measureFrom'->>'milestone' ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
         or (f->'measureFrom' ?& array['date'] and (select count(*) from jsonb_object_keys(f->'measureFrom')) = 1
          and app.jsonb_date_or_null(f->'measureFrom'->'date') and f->'measureFrom'->>'date' is not null))))
    and (not f ? 'every' or f->>'every' in ('month', 'quarter', 'recorded'))
    and (not f ? 'valuesFrom' or (jsonb_typeof(f->'valuesFrom') = 'string' and length(btrim(f->>'valuesFrom')) between 1 and 300))
    and (not f ? 'measureSet' or (jsonb_typeof(f->'measureSet') = 'object' and not exists (
         select 1 from jsonb_each(f->'measureSet') s
         where s.key not in ('unit', 'better', 'decimals', 'targetValue', 'measureFrom', 'every', 'valuesFrom')
            or jsonb_typeof(s.value) <> 'object' or not app.jsonb_date_or_null(s.value->'on') or s.value->>'on' is null
            or coalesce(s.value->>'by', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')))
$$;

alter table register_entry add constraint register_entry_benefit_measure_5b check (kind <> 'benefit' or app.valid_benefit_measure(fields));

create function app.benefit_measure_keys() returns text[]
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select array['unit', 'better', 'decimals', 'targetValue', 'measureFrom', 'every', 'valuesFrom', 'measureSet']
$$;

-- The grant `app.set_benefit_measure` takes for its own write, keyed by its transaction, as
-- `progress_restore_grant` (migration 0100) and `archive_write_grant` (migration 0081) are: the app role
-- can neither read nor write it, so no connection opens the measure for itself.
create table benefit_measure_grant (txid bigint primary key);
revoke all on benefit_measure_grant from public;
alter table benefit_measure_grant enable row level security;

-- Whether this transaction holds the measure's grant: for the trigger below, which runs as whoever writes.
create function app.benefit_measure_granted() returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select exists (select 1 from public.benefit_measure_grant g where g.txid = txid_current())
$$;

-- A benefit's measure changes only through app.set_benefit_measure, which holds the grant above for its
-- own write: any other update keeps the measure the row had, and a row the app role inserts (a manager's
-- new benefit, Deputy's draft) carries none. The database's own inserts keep what they set.
create function app.keep_benefit_measure() returns trigger
language plpgsql set search_path = pg_catalog, public, pg_temp as $$
declare
  v_owner boolean := current_user = (select pg_get_userbyid(c.relowner) from pg_catalog.pg_class c where c.oid = tg_relid);
  v_kept jsonb;
begin
  if new.kind <> 'benefit' or app.benefit_measure_granted() then return new; end if;
  if tg_op = 'INSERT' then
    if not v_owner then new.fields := new.fields - app.benefit_measure_keys(); end if;
    return new;
  end if;
  select coalesce(jsonb_object_agg(k.key, k.value), '{}') into v_kept from jsonb_each(old.fields) k where k.key = any (app.benefit_measure_keys());
  new.fields := (new.fields - app.benefit_measure_keys()) || v_kept;
  return new;
end $$;
create trigger register_entry_benefit_measure before insert or update on register_entry for each row execute function app.keep_benefit_measure();

-- The milestone measuring starts from when a benefit names none: the key date's, the milestone due on
-- the project's finish date (go-live), the last of them in the Schedule's order.
create function app.benefit_start_milestone(p_project uuid) returns uuid
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select t.id from public.plan_task t join public.project pr on pr.id = t.project_id
  where t.project_id = p_project and t.duration = 0 and t.kind = 'task' and pr.finishes_on is not null and t.deadline = pr.finishes_on
    and app.sees_plan(p_project)
  order by t.position desc, t.id desc limit 1
$$;

-- The day a milestone was done, by recorded evidence alone: its actual finish in the progress history; for
-- one done before that history began (Phase 4's backfill records no actual finish for a task already at
-- 100%), the day its acceptance was recorded, or counted, else the day it was delivered. Null while none is
-- recorded: a day is never made up, and a benefit measured from it, or the portfolio's "Done", says so.
-- For whoever reads the Schedule; nothing for anyone else.
create function app.milestone_done_on(p_task uuid) returns date
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(t.actual_finish_on,
    case when t.status = 'done' then (
      select coalesce(case when a.status in ('accepted', 'deemed') then coalesce(a.accepted_on, a.deemed_on) end, a.delivered_on)
      from public.acceptance a where a.task_id = t.id) end)
  from public.plan_task t where t.id = p_task and t.org_id = app.org_id() and app.sees_plan(t.project_id)
$$;

-- The day measuring started, by the project's today: the milestone's done day once it is done, by the
-- evidence above, or the measure's own date once it has come; null before.
create function app.benefit_started_on(p_project uuid, p_fields jsonb) returns date
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select case
    when p_fields->'measureFrom' ? 'date' then
      case when (p_fields->'measureFrom'->>'date')::date <= app.project_day(p_project) then (p_fields->'measureFrom'->>'date')::date end
    else (select d.on_day from public.plan_task t
          cross join lateral (select app.milestone_done_on(t.id) as on_day) d
          where t.project_id = p_project and d.on_day <= app.project_day(p_project)
            and t.id = coalesce((p_fields->'measureFrom'->>'milestone')::uuid, app.benefit_start_milestone(p_project)))
  end
  where app.sees_plan(p_project)
$$;

-- Sets how a benefit is measured, by the managers: each key of the change given is set (a null clears
-- it), with who set it and the project's day; a key left out stays. Refused on a row set aside, and on an
-- archived project by the read-only guard, since the measure is the benefit's own. Returns the new version.
create function app.set_benefit_measure(p_benefit uuid, p_version integer, p_change jsonb) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  e public.register_entry;
  k text;
  v_fields jsonb;
  v_set jsonb;
  v_version integer;
begin
  select * into e from public.register_entry where id = p_benefit and org_id = app.org_id() and kind = 'benefit' for update;
  if e.id is null or not app.manages_project(e.project_id) or e.state = 'set_aside' then
    raise exception 'entry not found' using errcode = 'P0002';
  end if;
  if jsonb_typeof(p_change) <> 'object' or exists (select 1 from jsonb_object_keys(p_change) x where x not in ('unit', 'better', 'decimals', 'targetValue', 'measureFrom', 'every', 'valuesFrom')) then
    raise exception 'invalidMeasure' using errcode = '22023';
  end if;
  if e.version <> p_version then raise exception 'version_conflict' using errcode = '40001'; end if;
  if p_change->'measureFrom' ? 'milestone' and not exists (
      select 1 from public.plan_task t where t.id = (p_change->'measureFrom'->>'milestone')::uuid and t.project_id = e.project_id and t.duration = 0 and t.kind = 'task') then
    raise exception 'notAMilestone' using errcode = '22023';
  end if;
  v_fields := e.fields;
  v_set := coalesce(e.fields->'measureSet', '{}');
  for k in select jsonb_object_keys(p_change) loop
    if jsonb_typeof(p_change->k) = 'null' then
      v_fields := v_fields - k;
      v_set := v_set - k;
    elsif v_fields->k is distinct from p_change->k then
      v_fields := jsonb_set(v_fields, array[k], p_change->k);
      v_set := jsonb_set(v_set, array[k], jsonb_build_object('on', app.project_day(e.project_id), 'by', app.user_id()));
    end if;
  end loop;
  v_fields := case when v_set = '{}' then v_fields - 'measureSet' else jsonb_set(v_fields, '{measureSet}', v_set) end;
  if not app.valid_benefit_measure(v_fields) then raise exception 'invalidMeasure' using errcode = '22023'; end if;
  insert into public.benefit_measure_grant (txid) values (txid_current()) on conflict do nothing;
  update public.register_entry set fields = v_fields where id = e.id returning version into v_version;
  delete from public.benefit_measure_grant where txid = txid_current();
  return v_version;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Values, imports and verdicts.

create table benefit_import (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  -- The file as stored, encrypted under its fingerprint, as the finance import keeps it.
  file_key text not null check (file_key ~ '^[0-9a-f-]{36}/[0-9a-f]{64}$'),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  file_name text not null check (length(btrim(file_name)) between 1 and 255),
  rows_read integer not null check (rows_read between 0 and 2000),
  rows_kept integer not null check (rows_kept >= 0 and rows_kept <= rows_read),
  -- "Correct the values": one reason for every period the import corrects.
  reason text check (length(btrim(reason)) between 1 and 500),
  imported_on date not null,
  imported_by uuid not null references app_user(id),
  imported_at timestamptz not null default now(),
  undone_on date,
  undone_by uuid references app_user(id),
  undone_at timestamptz,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (org_id, id),
  unique (project_id, id),
  check ((undone_on is null) = (undone_by is null) and (undone_by is null) = (undone_at is null))
);
create index benefit_import_project_idx on benefit_import(project_id, imported_at desc);

create table benefit_value (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  benefit_id uuid not null,
  -- The starting value is the one value before measuring starts; every other is a value.
  kind text not null check (kind in ('starting', 'value')),
  -- The period's last day, or the date when the benefit is measured "when recorded".
  for_on date not null,
  value numeric(14, 2) not null check (abs(value) < 1e12),
  source text not null check (source in ('typed', 'import')),
  import_id uuid,
  -- Where it came from: words, an archive document of the project, or both.
  from_words text check (length(btrim(from_words)) between 1 and 300),
  from_document_id uuid,
  note text check (length(btrim(note)) between 1 and 500),
  -- A correction names the value it replaces, with its reason; both stay in the history.
  replaces_id uuid references benefit_value(id),
  reason text check (length(btrim(reason)) between 1 and 500),
  recorded_on date not null,
  recorded_by uuid not null references app_user(id),
  recorded_at timestamptz not null default now(),
  -- Undoing an import withdraws its values, once; nothing else changes a value.
  withdrawn_on date,
  withdrawn_by uuid references app_user(id),
  withdrawn_at timestamptz,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, benefit_id) references register_entry(project_id, id) on delete cascade,
  foreign key (project_id, import_id) references benefit_import(project_id, id) on delete cascade,
  foreign key (org_id, from_document_id) references source_document(org_id, id) on delete set null (from_document_id),
  unique (org_id, id),
  check ((source = 'import') = (import_id is not null)),
  check ((replaces_id is null) = (reason is null)),
  check ((withdrawn_on is null) = (withdrawn_by is null) and (withdrawn_by is null) = (withdrawn_at is null)),
  check (withdrawn_on is null or source = 'import')
);
create index benefit_value_benefit_idx on benefit_value(benefit_id, for_on, recorded_at);
create index benefit_value_import_idx on benefit_value(import_id) where import_id is not null;

create table benefit_verdict (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  benefit_id uuid not null,
  verdict text not null check (verdict in ('realised', 'not_realised', 'stopped', 'measuring')),
  reason text check (length(btrim(reason)) between 1 and 500),
  -- The facts code showed beside it: the latest value's id, its period and number, and the target.
  facts jsonb not null check (jsonb_typeof(facts) = 'object' and octet_length(facts::text) <= 2000),
  on_day date not null,
  by_user uuid not null references app_user(id),
  at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (project_id, benefit_id) references register_entry(project_id, id) on delete cascade,
  unique (org_id, id),
  check (verdict not in ('not_realised', 'stopped') or reason is not null)
);
create index benefit_verdict_benefit_idx on benefit_verdict(benefit_id, at desc);

-- An import's file is a stored file a project's deletion removes (migration 0098).
insert into file_key_column (table_name, column_name, json_key, is_array) values ('benefit_import', 'file_key', null, false);

alter table benefit_import enable row level security;
alter table benefit_value enable row level security;
alter table benefit_verdict enable row level security;

-- Values and verdicts are read as their benefit is: the policy asks register_entry as the caller, under
-- its own policy (the managers; the sponsor every confirmed benefit; a team member those they own or are
-- named in; no guest, observer or leader without a project role). Imports are the managers'.
create policy benefit_value_select on benefit_value for select using (
  org_id = app.org_id() and exists (select 1 from register_entry e where e.id = benefit_value.benefit_id and e.project_id = benefit_value.project_id and e.kind = 'benefit'));
create policy benefit_verdict_select on benefit_verdict for select using (
  org_id = app.org_id() and exists (select 1 from register_entry e where e.id = benefit_verdict.benefit_id and e.project_id = benefit_verdict.project_id and e.kind = 'benefit'));
create policy benefit_import_select on benefit_import for select using (org_id = app.org_id() and app.manages_project(project_id));

-- Read only: every write goes through the functions below.
grant select on benefit_import, benefit_value, benefit_verdict to almodeer_app;

-- The benefit a value or verdict is written for, locked, when the caller may write it: a confirmed
-- benefit of a project they are on our side of, owned by them (through the person linked to their
-- account) or of a project they manage. Not found for anyone who cannot read it; refused for a reader
-- who neither owns it nor manages the project. A guest never writes.
create function app.benefit_for_writing(p_benefit uuid) returns public.register_entry
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  e public.register_entry;
  v_role text;
begin
  select * into e from public.register_entry where id = p_benefit and org_id = app.org_id() and kind = 'benefit' and state = 'confirmed' for update;
  v_role := case when e.id is null then null else app.register_role(e.project_id) end;
  if v_role is null or app.org_role() is not distinct from 'guest'
     or not (v_role in ('manager', 'sponsor') or (v_role = 'team' and app.names_me(e.owner_person_id, e.named_person_ids))) then
    raise exception 'entry not found' using errcode = 'P0002';
  end if;
  if not (v_role = 'manager' or app.is_me(e.owner_person_id)) then
    raise exception 'notOwner' using errcode = '42501';
  end if;
  return e;
end $$;

-- The last day of the period a date falls in, for how often the benefit is measured.
create function app.benefit_period_end(p_every text, p_on date) returns date
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select case p_every
    when 'month' then (date_trunc('month', p_on) + interval '1 month - 1 day')::date
    when 'quarter' then (date_trunc('quarter', p_on) + interval '3 months - 1 day')::date
    else p_on end
$$;

-- The value of the same kind and period that counts now: not withdrawn, and not corrected by a value
-- that is not withdrawn. A benefit has one starting value, whatever its period.
create function app.benefit_value_counting(p_benefit uuid, p_kind text, p_for date) returns public.benefit_value
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select v.* from public.benefit_value v
  where v.benefit_id = p_benefit and v.kind = p_kind and (p_kind = 'starting' or v.for_on = p_for) and v.withdrawn_at is null
    and not exists (select 1 from public.benefit_value c where c.replaces_id = v.id and c.withdrawn_at is null)
  order by v.recorded_at desc limit 1
$$;

-- Writes one value, by the rules of section 5.3 (packages/domain/src/benefits.ts, valueRefusal): the
-- measure says how often; the value is for a period that has ended by the project's today, held to the
-- benefit's decimals; a value counts from when measuring starts, and the starting value is before it;
-- a period that holds a value is corrected, with a reason, naming the value replaced. The callers check
-- who writes. Returns the new value's id.
create function app.write_benefit_value(e public.register_entry, p_kind text, p_for date, p_value numeric, p_import uuid,
  p_from_words text, p_from_document uuid, p_note text, p_replaces uuid, p_reason text) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_every text := e.fields->>'every';
  v_decimals integer := coalesce((e.fields->>'decimals')::integer, 0);
  v_today date := app.project_day(e.project_id);
  v_started date := app.benefit_started_on(e.project_id, e.fields);
  v_held public.benefit_value;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_id uuid := app.uuidv7();
begin
  if v_every is null then raise exception 'measureNotSet' using errcode = '23514'; end if;
  if p_kind not in ('starting', 'value') or p_for is null or p_value is null then raise exception 'invalidValue' using errcode = '22023'; end if;
  if app.benefit_period_end(v_every, p_for) <> p_for then raise exception 'notPeriodEnd' using errcode = '23514'; end if;
  if (v_every = 'recorded' and p_for > v_today) or (v_every <> 'recorded' and p_for >= v_today) then
    raise exception 'periodNotEnded' using errcode = '23514', detail = 'A value can only be recorded for a period that has ended.';
  end if;
  if round(p_value, v_decimals) <> p_value or abs(p_value) >= 1e12 then raise exception 'tooPrecise' using errcode = '23514'; end if;
  if p_kind = 'value' then
    if v_started is null then raise exception 'notMeasuringYet' using errcode = '23514'; end if;
    if p_for < (case when v_every = 'recorded' then v_started else app.benefit_period_end(v_every, v_started) end) then
      raise exception 'beforeStart' using errcode = '23514', detail = 'Values count from when measuring starts. Record it as the starting value instead.';
    end if;
  elsif v_started is not null and p_for >= v_started then
    raise exception 'startingAfterStart' using errcode = '23514';
  end if;
  if p_from_document is not null and not exists (select 1 from public.source_document d where d.id = p_from_document and d.project_id = e.project_id) then
    raise exception 'documentNotFound' using errcode = '22023';
  end if;
  v_held := app.benefit_value_counting(e.id, p_kind, p_for);
  if v_held.id is not null and p_replaces is distinct from v_held.id then raise exception 'periodHasValue' using errcode = '23505'; end if;
  if v_held.id is null and p_replaces is not null then raise exception 'nothingToCorrect' using errcode = '23514'; end if;
  if p_replaces is not null and v_reason is null then raise exception 'reasonRequired' using errcode = '23514'; end if;
  insert into public.benefit_value (id, org_id, project_id, benefit_id, kind, for_on, value, source, import_id, from_words, from_document_id, note,
      replaces_id, reason, recorded_on, recorded_by)
  values (v_id, e.org_id, e.project_id, e.id, p_kind, p_for, p_value, case when p_import is null then 'typed' else 'import' end, p_import,
      nullif(btrim(coalesce(p_from_words, '')), ''), p_from_document, nullif(btrim(coalesce(p_note, '')), ''),
      p_replaces, case when p_replaces is null then null else v_reason end, v_today, app.user_id());
  return v_id;
end $$;

-- Records a value typed by the benefit's owner or a manager, or a correction of one with its reason.
-- On an archived project too (E122).
create function app.record_benefit_value(p_benefit uuid, p_kind text, p_for date, p_value numeric, p_from_words text, p_from_document uuid,
  p_note text, p_replaces uuid, p_reason text) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  e public.register_entry := app.benefit_for_writing(p_benefit);
begin
  return app.write_benefit_value(e, p_kind, p_for, p_value, null, p_from_words, p_from_document, p_note, p_replaces, p_reason);
end $$;

-- Applies an import as one change, by the managers: the import and a value for each row given, each
-- under the rules a typed value keeps. A row for a period that holds a value names it, and the import
-- then carries the one reason for every correction. Returns the import's id.
create function app.apply_benefit_import(p_project uuid, p_file_key text, p_sha256 text, p_file_name text, p_rows_read integer, p_rows jsonb, p_reason text) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_import uuid := app.uuidv7();
  r jsonb;
  e public.register_entry;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not coalesce(app.manages_project(p_project), false) or app.org_role() is not distinct from 'guest' then raise exception 'notAllowed' using errcode = '42501'; end if;
  -- The file is the organisation's own, stored under the SHA-256 of its bytes, as the file store keys it.
  if coalesce(p_sha256, '') !~ '^[0-9a-f]{64}$' or p_file_key is distinct from app.org_id()::text || '/' || p_sha256 then
    raise exception 'badFile' using errcode = '22023';
  end if;
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 or jsonb_array_length(p_rows) > p_rows_read then
    raise exception 'nothingToImport' using errcode = '22023';
  end if;
  insert into public.benefit_import (id, org_id, project_id, file_key, sha256, file_name, rows_read, rows_kept, reason, imported_on, imported_by)
  values (v_import, app.org_id(), p_project, p_file_key, p_sha256, p_file_name, p_rows_read, jsonb_array_length(p_rows),
      case when exists (select 1 from jsonb_array_elements(p_rows) x where x ? 'replaces' and jsonb_typeof(x->'replaces') = 'string') then v_reason end,
      app.project_day(p_project), app.user_id());
  for r in select * from jsonb_array_elements(p_rows) loop
    select * into e from public.register_entry where id = (r->>'benefit')::uuid and project_id = p_project and kind = 'benefit' and state = 'confirmed' for update;
    if e.id is null then raise exception 'entry not found' using errcode = 'P0002'; end if;
    perform app.write_benefit_value(e, 'value', (r->>'for')::date, (r->>'value')::numeric, v_import, r->>'fromWords', null, r->>'note',
      (r->>'replaces')::uuid, case when r->>'replaces' is not null then v_reason end);
  end loop;
  return v_import;
end $$;

-- Undoes an import as one change, by the managers: its values are withdrawn, and stay in the history
-- marked so. Once. Returns how many values it withdrew.
create function app.undo_benefit_import(p_import uuid) returns integer
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  i public.benefit_import;
  v_count integer;
begin
  select * into i from public.benefit_import where id = p_import and org_id = app.org_id() for update;
  if i.id is null or not coalesce(app.manages_project(i.project_id), false) or app.org_role() is not distinct from 'guest' then
    raise exception 'notFound' using errcode = 'P0002';
  end if;
  if i.undone_at is not null then raise exception 'alreadyUndone' using errcode = '23514'; end if;
  update public.benefit_import set undone_on = app.project_day(i.project_id), undone_by = app.user_id(), undone_at = now() where id = i.id;
  update public.benefit_value set withdrawn_on = app.project_day(i.project_id), withdrawn_by = app.user_id(), withdrawn_at = now()
  where import_id = i.id and withdrawn_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- Records a person's verdict, by the benefit's owner or a manager (section 5.5): realised only while the
-- latest value meets the target, by which way is better; not realised and stopping with a reason, while
-- the benefit is still measured; measuring again only after one of them. The facts beside it are the
-- latest value and the target. On an archived project too (E122). Returns the verdict's id.
create function app.record_benefit_verdict(p_benefit uuid, p_verdict text, p_reason text) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  e public.register_entry := app.benefit_for_writing(p_benefit);
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_last text := (select d.verdict from public.benefit_verdict d where d.benefit_id = e.id order by d.at desc, d.id desc limit 1);
  v_closed boolean;
  v_latest public.benefit_value;
  v_target numeric := (e.fields->>'targetValue')::numeric;
  v_id uuid := app.uuidv7();
begin
  if p_verdict not in ('realised', 'not_realised', 'stopped', 'measuring') then raise exception 'invalidVerdict' using errcode = '22023'; end if;
  if p_verdict in ('not_realised', 'stopped') and v_reason is null then raise exception 'reasonRequired' using errcode = '23514'; end if;
  if v_reason is not null and length(v_reason) > 500 then raise exception 'reasonTooLong' using errcode = '23514'; end if;
  v_closed := coalesce(v_last in ('realised', 'not_realised', 'stopped'), false);
  if (p_verdict = 'measuring') <> v_closed then raise exception 'verdictNotOffered' using errcode = '23514'; end if;
  select v.* into v_latest from public.benefit_value v
  where v.benefit_id = e.id and v.kind = 'value' and v.withdrawn_at is null
    and not exists (select 1 from public.benefit_value c where c.replaces_id = v.id and c.withdrawn_at is null)
  order by v.for_on desc, v.recorded_at desc limit 1;
  if p_verdict = 'realised' and not (v_latest.id is not null and v_target is not null and e.fields->>'better' is not null
      and case e.fields->>'better' when 'down' then v_latest.value <= v_target else v_latest.value >= v_target end) then
    raise exception 'notMet' using errcode = '23514';
  end if;
  insert into public.benefit_verdict (id, org_id, project_id, benefit_id, verdict, reason, facts, on_day, by_user)
  values (v_id, e.org_id, e.project_id, e.id, p_verdict, v_reason,
      jsonb_strip_nulls(jsonb_build_object('valueId', v_latest.id, 'for', v_latest.for_on, 'value', v_latest.value::text, 'target', v_target::text)),
      app.project_day(e.project_id), app.user_id());
  return v_id;
end $$;

-- Each confirmed benefit of the project the caller reads, with the day measuring started, its values and
-- its newest verdict. Runs as the caller, so each row is read under its own policy; the states are
-- worked out from it by packages/domain/src/benefits.ts.
create function app.benefit_states(p_project uuid) returns table (benefit_id uuid, started_on date, start_milestone_id uuid, start_done boolean, benefit_values jsonb, verdict jsonb)
language sql stable security invoker set search_path = pg_catalog, public, pg_temp as $$
  with m as (
    select e.id, coalesce((e.fields->'measureFrom'->>'milestone')::uuid, case when coalesce(e.fields->'measureFrom' ? 'date', false) then null else app.benefit_start_milestone(e.project_id) end) as milestone
    from public.register_entry e where e.project_id = p_project and e.kind = 'benefit' and e.state = 'confirmed')
  select e.id,
    app.benefit_started_on(e.project_id, e.fields),
    m.milestone,
    -- The milestone is done, read as the caller reads the Schedule: with no day measuring started, it says the day is not recorded.
    (select t.status = 'done' from public.plan_task t where t.id = m.milestone),
    coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'kind', v.kind, 'for', v.for_on, 'value', v.value::text, 'source', v.source,
        'importId', v.import_id, 'replacesId', v.replaces_id, 'withdrawn', v.withdrawn_at is not null) order by v.for_on, v.recorded_at)
      from public.benefit_value v where v.benefit_id = e.id), '[]'),
    (select jsonb_build_object('verdict', d.verdict, 'on', d.on_day, 'reason', d.reason) from public.benefit_verdict d
     where d.benefit_id = e.id order by d.at desc, d.id desc limit 1)
  from public.register_entry e join m on m.id = e.id
  where e.project_id = p_project and e.kind = 'benefit' and e.state = 'confirmed'
  order by e.number nulls last, e.created_at
$$;

-- The audit trail: what happened, by ids, never a value's words or number.
create function app.audit_benefits() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_action text;
  v_details jsonb;
begin
  if tg_table_name = 'benefit_value' then
    v_action := 'benefit_value.' || case when tg_op = 'INSERT' then case when new.replaces_id is null then 'record' else 'correct' end else 'withdraw' end;
    v_details := jsonb_build_object('benefit', new.benefit_id, 'kind', new.kind, 'for', new.for_on, 'source', new.source, 'import', new.import_id, 'replaces', new.replaces_id);
  elsif tg_table_name = 'benefit_import' then
    v_action := 'benefit_import.' || case when tg_op = 'INSERT' then 'import' else 'undo' end;
    v_details := jsonb_build_object('rows_read', new.rows_read, 'rows_kept', new.rows_kept);
  else
    v_action := 'benefit_verdict.' || new.verdict;
    v_details := jsonb_build_object('benefit', new.benefit_id);
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), new.org_id, new.project_id, app.user_id(), v_action, tg_table_name, new.id, jsonb_strip_nulls(v_details));
  return null;
end $$;
create trigger benefit_value_audit after insert or update on benefit_value for each row execute function app.audit_benefits();
create trigger benefit_import_audit after insert or update on benefit_import for each row execute function app.audit_benefits();
create trigger benefit_verdict_audit after insert on benefit_verdict for each row execute function app.audit_benefits();

-- "Since you last looked" gains a benefit's verdict, for those who read the benefit (section 5.10): migration
-- 0045's function with one more kind of line, read from the audit trail as the others are.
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
  lines as (
    select * from task_lines union all select * from entry_lines union all select * from budget_lines union all select * from sprint_lines
    union all select * from answer_lines union all select * from release_lines union all select * from ask_lines union all select * from share_lines
    union all select * from stuck_lines union all select * from verdict_lines)
  select l.*, (count(*) over ())::integer from lines l
  order by l.at desc, l.subject_id
  limit 200
$$;

revoke execute on function app.valid_benefit_measure(jsonb), app.benefit_measure_keys(), app.keep_benefit_measure(), app.benefit_for_writing(uuid),
  app.benefit_period_end(text, date), app.benefit_value_counting(uuid, text, date),
  app.write_benefit_value(public.register_entry, text, date, numeric, uuid, text, uuid, text, uuid, text), app.audit_benefits() from public;
revoke execute on function app.benefit_measure_granted(), app.milestone_done_on(uuid), app.benefit_start_milestone(uuid), app.benefit_started_on(uuid, jsonb), app.set_benefit_measure(uuid, integer, jsonb),
  app.record_benefit_value(uuid, text, date, numeric, text, uuid, text, uuid, text),
  app.apply_benefit_import(uuid, text, text, text, integer, jsonb, text), app.undo_benefit_import(uuid),
  app.record_benefit_verdict(uuid, text, text), app.benefit_states(uuid) from public;
-- Whether the measure's grant is held is asked by the trigger, as whoever writes: it says only that of their own transaction.
grant execute on function app.valid_benefit_measure(jsonb), app.benefit_measure_keys(), app.benefit_measure_granted(), app.milestone_done_on(uuid), app.benefit_start_milestone(uuid), app.benefit_started_on(uuid, jsonb),
  app.set_benefit_measure(uuid, integer, jsonb), app.record_benefit_value(uuid, text, date, numeric, text, uuid, text, uuid, text),
  app.apply_benefit_import(uuid, text, text, text, integer, jsonb, text), app.undo_benefit_import(uuid),
  app.record_benefit_verdict(uuid, text, text), app.benefit_states(uuid) to almodeer_app;

-- Benefits are measured after a project closes (E122): the only writes this step allows on an archived
-- project's data, through the functions above. Nothing else of the project is exempt.
insert into archive_guard_exemption (table_name, reason) values
  ('benefit_value', 'Benefits are measured after a project closes: values recorded by the benefit''s owner and the managers.'),
  ('benefit_import', 'Benefits are measured after a project closes: imports of values by the managers, and their undoing.'),
  ('benefit_verdict', 'Benefits are measured after a project closes: verdicts recorded by the benefit''s owner and the managers.');

select app.install_archive_guards();
