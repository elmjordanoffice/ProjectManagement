-- Phase 1a: uploading documents and reading them into facts, findings and questions.
-- Everything here sits under row-level security like the tables before it. Facts, findings and
-- questions quote the documents, so they follow document access: only the project's manager and
-- co-manager see them in this phase. Organisation owners and admins see that documents exist but
-- not their text (0002), and so do not see what was read from them either.

create function app.manages_project(p uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce(app.can_see_project(p) and app.project_role(p) in ('manager', 'co_manager'), false)
$$;

-- Uploads and parsing.
alter table source_document
  add column file_name text check (file_name is null or length(file_name) between 1 and 255),
  add column file_size bigint check (file_size is null or file_size > 0),
  add column parsed_at timestamptz,
  add column refusal_pages integer[] not null default '{}',
  add constraint source_document_refusal_reason check (
    refusal_reason is null or refusal_reason in ('scanned', 'password', 'too_large', 'too_many_pages', 'unsupported', 'unreadable', 'empty'));

alter table passage add constraint passage_org_id_unique unique (org_id, id);

create type contract_item_kind as enum ('scope', 'deliverable', 'acceptance_criterion', 'milestone', 'payment_term', 'penalty', 'obligation');
create type review_status as enum ('proposed', 'confirmed', 'corrected', 'rejected');
create type item_origin as enum ('extracted', 'answered', 'manual');
create type finding_kind as enum ('gap', 'contradiction', 'ambiguity');
create type severity as enum ('high', 'medium', 'low');
create type finding_status as enum ('open', 'resolved', 'dismissed');
create type question_status as enum ('open', 'answered', 'dismissed');
create type run_status as enum ('queued', 'running', 'succeeded', 'failed');
create type job_status as enum ('queued', 'running', 'done', 'failed');

-- One reading of a project's documents by Deputy.
create table extraction_run (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  document_ids uuid[] not null check (cardinality(document_ids) > 0),
  language locale not null,
  status run_status not null default 'queued',
  step text not null default 'extract' check (step in ('extract', 'issues', 'questions', 'done')),
  model text,
  effort text,
  prompt_versions jsonb not null default '{}',
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cache_read_tokens integer not null default 0,
  cache_write_tokens integer not null default 0,
  error_code text check (error_code is null or error_code ~ '^[a-z_]{1,40}$'),
  requested_by uuid not null references app_user(id),
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (org_id, id)
);
create index extraction_run_project_idx on extraction_run(project_id, created_at desc);

-- What the documents commit the parties to. `fields` follows the Zod schema for its kind
-- (packages/domain/src/contract.ts). A correction keeps what was read in `extracted_fields`.
create table contract_item (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  run_id uuid,
  kind contract_item_kind not null,
  ordinal integer not null default 0,
  fields jsonb not null check (jsonb_typeof(fields) = 'object'),
  extracted_fields jsonb check (extracted_fields is null or jsonb_typeof(extracted_fields) = 'object'),
  origin item_origin not null,
  review_status review_status not null default 'proposed',
  needs_confirmation text check (needs_confirmation is null or needs_confirmation in ('number_not_in_quote', 'date_not_in_quote')),
  rejection_reason text check (rejection_reason is null or rejection_reason in ('not_in_contract', 'wrong_reading', 'duplicate', 'not_relevant')),
  review_note text check (review_note is null or length(review_note) <= 2000),
  reviewed_by uuid references app_user(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (org_id, run_id) references extraction_run(org_id, id) on delete cascade,
  check ((review_status = 'rejected') = (rejection_reason is not null)),
  check ((review_status = 'corrected') = (extracted_fields is not null)),
  check ((review_status = 'proposed') = (reviewed_at is null)),
  check (origin = 'manual' or run_id is not null),
  unique (org_id, id)
);
create index contract_item_project_idx on contract_item(project_id, kind, ordinal);

create table finding (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  run_id uuid not null,
  ordinal integer not null default 0,
  kind finding_kind not null,
  severity severity not null,
  title text not null check (length(title) between 1 and 300),
  explanation text not null check (length(explanation) between 1 and 2000),
  status finding_status not null default 'open',
  resolution_note text check (resolution_note is null or length(resolution_note) <= 2000),
  resolved_by uuid references app_user(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (org_id, run_id) references extraction_run(org_id, id) on delete cascade,
  check ((status = 'open') = (resolved_at is null)),
  unique (org_id, id)
);
create index finding_project_idx on finding(project_id, ordinal);

-- Questions only the PM can answer. An answer becomes a source document of kind 'answer'.
create table question (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  run_id uuid not null,
  ordinal integer not null default 0,
  text text not null check (length(text) between 1 and 1000),
  why text not null check (length(why) between 1 and 1000),
  status question_status not null default 'open',
  answer text check (answer is null or length(answer) between 1 and 5000),
  answer_document_id uuid,
  answered_by uuid references app_user(id),
  answered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (org_id, run_id) references extraction_run(org_id, id) on delete cascade,
  foreign key (org_id, answer_document_id) references source_document(org_id, id),
  check ((status = 'answered') = (answer is not null and answer_document_id is not null and answered_at is not null)),
  unique (org_id, id)
);
create index question_project_idx on question(project_id, ordinal);

-- Every fact, finding and question cites passages through this table.
create table citation (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  subject_type text not null check (subject_type in ('contract_item', 'finding', 'question')),
  subject_id uuid not null,
  passage_id uuid not null,
  quote text not null check (length(quote) > 0),
  start_offset integer not null check (start_offset >= 0),
  end_offset integer not null,
  verified_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (org_id, passage_id) references passage(org_id, id) on delete cascade,
  check (end_offset > start_offset)
);
create index citation_subject_idx on citation(subject_type, subject_id);
create index citation_passage_idx on citation(passage_id);

-- The last line of defence for "nothing invented": a citation is stored only if its quote is in
-- its passage, word for word, and the passage belongs to the same project.
create function app.check_citation() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  v_text text;
  v_project uuid;
begin
  select p.text, d.project_id into v_text, v_project
  from public.passage p join public.source_document d on d.id = p.document_id
  where p.id = new.passage_id;
  if v_text is null or v_project <> new.project_id then
    raise exception 'citation passage not in project' using errcode = '23514';
  end if;
  if strpos(v_text, new.quote) = 0 then
    raise exception 'citation quote not in passage' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger citation_check before insert or update on citation for each row execute function app.check_citation();

-- Citations go with what they cite.
create function app.delete_citations() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  delete from public.citation where subject_type = tg_table_name and subject_id = old.id;
  return old;
end $$;
create trigger contract_item_citations after delete on contract_item for each row execute function app.delete_citations();
create trigger finding_citations after delete on finding for each row execute function app.delete_citations();
create trigger question_citations after delete on question for each row execute function app.delete_citations();

-- What the model gave that failed verification. Kept with the run for evaluation; never logged.
create table extraction_rejection (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  run_id uuid not null,
  subject text not null check (subject in ('scope', 'deliverable', 'acceptance_criterion', 'milestone', 'payment_term', 'penalty', 'obligation', 'finding', 'question', 'citation')),
  reason text not null check (reason in ('quote_not_found', 'quote_too_short', 'quote_elided', 'unknown_passage', 'no_citation', 'invalid_value')),
  raw jsonb not null,
  created_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  foreign key (org_id, run_id) references extraction_run(org_id, id) on delete cascade
);
create index extraction_rejection_run_idx on extraction_rejection(run_id);

-- Background work: parsing an upload, reading documents. Claimed with skip-locked, so several
-- workers never take the same job; a worker that dies loses its lease and the job runs again.
create table job (
  id uuid primary key,
  org_id uuid not null references organisation(id) on delete cascade,
  kind text not null check (kind in ('parse_document', 'read_documents')),
  subject_id uuid not null,
  requested_by uuid not null references app_user(id),
  status job_status not null default 'queued',
  attempts integer not null default 0,
  run_after timestamptz not null default now(),
  locked_until timestamptz,
  last_error text check (last_error is null or last_error ~ '^[a-z_.]{1,60}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index job_ready_idx on job(run_after) where status in ('queued', 'running');

create function app.claim_job(p_lease_seconds integer)
returns table (id uuid, org_id uuid, kind text, subject_id uuid, requested_by uuid, attempts integer)
language sql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
  update public.job j
  set status = 'running', attempts = j.attempts + 1, locked_until = now() + make_interval(secs => p_lease_seconds), updated_at = now()
  where j.id = (
    select c.id from public.job c
    where (c.status = 'queued' and c.run_after <= now()) or (c.status = 'running' and c.locked_until < now())
    order by c.run_after
    limit 1
    for update skip locked)
  returning j.id, j.org_id, j.kind, j.subject_id, j.requested_by, j.attempts
$$;

-- Ends a job: done, failed for good, or back in the queue after a delay.
create function app.finish_job(p_job uuid, p_outcome text, p_error text, p_retry_seconds integer)
returns void
language plpgsql volatile security definer set search_path = pg_catalog, public, pg_temp as $$
begin
  if p_outcome not in ('done', 'failed', 'retry') then raise exception 'bad outcome' using errcode = '22023'; end if;
  update public.job
  set status = case p_outcome when 'retry' then 'queued'::job_status else p_outcome::job_status end,
      last_error = p_error,
      run_after = case p_outcome when 'retry' then now() + make_interval(secs => coalesce(p_retry_seconds, 30)) else run_after end,
      locked_until = null,
      updated_at = now()
  where id = p_job;
end $$;

-- Row-level security.
alter table extraction_run enable row level security;
alter table contract_item enable row level security;
alter table finding enable row level security;
alter table question enable row level security;
alter table citation enable row level security;
alter table extraction_rejection enable row level security;
alter table job enable row level security;

-- Managers see every document of their project (0002 gives them content access). This policy says
-- so without looking the row up, so an upload can return the row it just inserted.
create policy source_document_select_manager on source_document for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy source_document_insert on source_document for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and uploaded_by = app.user_id());
create policy source_document_update on source_document for update using (
  org_id = app.org_id() and app.manages_project(project_id)) with check (org_id = app.org_id() and app.manages_project(project_id));

create function app.manages_document_project(d uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp as $$
  select coalesce((select app.manages_project(sd.project_id) from public.source_document sd where sd.id = d and sd.org_id = app.org_id()), false)
$$;

create policy document_text_insert on document_text for insert with check (org_id = app.org_id() and app.manages_document_project(document_id));
create policy passage_insert on passage for insert with check (org_id = app.org_id() and app.manages_document_project(document_id));

create policy extraction_run_select on extraction_run for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy extraction_run_insert on extraction_run for insert with check (
  org_id = app.org_id() and app.manages_project(project_id) and requested_by = app.user_id());
create policy extraction_run_update on extraction_run for update using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));

create policy contract_item_select on contract_item for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy contract_item_insert on contract_item for insert with check (org_id = app.org_id() and app.manages_project(project_id));
create policy contract_item_update on contract_item for update using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));

create policy finding_select on finding for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy finding_insert on finding for insert with check (org_id = app.org_id() and app.manages_project(project_id));
create policy finding_update on finding for update using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));

create policy question_select on question for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy question_insert on question for insert with check (org_id = app.org_id() and app.manages_project(project_id));
create policy question_update on question for update using (org_id = app.org_id() and app.manages_project(project_id))
  with check (org_id = app.org_id() and app.manages_project(project_id));

create policy citation_select on citation for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy citation_insert on citation for insert with check (org_id = app.org_id() and app.manages_project(project_id));

create policy extraction_rejection_select on extraction_rejection for select using (org_id = app.org_id() and app.manages_project(project_id));
create policy extraction_rejection_insert on extraction_rejection for insert with check (org_id = app.org_id() and app.manages_project(project_id));

create policy job_select on job for select using (org_id = app.org_id() and requested_by = app.user_id());
create policy job_insert on job for insert with check (
  org_id = app.org_id() and requested_by = app.user_id() and status = 'queued' and attempts = 0);

-- Audit: uploads, readings and every review decision, written by triggers. Ids and states only.
create function app.audit_reading() returns trigger
language plpgsql security definer set search_path = pg_catalog, public, pg_temp as $$
declare
  action text;
  details jsonb := '{}';
begin
  if tg_table_name = 'source_document' then
    action := 'source_document.upload';
    details := jsonb_build_object('kind', new.kind, 'size', new.file_size);
  elsif tg_table_name = 'extraction_run' then
    action := 'extraction_run.start';
    details := jsonb_build_object('documents', cardinality(new.document_ids));
  elsif tg_table_name = 'contract_item' then
    if tg_op = 'INSERT' then
      if new.origin <> 'manual' then return null; end if;
      action := 'contract_item.add';
    elsif new.review_status is distinct from old.review_status or new.fields is distinct from old.fields then
      action := 'contract_item.' || case new.review_status when 'proposed' then 'reopen' when 'confirmed' then 'confirm' when 'corrected' then 'correct' else 'reject' end;
      details := jsonb_build_object('kind', new.kind, 'previous', old.review_status);
    else
      return null;
    end if;
  elsif tg_table_name = 'finding' then
    if new.status is not distinct from old.status then return null; end if;
    action := 'finding.' || case new.status when 'open' then 'reopen' when 'resolved' then 'resolve' else 'dismiss' end;
  elsif tg_table_name = 'question' then
    if new.status is not distinct from old.status then return null; end if;
    action := 'question.' || case new.status when 'open' then 'reopen' when 'answered' then 'answer' else 'dismiss' end;
  end if;
  insert into public.audit_event (id, org_id, project_id, actor_user_id, action, subject_type, subject_id, details)
  values (app.uuidv7(), new.org_id, new.project_id, app.user_id(), action, tg_table_name, new.id, details);
  return null;
end $$;

create trigger source_document_audit after insert on source_document
  for each row when (new.kind <> 'answer') execute function app.audit_reading();
create trigger extraction_run_audit after insert on extraction_run for each row execute function app.audit_reading();
create trigger contract_item_audit after insert or update on contract_item for each row execute function app.audit_reading();
create trigger finding_audit after update on finding for each row execute function app.audit_reading();
create trigger question_audit after update on question for each row execute function app.audit_reading();

-- Privileges. As in 0002, functions are not executable by PUBLIC; the app role gets what it uses.
revoke execute on all functions in schema app from public;
grant execute on function app.claim_job(integer), app.finish_job(uuid, text, text, integer), app.manages_project(uuid), app.manages_document_project(uuid) to almodeer_app;

grant insert on source_document to almodeer_app;
grant update (status, refusal_reason, refusal_pages, page_count, language, parsed_at, updated_at, version) on source_document to almodeer_app;
grant insert on document_text, passage to almodeer_app;
grant select, insert on extraction_run, contract_item, finding, question, citation, extraction_rejection, job to almodeer_app;
grant update (status, step, model, effort, prompt_versions, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens,
  error_code, started_at, finished_at, updated_at, version) on extraction_run to almodeer_app;
grant update (fields, extracted_fields, review_status, rejection_reason, review_note, reviewed_by, reviewed_at, updated_at, version)
  on contract_item to almodeer_app;
grant update (status, resolution_note, resolved_by, resolved_at, updated_at, version) on finding to almodeer_app;
grant update (status, answer, answer_document_id, answered_by, answered_at, updated_at, version) on question to almodeer_app;
