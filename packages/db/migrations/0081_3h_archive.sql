-- Step 3h-a, the archive (docs/knowledge-and-archive.md sections 4 to 12 and 20; docs/architecture.md
-- section 3.15): the tables and columns. Migration 0082 holds the functions and the rules, and 0083 the
-- read-only guard of an archived project. This file adds an enum value, which Postgres lets no statement
-- of the same transaction use, so nothing here reads `stored`.
--
-- - Files added to the archive are source documents of purpose `archive`: stored, previewed and read for
--   search only, never extracted. A scan or an image of purpose `archive` is kept as `stored`, never
--   parsed, and needs a description.
-- - A file's lifecycle is stored only for files people add; every other record's is read from its own
--   state. The day each lifecycle took effect is the project's day (app.project_day).
-- - Plan versions keep the project's day they were approved and replaced on, so the archive dates them
--   as the project's day reads them, as outgoing documents already keep `sent_on`.
-- - A project is archived by `app.archive_project`; guests' memberships keep the time their access ended.
-- - Archiving, restoring and asking for a deletion are events of their own, only added to.

alter type document_status add value 'stored';

create type document_purpose as enum ('source', 'archive');
create type archive_file_kind as enum ('deliverable', 'correspondence', 'approval', 'signed_copy', 'drawing', 'photo', 'other');
create type file_lifecycle as enum ('received', 'draft', 'approved', 'sent', 'signed', 'replaced');
create type text_state as enum ('text', 'scan', 'image', 'none');
create type archive_event_kind as enum ('archived', 'restored', 'deletion_requested', 'deletion_cancelled');
create type archive_export_state as enum ('queued', 'ready', 'failed', 'expired');
create type archive_export_language as enum ('en', 'ar', 'both');

-- Tags: at most 10, each 1 to 40 characters once trimmed, with no two the same once folded (app.fold_tag).
create function app.fold_tag(t text) returns text
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  -- Folded as search folds Arabic (app.fold, migration 0023), with the definite article dropped from the
  -- front, so «موافقات» and «الموافقات» are one tag.
  select regexp_replace(btrim(app.fold(t)), '^ال(?=...)', '')
$$;

create function app.valid_tags(tags text[]) returns boolean
language sql immutable set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(cardinality(tags), 0) <= 10
    and not exists (select 1 from unnest(tags) t where t is null or t <> btrim(t) or length(t) not between 1 and 40)
    and (select count(distinct app.fold_tag(t)) from unnest(tags) t) = coalesce(cardinality(tags), 0)
$$;

alter table source_document
  add column purpose document_purpose not null default 'source',
  add column file_kind archive_file_kind,
  add column lifecycle file_lifecycle,
  add column lifecycle_set_by uuid references app_user(id),
  add column lifecycle_set_at timestamptz,
  add column lifecycle_on date,
  add column stage stage,
  add column dated_on date,
  add column added_on date,
  add column tags text[] not null default '{}' check (app.valid_tags(tags)),
  add column description text check (description is null or length(btrim(description)) between 1 and 500),
  add column content_type text check (content_type is null or length(content_type) between 1 and 120),
  add column text_state text_state,
  add column thumbnail_key text,
  -- A PDF's pages, each drawn once by the worker as a picture the app shows (make_thumbnail).
  add column page_keys text[] not null default '{}',
  add column from_attachment_id uuid,
  add column signed_copy_of uuid,
  add constraint source_document_archive_kind check ((purpose = 'archive') = (file_kind is not null)),
  add constraint source_document_archive_lifecycle check (purpose = 'source' or lifecycle is not null),
  add constraint source_document_scan_described check (text_state is null or text_state not in ('scan', 'image') or description is not null),
  add constraint source_document_signed_copy check (signed_copy_of is null or file_kind = 'signed_copy'),
  add constraint source_document_signed_copy_fk foreign key (signed_copy_of) references outgoing(id) on delete set null;
create index source_document_purpose_idx on source_document(project_id, purpose);
-- A task's file kept in the archive names the file on the task it came from, with no foreign key: the archive's
-- copy is a file of its own (the same stored file), so it stays when its task goes to the trash, and the link
-- reads again when the task is put back with the same file.
create unique index source_document_attachment_idx on source_document(from_attachment_id) where from_attachment_id is not null;
create index source_document_tags_idx on source_document using gin (tags);

-- The day a plan version was approved and the day it was replaced, in the project's day.
alter table plan_version add column approved_on date, add column replaced_on date;
-- The day a task file was added, in the project's day.
alter table task_attachment add column added_on date;

alter table project
  add column archived_at timestamptz,
  add column archived_on date,
  add column archived_by uuid references app_user(id),
  add constraint project_archived_together check ((archived_at is null) = (archived_by is null) and (archived_at is null) = (archived_on is null));

alter table project_member add column access_ended_at timestamptz;

alter table organisation add column keep_archived_years smallint check (keep_archived_years is null or keep_archived_years between 1 and 30);

alter table gap_check_answer drop constraint gap_check_answer_check_code_check;
alter table gap_check_answer add constraint gap_check_answer_check_code_check check (check_code in ('no_accountable', 'two_accountable', 'risk_without_owner',
  'assumption_unconfirmed', 'risk_without_response', 'entry_without_owner', 'entry_without_date', 'deliverable_without_criteria', 'accepted_with_open_checks',
  'party_not_reached', 'benefit_incomplete', 'line_over_budget',
  -- The archive check (docs/knowledge-and-archive.md section 9).
  'contract_missing', 'plan_not_approved', 'acceptance_missing', 'final_payment_unclaimed', 'signed_copy_missing', 'outgoing_unsent',
  'closure_report_missing', 'lessons_unconfirmed', 'drafts_left', 'items_open'));

-- Archiving, restoring, and asking for and cancelling a deletion. Only added to.
create table project_archive_event (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  event archive_event_kind not null,
  by_user uuid not null references app_user(id),
  at timestamptz not null default now(),
  on_day date not null,
  note text check (note is null or length(btrim(note)) between 1 and 500),
  -- The archive check's gaps by key, as they stood when the project was archived.
  gaps jsonb not null default '{}',
  -- The guests whose access ended at archiving, or came back at restoring.
  guests uuid[] not null default '{}',
  -- Restoring by an owner or admin names the project manager.
  manager_user uuid references app_user(id),
  delete_after date,
  check (event <> 'deletion_requested' or (delete_after is not null and note is not null)),
  check (event <> 'restored' or note is not null),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (org_id, id)
);
create index project_archive_event_project_idx on project_archive_event(project_id, at);

-- The archive export: a ZIP the worker builds, kept seven days.
create table archive_export (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  requested_by uuid not null references app_user(id),
  language archive_export_language not null,
  state archive_export_state not null default 'queued',
  file_key text,
  sha256 char(64) check (sha256 is null or sha256 ~ '^[0-9a-f]{64}$'),
  size_bytes bigint check (size_bytes is null or size_bytes > 0),
  item_count integer check (item_count is null or item_count >= 0),
  error text check (error is null or length(error) between 1 and 120),
  created_at timestamptz not null default now(),
  made_at timestamptz,
  expires_at timestamptz,
  check ((state = 'ready') = (file_key is not null and made_at is not null and expires_at is not null)),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (org_id, id)
);
create index archive_export_project_idx on archive_export(project_id, created_at);

-- What a deleted project was, kept after it, with no content.
create table project_tombstone (
  id uuid primary key,
  org_id uuid not null references organisation(id) on delete cascade,
  project_id uuid not null unique,
  name text not null,
  code text not null,
  starts_on date,
  finishes_on date,
  archived_at timestamptz,
  deletion_requested_by uuid references app_user(id),
  deletion_requested_at timestamptz,
  deleted_at timestamptz not null default now(),
  files integer not null check (files >= 0),
  records integer not null check (records >= 0)
);

-- The read-only guard (migration 0083) lets a transaction write to an archived project only while a row
-- for it sits here, which only the archive's own functions add and remove; the app role has no grant.
create table archive_write_grant (txid bigint primary key);

-- Tables that hold a project's id but not its data, which the guard leaves writable, each with why. A
-- migration that adds such a table adds its row here; packages/db/test/archive.test.ts reads it.
create table archive_guard_exemption (table_name text primary key, reason text not null check (length(reason) between 1 and 300));
insert into archive_guard_exemption (table_name, reason) values
  ('audit_event', 'The audit trail records what happens, archiving and reading included.'),
  ('last_seen', 'Each person''s own reading marks.'),
  ('assistant_action', 'What Deputy did: usage and outcome, never project data.'),
  ('assistant_action_event', 'What Deputy did: its events.'),
  ('project_archive_event', 'The archive''s own events.'),
  ('archive_export', 'An export a manager asks for of an archived project.'),
  ('project_tombstone', 'What a deleted project was, kept after it with no content.'),
  ('report_link', 'Archiving does not stop live links: a client may still read the closure report, each opening is counted, and the project manager may still stop one.');

alter table job drop constraint job_kind_check;
alter table job add constraint job_kind_check check (kind in ('parse_document', 'read_documents', 'draft_plan', 'challenge_plan', 'draft_kickoff',
  'draft_progress', 'brief_topic', 'draft_registers', 'check_request', 'decision_options', 'prepare_report', 'draft_report', 'custom_report_query',
  'suggest_approach', 'read_archive_text', 'make_thumbnail', 'export_archive'));
