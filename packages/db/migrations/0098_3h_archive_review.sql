-- Step 3h, the archive after its review (docs/architecture.md section 3.15; docs/knowledge-and-archive.md
-- sections 10 and 12):
--
-- - The deletion sweep locks the project row first, then checks under the lock that the project is still
--   archived and its last event is still a deletion asked for and due. A restore or a cancel, which lock the
--   same row, either commits before the check, which then refuses, or waits for the deletion.
-- - Every column that holds a stored file's key is listed once, in file_key_column, and both what a deletion
--   collects and its "no other row uses it" check read that list. packages/db/test/archive-review.test.ts
--   reads the catalog and fails for a column named like a key that is neither listed nor known not to hold
--   a file.
-- - The read-only guard reads the project row `for key share`, which archiving's `for update` waits for and
--   which waits for it, so a write in progress cannot commit into a project archived while it ran.
-- - A job's project is found through the one table its kind names (job_subject_table); a job whose subject
--   lives in a table the guard leaves writable (a question asked about an archived project) runs. Only the
--   worker's own connection asks.
-- - A file added to the archive is shared only with the project's own parties.
-- - An export ZIP is removed after its seven days: the sweep marks it expired and hands back its file.

create table file_key_column (
  table_name text not null,
  column_name text not null,
  -- For a jsonb column, the field that holds the key.
  json_key text,
  is_array boolean not null default false,
  primary key (table_name, column_name),
  check (not (is_array and json_key is not null))
);
insert into file_key_column (table_name, column_name, json_key, is_array) values
  ('source_document', 'file_key', null, false),
  ('source_document', 'thumbnail_key', null, false),
  ('source_document', 'page_keys', null, true),
  ('task_attachment', 'file_key', null, false),
  ('archive_export', 'file_key', null, false),
  ('cost_import', 'file_key', null, false),
  ('jira_import', 'file_key', null, false),
  ('report_template', 'file_key', null, false),
  ('organisation', 'logo_key', null, false),
  ('knowledge_item', 'fields', 'fileKey', false);
-- Read only by the functions below, which run as the owner.
alter table file_key_column enable row level security;

-- Every stored file a project's own rows hold.
create function app.project_file_keys(p uuid) returns setof text
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  c record;
begin
  for c in select f.table_name, f.column_name, f.json_key, f.is_array from public.file_key_column f
           where exists (select 1 from information_schema.columns i where i.table_schema = 'public' and i.table_name = f.table_name and i.column_name = 'project_id') loop
    if c.is_array then
      return query execute format('select distinct k from public.%I t, unnest(t.%I) k where t.project_id = $1 and k is not null', c.table_name, c.column_name) using p;
    elsif c.json_key is not null then
      return query execute format('select distinct t.%I->>%L from public.%I t where t.project_id = $1 and t.%I->>%L is not null', c.column_name, c.json_key, c.table_name, c.column_name, c.json_key) using p;
    else
      return query execute format('select distinct t.%I from public.%I t where t.project_id = $1 and t.%I is not null', c.column_name, c.table_name, c.column_name) using p;
    end if;
  end loop;
end $$;

-- Of the keys given, those some row of any organisation still holds.
create function app.file_keys_in_use(p_keys text[]) returns setof text
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  c record;
begin
  for c in select f.table_name, f.column_name, f.json_key, f.is_array from public.file_key_column f loop
    if c.is_array then
      return query execute format('select k from unnest($1) k where exists (select 1 from public.%I t where k = any (t.%I))', c.table_name, c.column_name) using p_keys;
    elsif c.json_key is not null then
      return query execute format('select k from unnest($1) k where exists (select 1 from public.%I t where t.%I->>%L = k)', c.table_name, c.column_name, c.json_key) using p_keys;
    else
      return query execute format('select k from unnest($1) k where exists (select 1 from public.%I t where t.%I = k)', c.table_name, c.column_name) using p_keys;
    end if;
  end loop;
end $$;

-- Deletes a project whose deletion is due, for the worker's own connection only: a tombstone keeps what it
-- was, and the stored files no remaining row uses are returned for the worker to remove from storage.
create or replace function app.delete_project(p uuid, p_today date) returns table (file_key text)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr record;
  last record;
  v_keys text[];
  v_files integer;
  v_records bigint := 0;
  v_n bigint;
  t record;
begin
  if app.user_id() is not null then raise exception 'only the worker deletes a project' using errcode = '42501'; end if;
  -- The row is locked before anything is checked: a restore or a cancel holding it has committed by the time
  -- this returns, and every statement after it reads what they wrote.
  select * into pr from public.project where id = p for update;
  if pr.id is null or pr.archived_at is null then raise exception 'notDue' using errcode = '22023'; end if;
  select e.event, e.delete_after, e.by_user, e.at into last from public.project_archive_event e where e.project_id = p order by e.at desc, e.id desc limit 1;
  if last.event is distinct from 'deletion_requested' or last.delete_after > coalesce(p_today, (now() at time zone pr.time_zone)::date) then
    raise exception 'notDue' using errcode = '22023';
  end if;
  v_keys := array(select distinct k from app.project_file_keys(p) k);
  select (select count(*) from public.source_document sd where sd.project_id = p) + (select count(*) from public.task_attachment a where a.project_id = p)
    into v_files;
  for t in select c.table_name from information_schema.columns c join information_schema.tables tb using (table_schema, table_name)
           where c.table_schema = 'public' and c.column_name = 'project_id' and tb.table_type = 'BASE TABLE' loop
    execute format('select count(*) from public.%I where project_id = $1', t.table_name) using p into v_n;
    v_records := v_records + v_n;
  end loop;
  insert into public.project_tombstone (id, org_id, project_id, name, code, starts_on, finishes_on, archived_at, deletion_requested_by, deletion_requested_at, files, records)
  values (app.uuidv7(), pr.org_id, pr.id, pr.name, pr.code, pr.starts_on, pr.finishes_on, pr.archived_at, last.by_user, last.at, v_files, least(v_records, 2147483647));
  perform app.open_archive_writes();
  delete from public.project where id = p;
  perform app.close_archive_writes();
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pr.org_id, null, null, 'project.delete', 'project', p, jsonb_build_object('files', v_files, 'records', v_records));
  -- Only the keys no row of any project or of the organisation still holds: identical bytes are stored once.
  return query select k from unnest(v_keys) k where not exists (select 1 from app.file_keys_in_use(v_keys) u where u = k);
end $$;

-- An owner cancels a deletion asked for: under the project row's lock, while the project is archived and its
-- last event is the deletion asked for.
create or replace function app.cancel_project_deletion(p uuid) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  pr record;
begin
  if app.org_role() is distinct from 'owner' then raise exception 'only an owner cancels a deletion' using errcode = '42501'; end if;
  select * into pr from public.project where id = p and org_id = app.org_id() for update;
  if pr.id is null then raise exception 'project not found' using errcode = 'P0002'; end if;
  if pr.archived_at is null
     or (select e.event from public.project_archive_event e where e.project_id = p order by e.at desc, e.id desc limit 1) is distinct from 'deletion_requested' then
    raise exception 'noRequest' using errcode = '22023';
  end if;
  insert into public.project_archive_event (id, org_id, project_id, event, by_user, on_day)
  values (app.uuidv7(), pr.org_id, p, 'deletion_cancelled', app.user_id(), app.project_day(p));
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), pr.org_id, p, app.user_id(), 'project.deletion_cancel', 'project', p, '{}');
end $$;

-- The table each job kind's subject is a row of. A migration that adds a kind adds its row here;
-- packages/db/test/archive-review.test.ts fails for a kind with none.
create table job_subject_table (kind text primary key, table_name text not null);
insert into job_subject_table (kind, table_name) values
  ('parse_document', 'source_document'), ('read_archive_text', 'source_document'), ('make_thumbnail', 'source_document'),
  ('read_documents', 'extraction_run'), ('draft_plan', 'plan_run'), ('challenge_plan', 'plan_run'), ('draft_kickoff', 'plan_run'),
  ('draft_progress', 'progress_draft'), ('brief_topic', 'meeting_brief'), ('draft_registers', 'project'),
  ('check_request', 'decision'), ('decision_options', 'decision'), ('custom_report_query', 'report_question'),
  ('prepare_report', 'due_rule'), ('draft_report', 'outgoing'), ('suggest_approach', 'project'),
  ('answer_question', 'ask_question'), ('export_archive', 'archive_export');
alter table job_subject_table enable row level security;

-- Whether a job's subject belongs to an archived project, for the worker's own connection only, which then
-- leaves the job alone. One lookup by the subject's id in the table its kind names; a subject in a table the
-- guard leaves writable (archive_guard_exemption: a question asked about an archived project, an export of
-- one) runs.
create or replace function app.job_on_archived_project(p_kind text, p_subject uuid) returns boolean
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_table text;
  v_project uuid;
begin
  if app.user_id() is not null then raise exception 'only the worker asks about a job''s project' using errcode = '42501'; end if;
  select s.table_name into v_table from public.job_subject_table s where s.kind = p_kind;
  if v_table is null or exists (select 1 from public.archive_guard_exemption e where e.table_name = v_table) then return false; end if;
  if v_table = 'project' then
    v_project := p_subject;
  else
    execute format('select project_id from public.%I where id = $1', v_table) using p_subject into v_project;
  end if;
  return exists (select 1 from public.project pr where pr.id = v_project and pr.archived_at is not null);
end $$;

-- Export ZIPs past their seven days, for the worker's sweep only: each is marked expired, and its file handed
-- back to remove, or null when another row still holds the same bytes.
create function app.expire_archive_exports(p_now timestamptz) returns table (export_id uuid, file_key text)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_ids uuid[];
  v_keys text[];
begin
  if app.user_id() is not null then raise exception 'only the sweep expires exports' using errcode = '42501'; end if;
  with due as (
    select x.id, x.file_key from public.archive_export x where x.state = 'ready' and x.expires_at <= p_now for update skip locked),
  gone as (
    update public.archive_export x set state = 'expired', file_key = null from due where x.id = due.id returning x.id, due.file_key)
  select coalesce(array_agg(g.id), '{}'), coalesce(array_agg(g.file_key), '{}') into v_ids, v_keys from gone g;
  return query select t.i, case when exists (select 1 from app.file_keys_in_use(v_keys) u where u = t.k) then null else t.k end
    from unnest(v_ids, v_keys) as t(i, k);
end $$;

revoke execute on function app.project_file_keys(uuid), app.file_keys_in_use(text[]), app.expire_archive_exports(timestamptz) from public;
grant execute on function app.expire_archive_exports(timestamptz) to almodeer_app;

create or replace function app.refuse_when_archived() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_projects uuid[];
  v_parent uuid;
  r jsonb;
begin
  if exists (select 1 from public.archive_write_grant g where g.txid = txid_current()) then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  foreach r in array array[case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end] loop
    continue when r is null;
    if tg_table_name = 'project' then
      v_projects := v_projects || (r->>'id')::uuid;
    elsif tg_nargs = 2 then
      -- A child table: its project is its parent's, found by the column that points to the parent.
      execute format('select project_id from public.%I where id = $1', tg_argv[0]) using (r->>tg_argv[1])::uuid into v_parent;
      v_projects := v_projects || v_parent;
    else
      v_projects := v_projects || (r->>'project_id')::uuid;
    end if;
  end loop;
  -- A project being made has no archive yet; only an update or a delete of the project row itself is checked.
  if tg_table_name = 'project' and tg_op = 'INSERT' then return new; end if;
  -- The project row is read under a lock archiving's own (`for update`) waits for, and that waits for it: a
  -- write that began before the archiving commits first, and one that waited for it reads the project again.
  perform 1 from public.project pr where pr.id = any (v_projects) order by pr.id for key share;
  if exists (select 1 from public.project pr where pr.id = any (v_projects) and pr.archived_at is not null) then
    raise exception 'projectArchived' using errcode = '22023', detail = 'An archived project is read-only.', hint = tg_table_name;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create or replace function app.add_archive_file(p_project uuid, f jsonb) returns uuid
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_id uuid := app.uuidv7();
  v_old public.source_document;
  v_kind archive_file_kind := (f->>'kind')::archive_file_kind;
  v_title text := f->>'title';
  v_tags text[] := coalesce(array(select jsonb_array_elements_text(f->'tags')), '{}');
  v_roles project_role[] := coalesce(array(select jsonb_array_elements_text(f->'roles'))::project_role[], '{}');
  v_parties uuid[] := coalesce(array(select jsonb_array_elements_text(f->'parties'))::uuid[], '{}');
  v_lifecycle file_lifecycle := (f->>'lifecycle')::file_lifecycle;
  v_state text_state := (f->>'textState')::text_state;
  v_signed uuid := nullif(f->>'signedCopyOf', '')::uuid;
  v_attachment uuid := nullif(f->>'fromAttachment', '')::uuid;
  v_today date := app.project_day(p_project);
begin
  if not app.can_see_project(p_project) then raise exception 'project not found' using errcode = 'P0002'; end if;
  if not app.manages_project(p_project) then raise exception 'only the managers add files to the archive' using errcode = '42501'; end if;
  if nullif(f->>'supersedes', '') is not null then
    select * into v_old from public.source_document sd where sd.id = (f->>'supersedes')::uuid and sd.project_id = p_project and sd.purpose = 'archive';
    if v_old.id is null then raise exception 'not found' using errcode = 'P0002'; end if;
    if v_old.lifecycle = 'replaced' or exists (select 1 from public.source_document n where n.supersedes_id = v_old.id) then
      raise exception 'alreadyReplaced' using errcode = '22023', detail = 'Only the latest version takes a new one.';
    end if;
    v_kind := v_old.file_kind; v_title := v_old.title; v_tags := v_old.tags; v_roles := v_old.shared_with_roles; v_parties := v_old.shared_with_parties;
  end if;
  -- Shared only with the project's own parties, as app.set_file_sharing checks.
  if exists (select 1 from unnest(v_parties) x where not exists (select 1 from public.party pa where pa.id = x and pa.project_id = p_project)) then
    raise exception 'unknownParty' using errcode = '22023';
  end if;
  if v_signed is not null then
    if not exists (select 1 from public.outgoing o where o.id = v_signed and o.project_id = p_project and o.status = 'sent') then
      raise exception 'notSent' using errcode = '22023', detail = 'A signed copy is attached to a document that was sent.';
    end if;
    v_kind := 'signed_copy'; v_lifecycle := 'signed';
  end if;
  if v_attachment is not null and not exists (select 1 from public.task_attachment a where a.id = v_attachment and a.project_id = p_project) then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if v_state in ('scan', 'image') and nullif(btrim(f->>'description'), '') is null then
    raise exception 'descriptionNeeded' using errcode = '22023', detail = 'A scan or an image is found by its description.';
  end if;
  insert into public.source_document (id, org_id, project_id, kind, title, language, file_key, sha256, file_name, file_size, status, uploaded_by,
    purpose, file_kind, lifecycle, lifecycle_set_by, lifecycle_set_at, lifecycle_on, dated_on, tags, description, content_type, text_state,
    shared_with_roles, shared_with_parties, supersedes_id, signed_copy_of, from_attachment_id)
  values (v_id, app.org_id(), p_project, 'other', v_title, coalesce((select locale from public.app_user where id = app.user_id()), 'en'),
    f->>'fileKey', f->>'sha256', f->>'fileName', (f->>'size')::bigint,
    case when v_state = 'text' then 'uploaded'::document_status else 'stored'::document_status end, app.user_id(),
    'archive', v_kind, v_lifecycle, app.user_id(), now(), v_today, nullif(f->>'datedOn', '')::date, v_tags, nullif(btrim(f->>'description'), ''),
    f->>'contentType', v_state, v_roles, v_parties, v_old.id, v_signed, v_attachment);
  if v_old.id is not null then
    update public.source_document set lifecycle = 'replaced', lifecycle_set_by = app.user_id(), lifecycle_set_at = now(), lifecycle_on = v_today,
      updated_at = now(), version = version + 1
    where id = v_old.id;
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), app.org_id(), p_project, app.user_id(), 'archive.file_add', 'source_document', v_id,
    jsonb_strip_nulls(jsonb_build_object('kind', v_kind, 'lifecycle', v_lifecycle, 'supersedes', v_old.id, 'signed_copy_of', v_signed, 'from_attachment', v_attachment)));
  return v_id;
end $$;
