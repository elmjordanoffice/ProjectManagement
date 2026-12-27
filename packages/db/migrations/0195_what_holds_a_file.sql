-- A stored file goes once nothing can bring it back, and never before (docs/architecture.md section 3.15, "Which stored files a
-- deletion removes"). Two holders of a file weren't written down as holders, and some files were let go by nobody.
--
-- - An approved report keeps the logo it was approved with, also once the organisation has another. That was written in the
--   report's content alone, so the last removal of the same picture elsewhere, from a comment or with a project, took it out of
--   storage, and the report could never be made again.
-- - A deleted task keeps its comments' files for a day, for Undo (migration 0017). A removal of the same bytes elsewhere took
--   them from under the Undo.
-- - Those files stayed in storage once the day was over, and what was kept of the task went only at the organisation's next
--   deletion. The worker's sweep drops it once its day has passed, and lets its files go, as it does with a removed comment
--   (migration 0185).
-- - The file of an import that somebody looked at and never made was let go by nobody, nor was one uploaded for a comment that
--   was never sent, or for an item of the Library that was never saved. Each is kept a week for whoever uploaded it.
--
-- What storage holds and no row here has ever let go of stays: the worker doesn't take a file out because this database
-- doesn't know it, since another copy of Almodeer may.

alter table outgoing add column logo_key text generated always as (content->'logo'->>'key') stored;
create index outgoing_logo_idx on outgoing(logo_key) where logo_key is not null;

create function app.trashed_file_keys(p_saved jsonb) returns text[]
language sql immutable parallel safe set search_path = pg_catalog, pg_temp as $$
  select coalesce(array_agg(distinct f->>'file_key') filter (where f->>'file_key' is not null), '{}') from jsonb_array_elements(coalesce(p_saved->'task_attachment', '[]')) f
$$;
alter table plan_trash add column file_keys text[] not null generated always as (app.trashed_file_keys(saved)) stored;
create index plan_trash_day_idx on plan_trash(deleted_at);
create trigger plan_trash_files_go after delete on plan_trash for each row when (cardinality(old.file_keys) > 0) execute function app.let_removed_files_go();

-- A file uploaded for an import, written down before it is stored and until a week has passed. The import itself holds it once
-- it is made. No policy and no grant: only the functions below reach it.
create table import_upload (
  project_id uuid not null,
  file_key text not null check (length(file_key) between 1 and 300),
  org_id uuid not null,
  uploaded_at timestamptz not null default now(),
  primary key (project_id, file_key),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade
);
create index import_upload_day_idx on import_upload(uploaded_at);
alter table import_upload enable row level security;

insert into file_key_column (table_name, column_name, json_key, is_array) values
  ('outgoing', 'logo_key', null, false),
  ('plan_trash', 'file_keys', null, true),
  ('import_upload', 'file_key', null, false);
insert into archive_guard_exemption (table_name, reason) values
  ('import_upload', 'What was uploaded for an import goes after its week, whatever became of its project. An archived project takes no import: its costs, tasks and values are guarded.');

-- Writes down a file that a manager is about to upload for an import into this project.
create function app.expect_import(p_project uuid, p_key text) returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if not app.manages_project(p_project) or not starts_with(p_key, app.org_id()::text || '/') then
    raise exception 'only the project''s managers import into it' using errcode = '42501';
  end if;
  insert into public.import_upload (project_id, file_key, org_id) values (p_project, p_key, app.org_id())
  on conflict (project_id, file_key) do update set uploaded_at = now();
end $$;

-- As migration 0185 has it, and it drops what a deleted task took with it once its day has passed, and what was uploaded a week ago
-- for something that was never made.
create or replace function app.sweep_conversation(p_before timestamptz) returns table (file_key text)
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
#variable_conflict use_column
declare
  v_keys text[];
begin
  if app.user_id() is not null then raise exception 'only the worker sweeps the conversation' using errcode = '42501'; end if;
  delete from public.announcement_read r using public.message m where m.id = r.message_id and not app.announcement_stands(m);
  delete from public.removed_line r where r.removed_at <= now() - interval '1 day';
  delete from public.plan_trash t where t.deleted_at <= now() - interval '1 day';
  with unsent as (
    delete from public.message_file f using public.project pr
    where pr.id = f.project_id and pr.archived_at is null and f.message_id is null and f.uploaded_at < now() - interval '1 day'
    returning f.file_key, f.thumbnail_key),
  unwritten as (
    delete from public.task_attachment a using public.project pr
    where pr.id = a.project_id and pr.archived_at is null and a.comment_id is null and a.created_at < now() - interval '7 days'
    returning a.file_key),
  unmade as (delete from public.import_upload i where i.uploaded_at < now() - interval '7 days' returning i.file_key),
  unsaved as (delete from public.knowledge_upload u where u.created_at < now() - interval '7 days' returning u.file_key),
  gone as (
    select f.file_key as k from unsent f union select f.thumbnail_key from unsent f
    union select a.file_key from unwritten a union select i.file_key from unmade i union select u.file_key from unsaved u)
  insert into public.conversation_file_removed (file_key) select g.k from gone g where g.k is not null
  on conflict (file_key) do nothing;
  with taken as (delete from public.conversation_file_removed x where x.removed_at <= p_before returning x.file_key)
  select coalesce(array_agg(t.file_key), '{}') into v_keys from taken t;
  return query select k from unnest(v_keys) k where not exists (select 1 from app.file_keys_in_use(v_keys) u where u = k);
end $$;

-- Of the keys of stored files given, those that no row here holds, and whether each is of an organisation that is here at all, for
-- an operator who asks (apps/server/src/unusedFiles.ts). The keys come by the thousand, so each table is read once.
create function app.unheld_file_keys(p_keys text[]) returns table (file_key text, ours boolean)
language plpgsql stable security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  c record;
  v_left text[] := p_keys;
begin
  if app.user_id() is not null then raise exception 'only an operator looks over the stored files' using errcode = '42501'; end if;
  for c in select f.table_name, f.column_name, f.json_key, f.is_array from public.file_key_column f loop
    execute format('select coalesce(array_agg(k), ''{}'') from unnest($1) k where k not in (select h.k from (select %s as k from public.%I t) h where h.k is not null)',
      case when c.is_array then format('unnest(t.%I)', c.column_name)
           when c.json_key is not null then format('t.%I->>%L', c.column_name, c.json_key)
           else format('t.%I', c.column_name) end, c.table_name) into v_left using v_left;
  end loop;
  return query select k, exists (select 1 from public.organisation o where o.id::text = split_part(k, '/', 1)) from unnest(v_left) k;
end $$;

revoke all on function app.trashed_file_keys(jsonb), app.expect_import(uuid, text), app.unheld_file_keys(text[]) from public;
grant execute on function app.expect_import(uuid, text), app.unheld_file_keys(text[]) to almodeer_app;
