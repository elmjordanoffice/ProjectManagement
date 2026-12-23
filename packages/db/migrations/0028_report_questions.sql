-- Step 3c: a question in words for a custom report (docs/reports-and-sponsor.md sections 12.11 and
-- 14), waiting for Deputy's custom_report_query job. A job's payload holds ids, times and versions,
-- never project text (0021), and a question can be asked without being saved, so the words as typed
-- wait here: read and removed only by the manager who asked them. The job runs as that manager and
-- removes the row in the transaction that records Deputy's answer, or when it gives up, so the words
-- are kept only while the job needs them. A saved report keeps its own words in saved_report.request;
-- no log and no audit row holds them.

create table report_question (
  id uuid primary key,
  org_id uuid not null,
  project_id uuid not null,
  asked_by uuid not null references app_user(id),
  request text not null check (length(btrim(request)) between 1 and 1000),
  created_at timestamptz not null default now(),
  foreign key (org_id, project_id) references project(org_id, id) on delete cascade,
  unique (org_id, id)
);
create index report_question_project_idx on report_question(project_id);

alter table report_question enable row level security;

-- The manager who asked reads and removes their own question; nobody else, the other manager included.
create policy report_question_select on report_question for select using (
  org_id = app.org_id() and asked_by = app.user_id() and app.manages_project(project_id));
create policy report_question_insert on report_question for insert with check (
  org_id = app.org_id() and asked_by = app.user_id() and app.manages_project(project_id));
create policy report_question_delete on report_question for delete using (org_id = app.org_id() and asked_by = app.user_id());

grant select, insert, delete on report_question to almodeer_app;
